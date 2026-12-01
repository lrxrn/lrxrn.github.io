<script>
  import { onMount } from 'svelte';
  import { isEnabled, sendFeedback } from '@sentry/browser';
  import { kit } from '../lib/asciify.js';

  let form, send, live, ring, label, timer, busy = false;
  let blocked = $state(false);
  // assembled here so the address is not in the page source
  const mail = 'mailto:' + ['me', 'lrxrn.dev'].join('@');

  onMount(() => {
    let dead = false;
    kit().then(({ beam, buttonLoading }) => {
      if (dead) return;
      ring = beam(form, { palette: 'mono', mode: 'pulse' });
      label = buttonLoading(send, { announce: live });
    }).catch(() => {});
    return () => { dead = true; clearTimeout(timer); ring?.destroy(); label?.destroy(); };
  });

  // plain text when asciify did not load
  function show(state, text) {
    if (label) label[state](text);
    else send.textContent = live.textContent = text;
  }

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(form));
    if (!data.message.trim()) return form.querySelector('textarea').focus();
    busy = true;
    send.setAttribute('aria-disabled', 'true'); // not `disabled`, which would drop keyboard focus
    clearTimeout(timer);
    ring?.reset();
    blocked = false;
    delete send.dataset.state;
    show('start', 'sending');
    let ok = false;
    try {
      // off outside production builds, where nothing would ever answer
      if (isEnabled()) { await sendFeedback(data, { includeReplay: false }); ok = true; }
    } catch {}
    ring?.[ok ? 'success' : 'error']();
    show(ok ? 'succeed' : 'fail', ok ? 'sent, thanks' : 'not sent, retry');
    if (ok) form.reset(); // a failed message stays typed
    blocked = !ok; // stays until the next try
    if (!label && !ok) send.dataset.state = 'error';
    busy = false;
    send.removeAttribute('aria-disabled');
    timer = setTimeout(() => { ring?.reset(); delete send.dataset.state; show('reset', 'send'); }, 2400);
  }
</script>

<details class="feedback">
  <summary>✎ feedback</summary>
  <form bind:this={form} onsubmit={submit}>
    <label>message<textarea name="message" rows="4" maxlength="4096" required></textarea></label>
    <div class="who">
      <label>name (optional)<input name="name" autocomplete="name"></label>
      <label>email (optional)<input name="email" type="email" autocomplete="email"></label>
    </div>
    <p>Sent with this page's address and your browser details. <a href="/privacy/">Privacy</a></p>
    <div><button class="send" bind:this={send}>send</button><span class="sr" bind:this={live} aria-live="polite"></span></div>
    <div role="alert">{#if blocked}<p class="blocked">Not sent. Your browser or something else blocked it. <a href={mail}>Email me instead</a></p>{/if}</div>
  </form>
</details>

<style>
  .feedback { flex: 1 1 100%; margin-top: -16px; }
  summary { display: inline-block; list-style: none; cursor: pointer; padding: 10px 14px; margin-left: -14px; min-height: 44px; line-height: 24px; border-radius: 999px; transition: color 120ms ease; }
  summary::-webkit-details-marker { display: none; }
  summary:hover, .feedback[open] summary { color: var(--violet); }
  summary:focus-visible { outline: 2px solid var(--violet); }
  form { position: relative; display: grid; gap: 12px; padding: 16px; border: 1px solid var(--line); border-radius: 20px; background: var(--surface); }
  .feedback[open] form { animation: open 200ms var(--ease-out); }
  @keyframes open { from { opacity: 0; transform: translateY(4px); } }
  label { display: grid; gap: 4px; font-size: 12px; }
  input, textarea { width: 100%; min-height: 44px; padding: 10px 16px; border: 1px solid var(--line); border-radius: 999px; background: var(--bg); color: var(--fg); font: 16px var(--sans); /* 16px stops iOS zooming */ transition: border-color 120ms ease; }
  textarea { border-radius: 16px; resize: vertical; }
  input:hover, textarea:hover { border-color: var(--violet); }
  .who { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  p { font-size: 12px; }
  .send { min-height: 44px; min-width: 96px; padding: 0 20px; border: 0; border-radius: 999px; background: var(--violet); color: var(--on-violet); font: 600 13px var(--mono); cursor: pointer; transition: transform 120ms var(--ease-out); }
  .send:active { transform: scale(.97); }
  /* the state is set by asciify (or by hand without it), so Svelte cannot see it */
  .send:global([data-state=error]) { background: var(--coral-text); }
  .blocked { line-height: 1.6; color: var(--coral-text); }
  .blocked a { display: inline-flex; align-items: center; min-height: 44px; }
  .blocked a:hover { color: var(--coral-text); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  /* peeking docks the footer over the sea, with no room for a form */
  :global(html.peek) .feedback { display: none; }
  @media (max-width: 640px) { .who { grid-template-columns: 1fr; } .send { width: 100%; } }
  @media (prefers-reduced-motion: reduce) { .feedback[open] form { animation: none; } .send:active { transform: none; } }
</style>
