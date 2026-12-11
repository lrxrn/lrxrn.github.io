// Shared data side of the /np prototypes: waiu socket, lrclib lyrics, LRC parsing, colours from the art, a demo track.
export const ORIGIN = 'waiu.lrxrn.workers.dev';
export const q = new URLSearchParams(location.search);
export const fmt = s => { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function parseLrc(text) {
  const out = [];
  for (const row of text.split('\n')) {
    const line = row.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)) out.push({ t: (+m[1] * 60 + +m[2]) * 1000, text: line });
  }
  return out.sort((a, b) => a.t - b.t);
}
export function activeIndex(ls, pos) { // last line with t <= pos, -1 before the first
  let lo = 0, hi = ls.length - 1, r = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (ls[mid].t <= pos) { r = mid; lo = mid + 1; } else hi = mid - 1; }
  return r;
}

// up to 4 distinct dominant colours of the art; null if the image cannot be read (CORS) or fails
export function palette(src) {
  return new Promise(res => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onerror = () => res(null);
    im.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 24;
        const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 24, 24);
        const d = g.getImageData(0, 0, 24, 24).data, bins = new Map();
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], gr = d[i + 1], b = d[i + 2], sat = Math.max(r, gr, b) - Math.min(r, gr, b);
          const k = (r >> 5) << 6 | (gr >> 5) << 3 | b >> 5, e = bins.get(k) ?? { w: 0, n: 0, r: 0, g: 0, b: 0 };
          e.w += 1 + sat / 32; e.n++; e.r += r; e.g += gr; e.b += b; bins.set(k, e);
        }
        const picks = [];
        for (const e of [...bins.values()].sort((a, b) => b.w - a.w)) {
          const col = [e.r / e.n, e.g / e.n, e.b / e.n];
          if (picks.every(p => Math.hypot(p[0] - col[0], p[1] - col[1], p[2] - col[2]) > 70)) picks.push(col);
          if (picks.length === 4) break;
        }
        res(picks.map(c => `rgb(${c.map(Math.round)})`));
      } catch { res(null); }
    };
    im.src = src;
  });
}

// lrclib search; the worker sends no album so /api/get is not usable. Pick the closest duration that has synced lyrics.
export async function lyricsFor(t) {
  try {
    const u = new URL('https://lrclib.net/api/search');
    u.search = new URLSearchParams({ track_name: t.title, artist_name: t.artist.split(/[;,]/)[0].trim() });
    const list = await (await fetch(u)).json(), want = (t.end - t.start) / 1000;
    const hit = list.filter(x => Math.abs(x.duration - want) <= 3).sort((a, b) => Math.abs(a.duration - want) - Math.abs(b.duration - want));
    const best = hit.find(x => x.syncedLyrics);
    if (best) return { lines: parseLrc(best.syncedLyrics) };
    return { lines: [], note: hit.some(x => x.instrumental) ? 'Instrumental' : 'No synced lyrics' };
  } catch { return { lines: [], note: 'No synced lyrics' }; }
}

// flat shapes on a square, so the demo has real "album art" to read colours from
export function demoCover() {
  const c = document.createElement('canvas'); c.width = c.height = 480; const g = c.getContext('2d');
  g.fillStyle = '#1B2A6B'; g.fillRect(0, 0, 480, 480);
  g.fillStyle = '#F2A33A'; g.beginPath(); g.arc(340, 140, 84, 0, 7); g.fill();
  ['#E8454F', '#6B46F5', '#12A594', '#0D0B14'].forEach((col, i) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, 250 + i * 54);
    for (let x = 0; x <= 480; x += 12) g.lineTo(x, 250 + i * 54 + Math.sin(x / 48 + i) * 16);
    g.lineTo(480, 480); g.lineTo(0, 480); g.fill();
  });
  return c.toDataURL();
}

export function demoTrack() {
  const words = ['Hold the light a little longer', 'Tides are pulling me back home', 'Every wave a quiet answer', 'Count the stars along the shore', 'Salt and silver in my hands', 'Carry me beyond the blue', 'Nothing here will fade away', 'Let the current take us through'];
  const lrc = Array.from({ length: 40 }, (_, n) => { const t = 6 + n * 4.5; return `[${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}]${words[n % words.length]}`; }).join('\n');
  const start = Date.now() - 47000;
  return { title: 'Blue Hour Drift', artist: 'Low Tide', source: 'Spotify', start, end: start + 203000, art: demoCover(), lrc };
}

// the same activity filter as WAIU.svelte; calls onPlay(track) or onIdle(reason) on every update
export function live(onPlay, onIdle) {
  (function connect() {
    const ws = new WebSocket(`wss://${ORIGIN}/ws`);
    ws.onmessage = e => {
      const m = JSON.parse(e.data); if (m.type !== 'update') return;
      const a = (m.data.current ?? []).find(x => x.source === 'lanyard' && /spotify|apple music/i.test(x.name ?? '') && x.details);
      if (!a || !(a.end > a.start)) return onIdle('idle');
      onPlay({ title: a.details, artist: a.state ?? '', source: a.name, start: a.start, end: a.end, art: a.art?.startsWith('/art?') ? `https://${ORIGIN}${a.art}` : null });
    };
    ws.onclose = () => { onIdle('reconnecting'); setTimeout(connect, 3000); };
    ws.onerror = () => ws.close();
  })();
}
