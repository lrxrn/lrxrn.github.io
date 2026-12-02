<script>
  import { tick } from 'svelte';
  import SectionTitle from '../components/SectionTitle.svelte';
  import stack from '../data/stack.json';

  // a new order on every load
  const shuffle = items => items.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  const groups = stack.map(g => ({ ...g, items: shuffle(g.items) }));

  const TWO_ROWS = 70; // two 31px pills and the 8px gap; keep in step with .clip
  let heights = $state([]);
  let open = $state([]);

  let pop, arrowX = $state(0), pos = $state({ left: 0, top: 0 });
  let current = $state.raw(null), chip, instant = $state(false);

  function place() {
    if (!pop.matches(':popover-open')) return;
    const c = chip.getBoundingClientRect(), w = pop.offsetWidth, mid = c.left + c.width / 2;
    const left = Math.max(12, Math.min(mid - w / 2, document.documentElement.clientWidth - w - 12));
    pos = { left: left + scrollX, top: c.bottom + 10 + scrollY };
    arrowX = mid - left;
  }

  async function show(e, item) {
    chip = e.currentTarget;
    current = item;
    instant = e.detail === 0; // keyboard: no animation
    if (pop.matches(':popover-open')) pop.hidePopover();
    await tick();
    pop.showPopover();
    place();
  }

  // keyboard focus can land on a chip in a clipped row: open the group so it is visible
  function reveal(e, i) {
    if (e.target.offsetTop >= TWO_ROWS) { open[i] = true; e.currentTarget.scrollTop = 0; }
  }
</script>

<svelte:window onresize={place} />

<section class="reveal" style="--i:1">
  <SectionTitle>Stack</SectionTitle>
  {#each groups as group, i}
    <div class="stack">
      <span class="k">{group.name}</span>
      <div>
        <!-- clipped, not removed: every pill stays readable to screen readers and search -->
        <div class="clip" class:open={open[i]} id="stack-{i}" onfocusin={e => reveal(e, i)}>
          <ul bind:offsetHeight={heights[i]}>
            {#each group.items as item}
              <li><button type="button" class="chip" style="--c:{item.color || '#888'}" popovertarget="stack-pop" popovertargetaction="show" aria-expanded={current === item} onclick={e => show(e, item)}>{item.name}</button></li>
            {/each}
          </ul>
        </div>
        {#if heights[i] > TWO_ROWS}
          <button type="button" class="more" aria-expanded={!!open[i]} aria-controls="stack-{i}" aria-label="{open[i] ? 'Show fewer' : 'Show all'} {group.name}" onclick={() => (open[i] = !open[i])}>{open[i] ? 'less' : 'show all'}</button>
        {/if}
      </div>
    </div>
  {/each}
  <div bind:this={pop} id="stack-pop" popover role="dialog" aria-labelledby="stack-pop-name" class:instant
    style="--c:{current?.color || '#888'}; --x:{arrowX}px; left:{pos.left}px; top:{pos.top}px"
    ontoggle={() => { if (!pop.matches(':popover-open')) current = null; }}>
    {#if current}
      <b id="stack-pop-name">{current.name}</b>
      <p>{current.info}</p>
      <a href={current.url} target="_blank" rel="noopener" aria-label="{current.name} official website, opens in a new tab">
        {new URL(current.url).hostname.replace('www.', '')}
        <!-- Lucide "external-link" -->
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></svg>
      </a>
    {/if}
  </div>
</section>

<style>
  .stack { display: grid; grid-template-columns: 96px 1fr; gap: 12px; padding: 12px 0; }
  .k { font: 13px/2 var(--mono); color: var(--muted); }
  /* the 4px padding keeps focus rings from being clipped */
  .clip { max-height: 78px; overflow: hidden; padding: 4px; margin: -4px; }
  .clip.open { max-height: none; }
  .more { all: unset; cursor: pointer; display: inline-flex; align-items: center; min-height: 44px; font: 12px var(--mono); color: var(--muted); }
  .more:hover { color: var(--violet); }
  .more:focus-visible { outline: 2px solid var(--violet); outline-offset: 2px; }
  @media print { .clip { max-height: none; } .more { display: none; } }
  ul { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
  li { display: flex; }
  .chip { position: relative; font: 13px/1 var(--sans); padding: 8px 12px; border-radius: 999px; cursor: pointer; transition: transform 120ms var(--ease-out);
    color: color-mix(in srgb, var(--c) 55%, var(--fg)); background: color-mix(in srgb, var(--c) 14%, transparent); border: 1px solid color-mix(in srgb, var(--c) 38%, transparent); }
  .chip::after { content: ""; position: absolute; inset: -7px 0; } /* 44px tap target, same look */
  .chip:active { transform: scale(.97); }
  .chip[aria-expanded=true] { border-color: var(--c); }

  [popover] { position: absolute; inset: auto; margin: 0; overflow: visible; width: min(280px, calc(100vw - 24px)); padding: 14px 16px 6px; border-radius: 16px;
    color: var(--fg); background: var(--bg); border: 1px solid color-mix(in srgb, var(--c) 55%, var(--line));
    opacity: 0; transform: translateY(-4px) scale(.96); transform-origin: var(--x) 0; }
  [popover]:popover-open { opacity: 1; transform: none; transition: opacity 160ms var(--ease-out), transform 160ms var(--ease-out); }
  @starting-style { [popover]:popover-open { opacity: 0; transform: translateY(-4px) scale(.96); } }
  [popover].instant { transition: none; }
  [popover]::before { content: ""; position: absolute; top: -6px; left: calc(var(--x) - 5px); width: 10px; height: 10px; rotate: 45deg; background: var(--bg); border: solid color-mix(in srgb, var(--c) 55%, var(--line)); border-width: 1px 0 0 1px; }
  b { display: block; font-weight: 500; }
  p { font-size: 14px; color: var(--muted); margin-top: 6px; }
  a { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; font: 12px var(--mono); color: var(--violet); text-decoration: none; }
  @media (prefers-reduced-motion: reduce) { [popover], [popover]:popover-open { transform: none; } .chip { transform: none !important; } }
  @media print { [popover] { display: none; } }
  @media (max-width: 640px) { .stack { grid-template-columns: 1fr; gap: 4px; } }
</style>
