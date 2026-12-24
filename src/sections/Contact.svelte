<script>
  import { onMount } from 'svelte';
  import SectionTitle from '../components/SectionTitle.svelte';
  import { kit } from '../lib/asciify.js';

  // shown as me(at)lrxrn.dev; the real address is only assembled in the browser (mailto and copy)
  const email = ['me', 'lrxrn.dev'].join('@');
  const shown = 'me(at)lrxrn.dev';
  // pictures are copies in public/avatars, so visitors never contact Discord or GitHub; logos are Simple Icons (CC0)
  const profiles = [
    { site: 'Discord', name: 'mikko', at: 'm13kx', url: 'https://discord.com/users/375599041284669452', img: '/avatars/discord.webp',
      mark: 'M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z' },
    { site: 'GitHub', name: 'Meesum Ahmed', at: 'lrxrn', url: 'https://github.com/lrxrn', img: '/avatars/github.webp',
      mark: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12' },
  ];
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
  <div class="profiles">
    {#each profiles as p}
      <a class="profile" href={p.url} target="_blank" rel="noopener noreferrer" aria-label="{p.site}: {p.name}, @{p.at}">
        <img src={p.img} alt="" width="48" height="48" loading="lazy" />
        <span><b>{p.name}</b><small>@{p.at}</small></span>
        <svg class="mark" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d={p.mark} /></svg>
      </a>
    {/each}
  </div>
  <p class="elsewhere"><a class="tip" data-tip="meesum-ahmed" aria-label="LinkedIn, meesum-ahmed" target="_blank" rel="noopener noreferrer" href="https://linkedin.com/in/meesum-ahmed">LinkedIn</a></p>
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
  .profiles { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 24px; }
  .profile { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 14px; padding: 14px 16px; border: 1px solid var(--line); border-radius: 16px; background: var(--surface); text-decoration: none; transition: transform 120ms var(--ease-out), border-color 120ms ease; }
  .profile:hover { color: inherit; border-color: var(--violet); } .profile:active { transform: scale(.97); }
  .profile img { display: block; border-radius: 50%; }
  .profile b, .profile small { display: block; line-height: 1.4; overflow-wrap: anywhere; } .profile b { font-weight: 600; } .profile small { font: 13px/1.4 var(--mono); color: var(--muted); }
  .mark { align-self: start; color: var(--muted); } .profile:hover .mark { color: var(--violet); }
  .elsewhere { margin-top: 16px; font-size: 15px; color: var(--muted); }
  /* username tooltip on hover or keyboard focus */
  .tip { position: relative; }
  .tip::after { content: attr(data-tip); position: absolute; left: 50%; bottom: calc(100% + 8px); transform: translateX(-50%) scale(.97); transform-origin: bottom center; white-space: nowrap; pointer-events: none; opacity: 0;
    padding: 4px 10px; border-radius: 999px; font: 12px var(--mono); color: var(--fg); background: var(--surface); border: 1px solid var(--line); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); transition: opacity 125ms var(--ease-out), transform 125ms var(--ease-out); }
  .tip:focus-visible::after { opacity: 1; transform: translateX(-50%); }
  @media (hover: hover) and (pointer: fine) { .tip:hover::after { opacity: 1; transform: translateX(-50%); } }
  @media (prefers-reduced-motion: reduce) { .tip::after { transition: opacity 125ms; transform: translateX(-50%); } }
  @media (max-width: 640px) { .btn { flex: 1 1 100%; justify-content: center; padding: 10px 20px; } .resume { flex: 1 1 100%; } .profiles { grid-template-columns: 1fr; } }
  @media (prefers-reduced-motion: reduce) { .btn, .resume, .profile { transform: none !important; } }
</style>
