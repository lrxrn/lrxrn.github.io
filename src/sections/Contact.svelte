<script>
  import { onMount } from 'svelte';
  import SectionTitle from '../components/SectionTitle.svelte';
  import { kit } from '../lib/asciify.js';

  // shown as me(at)lrxrn.dev; the real address is only assembled in the browser (mailto and copy)
  const email = ['me', 'lrxrn.dev'].join('@');
  const shown = 'me(at)lrxrn.dev';
  let btn, menu, copied = $state(false), timer;

  onMount(() => {
    let b, dead = false;
    kit().then(({ beam }) => { if (!dead) b = beam(btn, { palette: 'mono', mode: 'pulse' }); }).catch(() => {});
    return () => { dead = true; clearTimeout(timer); b?.destroy(); };
  });

  async function copy() {
    try { await navigator.clipboard.writeText(email); } catch { return; }
    copied = true;
    clearTimeout(timer);
    timer = setTimeout(() => { copied = false; menu?.hidePopover(); }, 1200);
  }

  // popovers sit in the top layer, so place it under the button by hand
  function place(e) {
    if (e.newState !== 'open') return;
    const r = btn.getBoundingClientRect();
    menu.style.left = `${r.left + scrollX}px`;
    menu.style.top = `${r.bottom + scrollY + 8}px`;
    menu.style.minWidth = `${r.width}px`;
  }
</script>

<!-- Lucide icons (ISC) -->
{#snippet icon(name)}
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    {#if name === 'mail'}<rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    {:else if name === 'copy'}<rect width="14" height="14" x="8" y="8" rx="2" ry="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    {:else}<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" />{/if}
  </svg>
{/snippet}

<section class="reveal" style="--i:5">
  <SectionTitle>Contact</SectionTitle>
  <p class="lede"><span class="dot" aria-hidden="true"></span>Open to stuff. Collabs, good ideas, say hi.</p>
  <div class="actions">
    <button class="btn" type="button" popovertarget="mail-menu" bind:this={btn}>{@render icon('mail')}{shown}</button>
    <a class="resume" href="/resume/">{@render icon('resume')}Resume</a>
    <span class="sr" aria-live="polite">{copied ? 'Email copied' : ''}</span>
  </div>
  <div id="mail-menu" popover bind:this={menu} onbeforetoggle={place}>
    <button type="button" onclick={copy}>{@render icon('copy')}{copied ? 'Copied' : 'Copy address'}</button>
    <a href="mailto:{email}" onclick={() => menu.hidePopover()}>{@render icon('mail')}Open mail app</a>
  </div>
  <p class="elsewhere">
    <a class="tip" data-tip="lrxrn" aria-label="GitHub, lrxrn" target="_blank" rel="noopener noreferrer" href="https://github.com/lrxrn">GitHub</a> ·
    <a class="tip" data-tip="meesum-ahmed" aria-label="LinkedIn, meesum-ahmed" target="_blank" rel="noopener noreferrer" href="https://linkedin.com/in/meesum-ahmed">LinkedIn</a> ·
    <a class="tip" data-tip="m13kx" aria-label="Discord, m13kx" target="_blank" rel="noopener noreferrer" href="https://discord.com/users/375599041284669452">Discord</a>
  </p>
</section>

<style>
  .lede { font-size: 17px; margin-bottom: 24px; max-width: 34ch; }
  .dot { display: inline-block; width: 8px; height: 8px; margin-right: 10px; border-radius: 50%; background: var(--coral); vertical-align: 1px; }
  .actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
  svg { flex: none; width: 18px; height: 18px; }
  .btn { position: relative; display: inline-flex; align-items: center; gap: 10px; border: 0; font-family: inherit; cursor: pointer; min-height: 48px; padding: 0 24px; border-radius: 999px; background: var(--violet); color: var(--on-violet); font-weight: 600; font-size: 15px; text-decoration: none; overflow-wrap: anywhere; transition: transform 120ms var(--ease-out); }
  .btn:hover { color: var(--on-violet); } .btn:active, .resume:active { transform: scale(.97); }
  .resume { display: inline-flex; align-items: center; gap: 10px; justify-content: center; text-decoration: none; min-height: 48px; min-width: 88px; padding: 0 20px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--fg); font: 500 15px var(--sans); cursor: pointer; transition: transform 120ms var(--ease-out), border-color 120ms ease; }
  .resume:hover { border-color: var(--violet); }
  #mail-menu { position: absolute; inset: auto; margin: 0; padding: 6px; border: 1px solid var(--line); border-radius: 16px; background: var(--bg); color: var(--fg); }
  #mail-menu > * { box-sizing: border-box; display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 0 14px; border: 0; border-radius: 10px; background: transparent; color: inherit; font: 500 15px var(--sans); text-decoration: none; cursor: pointer; }
  #mail-menu > :hover { color: var(--violet); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .elsewhere { margin-top: 24px; font-size: 15px; color: var(--muted); }
  /* username tooltip on hover or keyboard focus */
  .tip { position: relative; }
  .tip::after { content: attr(data-tip); position: absolute; left: 50%; bottom: calc(100% + 8px); transform: translateX(-50%) scale(.97); transform-origin: bottom center; white-space: nowrap; pointer-events: none; opacity: 0;
    padding: 4px 10px; border-radius: 999px; font: 12px var(--mono); color: var(--fg); background: var(--surface); border: 1px solid var(--line); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); transition: opacity 125ms var(--ease-out), transform 125ms var(--ease-out); }
  .tip:focus-visible::after { opacity: 1; transform: translateX(-50%); }
  @media (hover: hover) and (pointer: fine) { .tip:hover::after { opacity: 1; transform: translateX(-50%); } }
  @media (prefers-reduced-motion: reduce) { .tip::after { transition: opacity 125ms; transform: translateX(-50%); } }
  @media (max-width: 640px) { .btn { flex: 1 1 100%; justify-content: center; padding: 10px 20px; } .resume { flex: 1 1 100%; } }
  @media (prefers-reduced-motion: reduce) { .btn, .resume { transform: none !important; } }
</style>
