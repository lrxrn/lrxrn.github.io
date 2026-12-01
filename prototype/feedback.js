import '@fontsource-variable/lexend';
import '../src/styles/global.css';
import './feedback.css';
import { toggleTheme } from '../src/stores/theme.js';
import { kit } from '../src/lib/asciify.js';

document.querySelector('.theme').onclick = toggleTheme;

const form = document.getElementById('fb');
const send = form.querySelector('.send');
const live = form.querySelector('[aria-live]');
let ring, label;

kit().then(({ beam, buttonLoading }) => {
  ring = beam(form, { palette: 'mono', mode: 'pulse' });
  label = buttonLoading(send, { announce: live });
}).catch(() => {});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (send.getAttribute('aria-disabled') === 'true') return;
  send.setAttribute('aria-disabled', 'true');
  ring?.reset();
  if (label) label.start('sending'); else send.textContent = 'sending';
  setTimeout(() => {
    const ok = form.message.value.trim() !== 'fail';
    ok ? ring?.success() : ring?.error();
    const text = ok ? 'sent, thanks' : 'not sent, retry';
    if (label) label[ok ? 'succeed' : 'fail'](text); else send.textContent = live.textContent = text;
    if (ok) form.reset(); // a failed message stays typed
    send.removeAttribute('aria-disabled');
    setTimeout(() => { ring?.reset(); if (label) label.reset(); else send.textContent = 'send'; }, 2400);
  }, 1400);
});
if (location.hash === '#open') form.closest('details').open = true;
