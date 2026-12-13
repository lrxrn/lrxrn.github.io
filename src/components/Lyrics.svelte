<script>
  import { untrack } from 'svelte';
  import { sweepsLetters } from '../lib/lrc.js';

  // lines: from lrc.js (withInterludes). active: index of the current line. pos: song position in ms, advanced by the page's frame loop.
  // snap: no transitions (track change, seek, resize). view and resizes only tell this component to measure again.
  let { lines, note, active, pos, snap, view, resizes } = $props();

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const letters = w => !reduced && sweepsLetters(w);
  const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

  let panelEl = $state(null), lyricsEl = $state(null), sy = $state(0);

  // one shared offset moves every line, so lines can be staggered by their distance from the active one
  $effect(() => {
    active; lines; view; resizes;
    const first = lyricsEl?.children[Math.max(active, 0)];
    if (first && panelEl) sy = panelEl.clientHeight * 0.28 - first.offsetTop;
  });

  // ---- word sweep: only the active line is touched each frame, values are rounded and unchanged values are not written ----
  let recs = [], shown = -1;
  $effect(() => { // the DOM is built once per track by the template; here it is only read
    lines;
    recs = lyricsEl ? [...lyricsEl.children].map((p, i) => {
      const l = lines[i];
      if (!l) return null;
      if (l.interlude) { const dots = [...p.querySelectorAll('i')]; return { l, dotsEl: p.firstElementChild, dots, lit: [], lift: [] }; }
      if (!l.words) return null;
      return { l, words: [...p.querySelectorAll('.w, .lw')].map((el, j) => el.classList.contains('lw')
        ? { w: l.words[j], letters: [...el.children].map(m => ({ el: m, clip: m.querySelector('.clip'), bright: m.querySelector('.bright') })) }
        : { w: l.words[j], el, clip: el.querySelector('.clip'), bright: el.querySelector('.bright') }) };
    }) : [];
    shown = -1;
  });

  const fill = (o, f) => { const q = Math.round(f * 200) / 200; if (q === o.q) return; o.q = q; o.clip.style.transform = `translateX(${(q - 1) * 100}%)`; o.bright.style.transform = `translateX(${(1 - q) * 100}%)`; };
  const lift = (o, v, px, grow) => { const q = Math.round(v * 100) / 100; if (q === o.v) return; o.v = q; o.el.style.transform = q ? `translate3d(0,${-px * q}px,0) scale(${1 + grow * q})` : ''; };
  const reset = r => { if (r?.words) for (const o of r.words) for (const m of o.letters ?? [o]) { fill(m, 0); lift(m, 0, 0, 0); } };

  function paint(r, t) {
    if (r.dotsEl) return interlude(r, t);
    for (const o of r.words) {
      const p = clamp((t - o.w.t) / (o.w.end - o.w.t));
      if (reduced) { fill(o, p > 0 ? 1 : 0); continue; } // calm version: a word brightens when it starts
      if (o.letters) { // a long word: a window of lift travels along the letters, each fills in turn
        const n = o.letters.length, width = Math.max(0.16, 1.8 / n), centre = p + width * smooth(0.7, 1, p);
        o.letters.forEach((m, i) => { fill(m, clamp(p * n - i)); lift(m, p > 0 ? smooth(0, 1, 1 - clamp(Math.abs(centre - (i + 0.5) / n) / width)) : 0, 5.5, 0.02); });
      } else { fill(o, p); lift(o, p > 0 && p < 1 ? Math.sin(p * Math.PI) : 0, 5, 0.018); }
    }
  }

  function interlude(r, t) {
    const lp = clamp((t - r.l.t) / (r.l.end - r.l.t)), fade = smooth(0, 0.22, lp), out = reduced ? 0 : smooth(0.76, 1, lp);
    const vis = Math.round(fade * (1 - smooth(0.88, 1, lp)) * 100) / 100, y = Math.round(-24 * out), sc = reduced ? 1 : Math.round((0.72 + 0.28 * fade) * 100) / 100, s = r.dotsEl.style;
    if (r.vis !== vis) { r.vis = vis; s.opacity = vis; }
    if (r.y !== y || r.sc !== sc) { r.y = y; r.sc = sc; s.transform = `translateY(${y}px) scale(${sc})`; }
    r.dots.forEach((d, i) => {
      const a = i / 3, b = (i + 1) / 3, lit = lp >= a, h = !reduced && lit && lp < b ? Math.round(Math.sin(((lp - a) / (b - a)) * Math.PI) * 60) / 10 : 0;
      if (lit !== r.lit[i]) { r.lit[i] = lit; d.style.opacity = lit ? 1 : ''; }
      if (h !== r.lift[i]) { r.lift[i] = h; d.style.transform = h ? `translateY(${-h}px)` : ''; }
    });
  }

  $effect(() => {
    const t = pos, a = active; lines;
    untrack(() => { if (a !== shown) { reset(recs[shown]); shown = a; } if (recs[a]) paint(recs[a], t); });
  });
