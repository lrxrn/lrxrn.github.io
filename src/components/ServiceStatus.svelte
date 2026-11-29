<script>
  import { onMount } from 'svelte';
  import { kit } from '../lib/asciify.js';

  const SITE = 'https://status.lrxrn.dev';
  const STATES = {
    operational: ['Everything is working', '--online'],
    partial_outage: ['Some systems are having issues', '--idle'],
    major_outage: ['Major outage in progress', '--dnd'],
    maintenance: ['Under maintenance', '--idle'],
    unknown: ['Status is unknown', '--offline'],
  };

  let state = $state(null); // hidden until the first answer
  let el = $state(null);

  onMount(() => {
    const check = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(`${SITE}/api/v1/public/status`, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) throw new Error(res.status);
        const s = (await res.json()).banner.status;
        state = Object.hasOwn(STATES, s) ? s : 'unknown';
      } catch { state = 'unknown'; } // never claim "working" after a failed request
    };
    check();
    const timer = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  });

  // still ring when fine, turning beam when something needs a look; rebuilt only when the state changes
  $effect(() => {
    if (!el) return;
    const s = state;
    let b, dead = false;
    kit().then(({ beam }) => {
      if (dead) return;
      const colour = getComputedStyle(el).getPropertyValue(STATES[s][1]).trim();
      const calm = s === 'operational' || s === 'unknown';
      b = beam(el, { palette: [colour, colour], mode: calm ? 'pulse' : 'rotate', speed: s === 'major_outage' ? 1.6 : 1, depth: 10 });
    }).catch(() => {});
    return () => { dead = true; b?.destroy(); };
  });
</script>

{#if state}
  <a bind:this={el} class="status" href={SITE} style="--c: var({STATES[state][1]})" title={STATES[state][0]}>
    <span class="dot" aria-hidden="true"></span>
    <span class="label" role="status">{STATES[state][0]}</span>
  </a>
{/if}

<style>
  .status { position: fixed; z-index: 40; left: max(1rem, env(safe-area-inset-left)); bottom: max(1rem, env(safe-area-inset-bottom)); isolation: isolate; display: inline-flex; align-items: center; min-width: 44px; min-height: 44px; padding-right: 18px; border-radius: 999px; background: var(--surface); border: 1px solid var(--line); font: 12px var(--mono); text-decoration: none; animation: fade 200ms var(--ease-out); }
  .dot { flex: none; width: 10px; height: 10px; margin: 0 11px 0 16px; border-radius: 50%; background: var(--c); }
  .label { white-space: nowrap; }
  :global(html.peek) .status { bottom: calc(var(--footer-h, 0px) + 12px); }
  /* narrow screens: dot only, so it never meets the activity pill; the label stays for screen readers */
  @media (max-width: 640px) {
    .status { justify-content: center; width: 44px; padding: 0; }
    .dot { margin: 0; }
    .label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  }
  /* keeps the end of the footer clear of the badge until the column is wide enough to miss it */
  @media (max-width: 1200px) { :global(body:has(.status) footer) { padding-bottom: 64px; } }
  @media print { .status { display: none; } }
</style>
