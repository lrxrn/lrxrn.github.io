// Now playing feed for /np. Spotify via the waiu Worker (/np/ws) with Lanyard (/ws) as the fallback; never both at once.
// Subscribing opens the sockets; the last unsubscribe closes every socket and timer.
import { readable } from 'svelte/store';

export const ORIGIN = 'waiu.lrxrn.workers.dev';
export const WORKER = `https://${ORIGIN}`;
const NP_WS = `wss://${ORIGIN}/np/ws`;
const LANYARD_WS = `wss://${ORIGIN}/ws`;
const FIRST_MS = 10_000; // no first message in this long: use the fallback
const RETRY_MS = 60_000; // while on the fallback, try Spotify again this often
const STALE_MS = 40_000; // the Worker's heartbeat is 30s
const ENDED_MS = 5_000; // clamped at the end this long: the snapshot is stale, show the track as ended
const BACKOFF = [2_000, 5_000, 15_000, 60_000];

const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);

// position of a Spotify snapshot `elapsed` ms after it arrived (the visitor's clock is never used)
export const spotifyPosition = (s, elapsed) => s.playing ? Math.min(s.positionMs + elapsed, s.duration) : Math.min(s.positionMs, s.duration);
export const spotifyEnded = (s, elapsed) => s.playing && s.duration > 0 && s.positionMs + elapsed > s.duration + ENDED_MS;

const artUrl = p => p?.startsWith('/art?') ? WORKER + p : (import.meta.env && import.meta.env.DEV && p?.startsWith('data:') ? p : null);
const fromSpotify = t => ({ id: t.id ?? null, title: t.title, artists: t.artists ?? [], album: t.album ?? null, duration_ms: t.duration_ms, url: t.url ?? null, art: artUrl(t.art) });
const fromLanyard = a => ({ id: null, title: a.details, artists: (a.state ?? '').split(/;\s*/).filter(Boolean), album: null, duration_ms: a.end - a.start, url: null, art: artUrl(a.art) });

const blank = () => ({ ready: false, offline: false, source: null, stale: false, viewers: 0, track: null, playing: false, position: () => 0, ended: () => false });

export const np = readable(blank(), set => {
  let dead = false, state = blank(), spotify = null, lanyard = null, working = false, tries = 0;
  let retryT, reconnectT, staleT, lanyardT, lastMsg = 0;
  const push = patch => set(state = { ...state, ...patch });

  function apply(data) {
    const at = performance.now(), track = data.track ? fromSpotify(data.track) : null;
    const snap = { playing: !!(track && data.playing), positionMs: data.position_ms ?? 0, duration: track?.duration_ms ?? 0 };
    push({
      ready: true, offline: false, source: 'spotify', stale: false, track, playing: snap.playing,
      position: () => track ? spotifyPosition(snap, performance.now() - at) : 0,
      ended: () => track ? spotifyEnded(snap, performance.now() - at) : false,
    });
    lastMsg = at;
    armStale();
  }

  // 40s without a message (the Worker sends one every 30s): the socket or the Worker's poller is dead, so show it and start a fresh socket
  function armStale() {
    clearTimeout(staleT);
    staleT = setTimeout(() => { if (state.source === 'spotify') { push({ stale: true }); reopen(); armStale(); } }, STALE_MS);
  }

  function reopen() {
    if (dead) return;
    clearTimeout(reconnectT);
    const ws = spotify; spotify = null;
    if (ws) { ws.onclose = ws.onmessage = ws.onerror = null; ws.close(); }
    openSpotify();
  }

  // a sleeping laptop or a network change can kill the socket without a close event, and timers are throttled in hidden tabs
  const wake = () => { if (working && !dead && document.visibilityState !== 'hidden' && performance.now() - lastMsg > STALE_MS) reopen(); };
  addEventListener('online', wake);
  document.addEventListener('visibilitychange', wake);

  function stopLanyard() {
    clearTimeout(lanyardT);
    const ws = lanyard; lanyard = null;
    if (ws) { ws.onclose = ws.onmessage = ws.onerror = null; ws.close(); }
  }

  function openLanyard() {
    if (dead || lanyard) return;
    let ws;
    try { ws = new WebSocket(LANYARD_WS); } catch { return; }
    lanyard = ws;
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.type !== 'update' || working) return;
      const a = (m.data?.current ?? []).find(x => x.type === 'listening' && x.source !== 'waiu' && x.details && x.end > x.start);
      push({
        ready: true, offline: false, source: 'lanyard', stale: false, track: a ? fromLanyard(a) : null, playing: !!a,
        position: () => a ? clamp(Date.now() - a.start, 0, a.end - a.start) : 0, // no pause or seek info on this feed
        ended: () => false,
      });
    };
    ws.onclose = () => {
      lanyard = null;
      if (dead || working) return;
      push({ ready: true, offline: true });
      lanyardT = setTimeout(openLanyard, 3_000);
    };
    ws.onerror = () => ws.close();
  }

  function fallback() {
    if (dead) return;
    openLanyard();
    clearTimeout(retryT);
    retryT = setTimeout(openSpotify, RETRY_MS);
  }

  function openSpotify() {
    if (dead || spotify) return;
    let ws, got = false;
    try { ws = new WebSocket(NP_WS); } catch { return fallback(); }
    spotify = ws;
    const firstT = setTimeout(() => { if (!got) ws.close(); }, FIRST_MS);
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === 'viewers') { if (Number.isInteger(m.count) && m.count >= 0) push({ viewers: m.count }); return; } // how many have /np open
      if (m.type !== 'np') return;
      if (m.error === 'auth') { working = false; ws.close(); return; }
      if (m.error || !m.data) return;
      got = true; working = true; tries = 0;
      clearTimeout(firstT); clearTimeout(retryT); stopLanyard();
      apply(m.data);
    };
    ws.onclose = () => {
      clearTimeout(firstT);
      spotify = null;
      if (dead) return;
      push({ viewers: 0 });
      if (working) reconnectT = setTimeout(openSpotify, BACKOFF[Math.min(tries++, BACKOFF.length - 1)]); // keep the last state, it goes stale
      else fallback();
    };
    ws.onerror = () => ws.close();
  }

  if (import.meta.env && import.meta.env.DEV && /[?&]demo/.test(location.search)) { // dev only: fake feed, see np-demo.js
    let stop;
    import('./np-demo.js').then(m => { if (!dead) stop = m.run(apply, n => push({ viewers: n })); });
    return () => { dead = true; clearTimeout(staleT); stop?.(); removeEventListener('online', wake); document.removeEventListener('visibilitychange', wake); };
  }

  openSpotify();
  return () => {
    dead = true;
    removeEventListener('online', wake); document.removeEventListener('visibilitychange', wake);
    [retryT, reconnectT, staleT, lanyardT].forEach(clearTimeout);
    stopLanyard();
    const ws = spotify; spotify = null;
    if (ws) { ws.onclose = ws.onmessage = ws.onerror = null; ws.close(); }
  };
});
