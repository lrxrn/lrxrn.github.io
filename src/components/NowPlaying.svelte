<script>
  import { onMount, tick, untrack } from 'svelte';
  import { np } from '../lib/np.js';
  import { lyrics, activeIndex } from '../lib/lrc.js';
  import { palette, vivid } from '../lib/palette.js';
  import { kit } from '../lib/asciify.js';

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = s => { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  // ---- feed ----
  let track = $derived($np.track);
  let ready = $derived($np.ready);
  let key = $derived(track ? (track.id ?? `${track.title}|${track.artists[0] ?? ''}`) : null);
  let art = $derived(track?.art ?? null);
  let pos = $state(0);
  let ended = $state(false);
  let mode = $derived(!track ? '' : $np.stale ? 'stale' : ended ? 'ended' : $np.playing ? 'playing' : 'paused');
  let live = $derived(mode === 'playing');
  let durS = $derived(Math.round((track?.duration_ms ?? 0) / 1000));
  let sec = $derived(Math.floor(pos / 1000));
  let frac = $derived(track?.duration_ms ? Math.min(pos / track.duration_ms, 1) : 0);
  let label = $derived({ playing: 'lrxrn is listening to', paused: 'lrxrn paused', ended: 'Song ended', stale: 'lrxrn was listening to' }[mode] ?? '');
  let artFailed = $state(null);

  // position is advanced here, on a frame loop, only while something is moving
  let raf = 0;
  $effect(() => {
    const s = $np;
    untrack(() => sync(s));
    if (!s.track || !s.playing) return;
    const loop = () => { sync(s); if (!ended) raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  });
  function sync(s) {
    pos = s.position(); ended = s.ended();
    const i = activeIndex(lines, pos);
    if (i !== active) { if (active < 0 || Math.abs(i - active) > 3) snapNow(); active = i; }
  }

  $effect(() => { document.title = track ? `${track.title} · ${track.artists[0] ?? ''} | lrxrn` : 'Now playing | lrxrn'; });

  // ---- lyrics ----
  let lines = $state([]);
  let note = $state('');
  let active = $state(-1);
  let snap = $state(true);
  let sy = $state(0);
  let resizes = $state(0);
  let snapT;
  function snapNow() { snap = true; clearTimeout(snapT); snapT = setTimeout(() => (snap = false), 80); }

  $effect(() => {
    const k = key;
    untrack(() => { lines = []; active = -1; snapNow(); note = k ? 'Looking for lyrics…' : ''; });
    if (!k) return;
    const t = untrack(() => track);
    let gone = false;
    (async () => {
      const r = import.meta.env.DEV && t.id === 'demo' ? await (await import('../lib/np-demo.js')).lyrics() : await lyrics(t);
      if (gone) return;
      snapNow(); lines = r.lines; note = r.note ?? ''; active = activeIndex(lines, untrack(() => pos));
    })();
    return () => { gone = true; };
  });

  let lyricsEl = $state(null), panelEl = $state(null);
  // one shared offset moves every line, so lines can be staggered by their distance from the active one
  $effect(() => {
    active; lines; view; resizes;
    const first = lyricsEl?.children[Math.max(active, 0)];
    if (first && panelEl) sy = panelEl.clientHeight * 0.28 - first.offsetTop;
  });

  // ---- mobile views: player <-> lyrics, the art glides between its two sizes (FLIP, transform only) ----
  let view = $state(new URLSearchParams(location.search).get('view') === 'lyrics' ? 'lyrics' : 'player');
  let mainEl = $state(null), artbox = $state(null);
  async function toggle() {
    const a = artbox?.getBoundingClientRect();
    view = view === 'lyrics' ? 'player' : 'lyrics';
    snapNow();
    await tick();
    const b = artbox?.getBoundingClientRect();
    if (reduced || !a || !b || !a.width || !b.width) return;
    const s = artbox.style;
    s.transition = 'none'; s.transformOrigin = '0 0';
    s.transform = `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width})`;
    void artbox.offsetWidth;
    s.transition = 'transform 280ms var(--ease-out)'; s.transform = '';
    mainEl.classList.remove('vs'); void mainEl.offsetWidth; mainEl.classList.add('vs');
  }

  // entrance animations on every new track
  $effect(() => { if (key && mainEl) { mainEl.classList.remove('swap'); void mainEl.offsetWidth; mainEl.classList.add('swap'); } });

  // ---- background: two blob layers crossfade when the art colours change ----
  let layerA = $state(null), layerB = $state(null), cur = 0, offT = [0, 0], fieldH = $state(null), K = $state(null);
  function colors(cols) {
    const layers = [layerA, layerB], n = 1 - cur, next = layers[n], old = layers[cur];
    if (!next) return;
    ['c1', 'c2', 'c3', 'c4'].forEach((k, i) => cols ? next.style.setProperty('--' + k, cols[i % cols.length]) : next.style.removeProperty('--' + k));
    clearTimeout(offT[n]); // a pending "stop painting" for this layer must not fire now that it is the visible one
    next.classList.remove('off'); next.classList.add('on'); old.classList.remove('on');
    offT[cur] = setTimeout(() => old.classList.add('off'), 750); // stop painting the hidden layer once it has faded
    cur = n;
    const ink = cols ? vivid(cols) : 'var(--violet)';
    document.documentElement.style.setProperty('--tone', ink);
    try { fieldH?.update({ palette: ink }); } catch {}
  }
  $effect(() => {
    const src = art;
    if (!src) { if (untrack(() => track)) colors(null); return; }
    let gone = false;
    palette(src).then(c => { if (!gone) colors(c); });
    return () => { gone = true; };
  });

  // ---- asciify touches (all optional: without WebGL2 the page is the plain look) ----
  let fieldEl = $state(null), orbEl = $state(null), curEl = $state(null), remEl = $state(null), titleEl = $state(null);
  let oc = $state(null), orem = $state(null), orbH = $state(null), asc = $state(false);
  let rects = [], dirty = true;
  const mark = () => { dirty = true; };
  const read = () => {
    if (!dirty) return rects;
    dirty = false;
    rects = [...document.querySelectorAll('.live, .meta, .prog, .panel p')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect());
    return rects;
  };
  $effect(() => { active; lines; view; track; resizes; mark(); });

  onMount(() => {
    let dead = false;
    const onResize = () => { resizes++; snapNow(); mark(); };
    addEventListener('resize', onResize);
    kit().then(k => {
      if (dead) return;
      try { fieldH = k.background(fieldEl, { preset: k.mesh, clear: read, clearPadding: 8, clearSoftness: 28, palette: 'var(--tone)', opacity: .4 }); } catch {}
      K = k;
    }).catch(() => {});
    return () => { dead = true; removeEventListener('resize', onResize); clearTimeout(snapT); offT.forEach(clearTimeout); fieldH?.destroy(); };
  });

  // the status orb in the pill, while it is playing
  $effect(() => {
    if (!K || !orbEl) return;
    let o; try { o = K.statusOrb(orbEl, { colourByState: false, ring: false }); } catch { return; }
    orbH = o; asc = true;
    return () => { try { o.destroy(); } catch {} orbH = null; asc = false; };
  });
  $effect(() => { if (orbH) { if (live) orbH.loading(); else orbH.idle(); } });

  // the title decodes in on each track (decode cannot re-target drawn text, so each track gets a fresh one)
  $effect(() => {
    key;
    const el = titleEl;
    if (!K || !el || reduced) return;
    let gone = false, d;
    tick().then(() => { if (!gone) try { d = K.decode(el, { scramble: true, settle: 'text' }); } catch {} });
    return () => { gone = true; try { d?.destroy(); } catch {} };
  });

  // times roll; the odometer's own live region would announce every second, so it is switched off
  $effect(() => {
    if (!K || !curEl || !remEl) return;
    let a, b;
    try {
      const s = untrack(() => sec), r = untrack(() => durS - sec);
      a = K.odometer(curEl, { value: s, format: fmt });
      b = K.odometer(remEl, { value: r, format: n => '-' + fmt(n) });
      for (const e of [curEl, remEl]) e.querySelector('[aria-live]')?.setAttribute('aria-live', 'off');
    } catch { return; }
    oc = a; orem = b;
    return () => { try { a.destroy(); b.destroy(); } catch {} oc = orem = null; };
  });
  $effect(() => {
    const c = sec, r = Math.max(durS - sec, 0);
    if (!curEl || !remEl) return;
    if (oc && orem) { oc.set(c); orem.set(r); } else { curEl.textContent = fmt(c); remEl.textContent = '-' + fmt(r); }
  });
</script>

<a class="skip" href="#np">Skip to now playing</a>

<div class="bg" class:gone={!track} aria-hidden="true">
  <div class="layer on" bind:this={layerA}><i></i><i></i><i></i><i></i><i></i></div>
  <div class="layer off" bind:this={layerB}><i></i><i></i><i></i><i></i><i></i></div>
</div>
<div class="field" class:gone={!track} bind:this={fieldEl} aria-hidden="true"></div>
<div class="scrim" class:gone={!track} aria-hidden="true"></div>

<header class="top" class:wait={!ready}>
  {#if track}
    <p class="live" role="status">
      {#if mode === 'playing'}
        <span class="orb" class:on={!!K} bind:this={orbEl} aria-hidden="true"></span>
        <span class="eq" class:off={asc} aria-hidden="true"><i></i><i></i><i></i></span>
      {:else}
        <svg class="ico" class:ended={mode === 'ended'} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          {#if mode === 'paused'}<rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" />
          {:else if mode === 'ended'}<circle cx="12" cy="12" r="9" /><path d="M8 12.5l3 3 5-6" />
          {:else}<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />{/if}
        </svg>
      {/if}
      <span>{label}</span>
      {#if $np.source === 'spotify'}
        <svg class="sp" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" role="img" aria-label="on Spotify"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" /></svg>
      {/if}
    </p>
    {#if $np.viewers > 1}
      <p class="views" aria-label="{$np.viewers} people tuned in">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.4c1.8.8 3 2.7 3 5.6" /></svg>
        <span aria-hidden="true">{$np.viewers}</span>
      </p>
    {/if}
  {/if}
</header>

<main id="np" class="np" class:wait={!ready} data-view={view} tabindex="-1" bind:this={mainEl}>
  {#if track}
    <section class="player" aria-label="Now playing">
      <div class="art" bind:this={artbox}>
        <div class="art-in" class:paused={mode === 'paused'} class:noart={!art || artFailed === art}>
          {#if art && artFailed !== art}<img src={art} alt="" crossorigin="anonymous" onerror={() => (artFailed = art)} />{/if}
        </div>
      </div>
      <div class="meta">
        {#key key}
          <h1><svelte:element this={track.url ? 'a' : 'span'} href={track.url ?? undefined} target={track.url ? '_blank' : undefined} rel={track.url ? 'noopener noreferrer' : undefined} bind:this={titleEl}>{track.title}</svelte:element></h1>
        {/key}
        <p class="artist">{track.artists.join(', ')}</p>
        {#if track.album || $np.source !== 'spotify'}<p class="src">{[track.album, $np.source === 'spotify' ? '' : 'via Discord'].filter(Boolean).join(' · ')}</p>{/if}
      </div>
      <div class="prog">
        <div class="bar" role="progressbar" aria-label="Track progress" aria-valuemin="0" aria-valuemax={durS} aria-valuenow={sec} aria-valuetext="{fmt(sec)} of {fmt(durS)}"><i style:transform="scaleX({frac})"></i></div>
        <div class="times"><span bind:this={curEl}></span><span bind:this={remEl}></span></div>
      </div>
    </section>
    <section class="lyricsview" aria-label="Lyrics">
      <div class="panel" bind:this={panelEl}>
        <div class="lyrics" class:snap style:--sy="{sy}px" bind:this={lyricsEl}>
          {#if lines.length}
            {#each lines as l, i}
              <p class:on={i === active} class:near={active >= 0 && Math.abs(i - active) === 1} style:transition-delay="{snap ? 0 : Math.min(Math.abs(i - active), 4) * 15}ms">{#if i === active && l.words}{@const cw = l.words.findLastIndex(w => pos >= w.t)}{#each l.words as w, j}<span class:sung={j <= cw} class:now={j === cw}>{w.text}</span>{/each}{:else}{l.text || '♪'}{/if}</p>
            {/each}
          {:else if note}
            <p class="note">{note}</p>
          {/if}
        </div>
      </div>
    </section>
  {/if}
</main>

{#if track}
  <button class="toggle" class:on={view === 'lyrics'} aria-pressed={view === 'lyrics'} aria-label="Lyrics" onclick={toggle}>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /><path d="M8 9h8M8 13h5" /></svg>
  </button>
{:else if ready}
  <div class="nothing"><span class="emoji" aria-hidden="true">🙁</span><p>{$np.offline ? 'Reconnecting…' : 'Nothing playing'}</p></div>
{/if}

<style>
  /* the page's own tokens (global.css) plus a few local ones */
  .bg, .field, .scrim { position: fixed; inset: 0; pointer-events: none; }
  .gone { display: none; }
  .scrim { background: var(--bg); opacity: .4; }
  .wait { visibility: hidden; }

  /* background: flat blurred circles drifting on transform only, in the art's colours */
  .bg { overflow: hidden; filter: blur(64px); }
  .layer { position: absolute; inset: 0; opacity: 0; transition: opacity 700ms ease-out; }
  .layer.on { opacity: 1; }
  .layer.off { visibility: hidden; } .layer.off i { animation-play-state: paused; }
  .layer i { position: absolute; width: 70vmax; height: 70vmax; border-radius: 50%; opacity: .9; will-change: transform; }
  .layer i:nth-child(1) { background: var(--c1, var(--violet)); left: -22vmax; top: -20vmax; animation: d1 15s ease-in-out infinite alternate; }
  .layer i:nth-child(2) { background: var(--c2, var(--coral)); right: -26vmax; top: 2vmax; animation: d2 19s ease-in-out infinite alternate; }
  .layer i:nth-child(3) { background: var(--c3, var(--iris)); left: -14vmax; bottom: -30vmax; animation: d3 17s ease-in-out infinite alternate; }
  .layer i:nth-child(4) { background: var(--c4, var(--teal)); right: -18vmax; bottom: -28vmax; animation: d4 21s ease-in-out infinite alternate; }
  .layer i:nth-child(5) { background: var(--c1, var(--violet)); left: 18vw; top: 12vh; width: 46vmax; height: 46vmax; animation: d5 13s ease-in-out infinite alternate; }
  @keyframes d1 { to { transform: translate3d(34vmax, 26vmax, 0) rotate(40deg) scale(1.2); } }
  @keyframes d2 { to { transform: translate3d(-36vmax, 22vmax, 0) rotate(-30deg) scale(.82); } }
  @keyframes d3 { to { transform: translate3d(32vmax, -28vmax, 0) rotate(25deg) scale(1.15); } }
  @keyframes d4 { to { transform: translate3d(-28vmax, -24vmax, 0) rotate(-35deg) scale(.85); } }
  @keyframes d5 { to { transform: translate3d(-24vmax, 30vmax, 0) scale(1.3); } }

  /* top bar */
  .top { position: relative; z-index: 2; display: flex; justify-content: center; align-items: center; height: 56px; padding: 0 8px; max-width: 1080px; margin: 0 auto; }
  .top { gap: 8px; }
  .views { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding: 0 12px 0 10px; border-radius: 999px; background: color-mix(in oklab, var(--fg) 8%, transparent); color: var(--muted); font-size: 13px; font-weight: 500; }
  .live { display: inline-flex; align-items: center; gap: 8px; min-height: 32px; padding: 0 14px 0 8px; border-radius: 999px; background: color-mix(in oklab, var(--fg) 8%, transparent); font-size: 13px; font-weight: 500; }
  .orb { width: 22px; height: 22px; display: none; } .orb.on { display: inline-block; }
  .eq { display: inline-flex; align-items: flex-end; gap: 2px; height: 12px; margin-left: 6px; } .eq.off { display: none; }
  .eq i { width: 2px; height: 12px; border-radius: 1px; background: var(--coral); transform-origin: bottom; animation: eq .9s ease-in-out infinite alternate; }
  .eq i:nth-child(2) { animation-duration: 1.15s; animation-delay: -.4s; } .eq i:nth-child(3) { animation-duration: .78s; animation-delay: -.2s; }
  .sp { flex: none; margin-left: 2px; color: var(--muted); }
  .ico { flex: none; margin-left: 6px; color: var(--muted); } .ico.ended { color: var(--teal); }
  @keyframes eq { from { transform: scaleY(.25); } to { transform: scaleY(1); } }

  /* page: art, title and progress on the left, lyrics on the right (main's global grid and glass are overridden) */
  .np { position: relative; z-index: 1; max-width: 1080px; margin: 0 auto; padding: 8px 32px 40px; min-height: calc(100dvh - 56px); display: grid; grid-template-columns: minmax(280px, 400px) minmax(0, 1fr); gap: 0 72px; align-items: center; pointer-events: auto; }
  .np::before { display: none; }
  .player { display: grid; gap: 22px; }
  .art-in { aspect-ratio: 1; overflow: hidden; display: grid; place-items: center; background: var(--violet); border-radius: 14px; box-shadow: 0 24px 60px rgba(0, 0, 0, .32), 0 4px 14px rgba(0, 0, 0, .18); transition: transform 300ms var(--ease-out); }
  .art-in.paused { transform: scale(.9); } /* like Apple Music: the art steps back while paused */
  .art-in img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .art-in.noart::after { content: "\266A"; font-size: 64px; color: var(--bg); opacity: .85; }
  .meta { min-width: 0; }
  .meta h1 { font-size: clamp(22px, 2.6vw, 28px); line-height: 1.2; font-weight: 700; letter-spacing: -.02em; overflow-wrap: anywhere; }
  .meta h1 a { color: inherit; text-decoration: none; } .meta h1 a:hover { text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 3px; }
  .meta p { overflow-wrap: anywhere; }
  .artist { font-size: clamp(20px, 2.4vw, 24px); line-height: 1.25; color: color-mix(in oklab, var(--fg) 62%, transparent); margin-top: 2px; }
  .src { font: 12px var(--mono); margin-top: 10px; color: var(--muted); }
  .prog { display: grid; gap: 8px; }
  .bar { position: relative; height: 4px; overflow: hidden; border-radius: 2px; background: color-mix(in oklab, var(--fg) 20%, transparent); }
  .bar i { position: absolute; inset: 0; background: var(--fg); border-radius: 2px; transform-origin: left; transform: scaleX(0); will-change: transform; }
  .times { display: flex; justify-content: space-between; font: 12px var(--mono); color: color-mix(in oklab, var(--fg) 58%, transparent); font-variant-numeric: tabular-nums; }
  .panel { position: relative; height: min(72dvh, 680px); overflow: hidden; margin-inline: -20px; padding-inline: 20px; } /* the padding is room for the hopping word, which would be clipped at the edge */
  .lyrics { position: relative; }
  .lyrics p { transform: translateY(var(--sy, 0px)) scale(var(--s, .96)); transform-origin: left center; opacity: .28; font-size: clamp(26px, 3.1vw, 38px); font-weight: 700; line-height: 1.2; letter-spacing: -.02em; padding: .3em 0; overflow-wrap: anywhere;
    transition: transform 220ms var(--ease-out), opacity 220ms var(--ease-out); will-change: transform; }
  .lyrics p.on { --s: 1; opacity: 1; } .lyrics p.near { opacity: .5; }
  /* word-synced lines: words light up as they are sung */
  .lyrics p.on span { display: inline-block; white-space: pre; transform-origin: 50% 85%; opacity: .4; transition: opacity 120ms var(--ease-out), transform 260ms cubic-bezier(.34, 1.56, .64, 1); }
  .lyrics p.on span.sung { opacity: 1; }
  .lyrics p.on span.now { transform: translateY(-.07em) scale(1.12); } /* the word being sung hops up with a little overshoot (the one place a spring curve is used) */
  .lyrics.snap p { transition: none !important; }
  .lyrics p.note { --s: 1; opacity: 1; font: 400 15px/1.5 var(--sans); letter-spacing: 0; color: var(--muted); }
  .toggle { display: none; }

  /* nothing playing: one sad face on the plain theme background */
  .nothing { position: fixed; inset: 0; z-index: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 56px 24px 32px; text-align: center; }
  .emoji { font-size: min(24vmin, 150px); line-height: 1; animation: pop 300ms var(--ease-out) both; }
  .nothing p { font-size: 15px; font-weight: 500; color: var(--muted); }

  /* entrance motion: transform and opacity, 300ms or less */
  @keyframes pop { from { opacity: 0; transform: scale(.9); } }
  @keyframes rise { from { opacity: 0; transform: translateY(10px); } }
  @keyframes fade { from { opacity: 0; } }
  .np:global(.swap) .art-in { animation: pop 300ms var(--ease-out) both; }
  .np:global(.swap) .meta > *, .np:global(.swap) .prog { animation: rise 260ms var(--ease-out) both; }
  .np:global(.swap) .meta > :nth-child(2) { animation-delay: 40ms; } .np:global(.swap) .meta > :nth-child(3) { animation-delay: 80ms; } .np:global(.swap) .prog { animation-delay: 100ms; }
  .np:global(.vs) .lyricsview, .np:global(.vs) .meta, .np:global(.vs) .prog { animation: fade 220ms var(--ease-out) both; }

  @media (max-width: 720px) {
    .np { padding: 4px 28px 88px; gap: 0 14px; grid-template-columns: 56px minmax(0, 1fr); align-content: center; }
    .player { display: contents; }
    .art { grid-area: art; } .meta { grid-area: meta; } .prog { grid-area: prog; } .lyricsview { grid-area: lyr; }
    .np[data-view=player] { grid-template-areas: "art art" "meta meta" "prog prog"; row-gap: 22px; }
    .np[data-view=player] .art { width: min(100%, 46dvh); justify-self: center; }
    .np[data-view=player] .lyricsview { display: none; }
    .np[data-view=lyrics] { grid-template-areas: "art meta" "lyr lyr" "prog prog"; grid-template-rows: auto minmax(0, 1fr) auto; align-content: stretch; height: calc(100dvh - 56px); padding: 4px 24px 84px; row-gap: 12px; }
    .np[data-view=lyrics] .lyricsview { position: relative; min-height: 0; align-self: stretch; }
    .np[data-view=lyrics] .panel { position: absolute; inset: 0; height: auto; }
    .np[data-view=lyrics] .art-in { border-radius: 8px; box-shadow: none; animation: none; transform: none; }
    .np[data-view=lyrics] .meta h1 { font-size: 17px; } .np[data-view=lyrics] .artist { font-size: 15px; margin-top: 0; }
    .np[data-view=lyrics] .src { display: none; }
    .meta h1 { font-size: 22px; } .artist { font-size: 20px; }
    .lyrics p { font-size: clamp(26px, 7.6vw, 32px); }
    .toggle { position: fixed; right: 20px; bottom: 20px; z-index: 3; width: 44px; height: 44px; display: grid; place-items: center; border: 0; border-radius: 50%; background: color-mix(in oklab, var(--fg) 12%, transparent); color: var(--fg); cursor: pointer; transition: transform 120ms var(--ease-out); }
    .toggle:active { transform: scale(.94); }
    .toggle.on { background: var(--fg); color: var(--bg); }
  }
  @media (prefers-reduced-motion: reduce) {
    .layer i, .eq i, .art-in, .emoji, .np :global(*) { animation: none !important; }
    .lyrics p, .lyrics p span, .toggle, .layer { transition: none !important; }
    .lyrics p.on span.now { transform: none; }
  }
</style>