</script>

<div class="panel" bind:this={panelEl}>
  <div class="lyrics" class:snap style:--sy="{sy}px" bind:this={lyricsEl}>
    {#if lines.length}
      {#each lines as l, i}
        <p class="line" class:inter={l.interlude} class:on={i === active} class:near={active >= 0 && Math.abs(i - active) === 1} style:transition-delay="{snap ? 0 : Math.min(Math.abs(i - active), 4) * 15}ms" dir={l.interlude ? undefined : 'auto'} aria-hidden={l.interlude ? 'true' : undefined}>
          {#if l.interlude}<span class="dots"><i></i><i></i><i></i></span>{:else if l.words}<span class="sr">{l.text}</span><span aria-hidden="true">{#each l.words as w}{#if letters(w)}<span class="lw">{#each [...w.text] as ch}<span class="l"><span class="dim">{ch}</span><span class="clip"><span class="bright">{ch}</span></span></span>{/each}</span>{:else}<span class="w"><span class="dim">{w.text}</span><span class="clip"><span class="bright">{w.text}</span></span></span>{/if}{/each}</span>{:else}{l.text}{/if}
        </p>
      {/each}
    {:else if note}
      <p class="note">{note}</p>
    {/if}
  </div>
</div>

<style>
  .panel { position: relative; height: min(72dvh, 680px); overflow: hidden; margin-inline: -20px; padding-inline: 20px; } /* the padding is room for the hopping word, which would be clipped at the edge */
  .lyrics { position: relative; }
  .line { transform: translateY(var(--sy, 0px)) scale(var(--s, .96)); transform-origin: left center; opacity: .28; font-size: clamp(26px, 3.1vw, 38px); font-weight: 700; line-height: 1.2; letter-spacing: -.02em; padding: .3em 0; overflow-wrap: anywhere;
    transition: transform 220ms var(--ease-out), opacity 220ms var(--ease-out); will-change: transform; }
  .line.on { --s: 1; opacity: 1; } .line.near { opacity: .5; }
  .lyrics.snap .line { transition: none !important; }
  .note { --s: 1; opacity: 1; font: 400 15px/1.5 var(--sans); letter-spacing: 0; color: var(--muted); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

  /* a word is a dim copy plus a bright copy behind a window that moves across it: transforms only */
  .w, .l { position: relative; display: inline-block; white-space: pre; transform-origin: 50% 85%; }
  .lw { white-space: pre; }
  .clip { position: absolute; inset: 0; overflow: hidden; transform: translateX(-100%); pointer-events: none; }
  .bright { position: absolute; left: 0; top: 0; white-space: pre; transform: translateX(100%); }
  .line.on .dim { opacity: .4; } /* only the active line shows the sweep, every other line is plain text */
  .line:not(.on) .clip { display: none; }

  /* interlude: three dots */
  .inter { padding: .5em 0 .5em .15em; }
  .dots { display: flex; gap: .5em; width: max-content; opacity: 0; transform-origin: left center; will-change: transform, opacity; }
  .dots i { width: .36em; height: .36em; border-radius: 50%; background: var(--fg); opacity: .35; }

  @media (max-width: 720px) { .line { font-size: clamp(26px, 7.6vw, 32px); } }
  @media (prefers-reduced-motion: reduce) { .line { transition: none !important; } }
</style>
