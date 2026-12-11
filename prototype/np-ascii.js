// Look 2 (ASCII): asciify components over the shared controller. ?bg=mesh (default) | halo | drift | caustics | ocean
import { mount } from './np-ui.js';
import { fmt, q } from './np-core.js';

const $ = id => document.getElementById(id);
let K = null, tr = null, bg, orb, oc, orem, dec, dith, rects = [], dirty = true, cells = 40;
const root = document.documentElement;

// the progress bar is plain text: [====>-----]
const abar = $('abar'); let last = '';
function measure() {
  const p = Object.assign(document.createElement('span'), { textContent: 'M'.repeat(20), className: 'abar' });
  p.style.cssText = 'position:absolute;visibility:hidden;width:auto'; document.body.append(p);
  cells = Math.max(10, Math.floor(abar.clientWidth / (p.getBoundingClientRect().width / 20)) - 2); p.remove();
}
function drawBar(pos, dur) {
  const f = Math.round(pos / dur * cells);
  const s = `[${'='.repeat(Math.max(f - 1, 0))}${f ? '>' : ''}${'-'.repeat(cells - f)}]`;
  if (s !== last) abar.textContent = last = s;
}

const mark = () => { dirty = true; };
// ditherImage reads the <img> inside (a passed src would leave that img showing); the WebGL texture needs a CORS-clean load
function dither(t) {
  try { dith?.destroy(); dith = null; } catch {}
  if (!K || !t?.art) return;
  const img = $('art'); img.crossOrigin = 'anonymous'; img.src = t.art;
  try { dith = K.ditherImage($('artbox').firstElementChild, { tones: ['transparent', '--tone'], mark: 'dither', cellSize: 4 }); } catch (e) { console.warn('dither', e); }
}
const read = () => {
  if (!dirty) return rects;
  dirty = false;
  const ph = $('panel').getBoundingClientRect();
  rects = [...document.querySelectorAll('.live, .meta, .prog, #lyrics p')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect())
    .filter(r => r.bottom > ph.top - 80 && r.top < ph.bottom + 80 || r.height && r.top < ph.top);
  return rects;
};
addEventListener('resize', () => { mark(); measure(); });
addEventListener('scroll', mark, { passive: true, capture: true });

const ui = mount({
  colors(cols) {
    // the most vivid of the art's colours reads best as ink on either theme
    const vivid = x => { const n = x.match(/\d+/g).map(Number); return Math.max(...n) * (Math.max(...n) - Math.min(...n)); };
    const c = cols?.length ? [...cols].sort((a, b) => vivid(b) - vivid(a))[0] : null;
    root.style.setProperty('--tone', c ?? 'var(--violet)');
    try { bg?.update?.({ palette: c ?? 'var(--violet)' }); } catch {}
    mark();
  },
  track(t) {
    tr = t;
    // decode cannot re-target drawn text, so each track gets a fresh one
    try { dec?.destroy(); dec = K?.decode($('title'), { scramble: true, settle: 'text' }); } catch {}
    dither(t);
    try { orb?.loading(); } catch {}
    mark();
  },
  idle() { try { dec?.destroy(); dith?.destroy(); dec = dith = null; orb?.idle(); } catch {} mark(); },
  time(c, r) {
    if (oc) { oc.set(c); orem.set(r); } else { $('cur').textContent = fmt(c); $('rem').textContent = '-' + fmt(r); }
  },
  frame: drawBar,
  lines: mark,
  view() { mark(); requestAnimationFrame(measure); },
});
requestAnimationFrame(measure);

// asciify is optional: without WebGL2 or on a failed import, everything above stays plain text
import('asciify-engine/kit').then(k => {
  K = k;
  const which = q.get('bg') || 'mesh';
  try {
    bg = which === 'ocean'
      ? k.ocean($('bg'), { creatures: [{ kind: 'shark' }, { kind: 'manta' }, { kind: 'jellyfish', count: 1 }, { kind: 'school', count: 22 }], palette: { shark: '--iris', manta: '--teal', jellyfish: '--coral', school: '--tone', fish: '--tone' }, ink: '--tone', depth: .8, label: 'A quiet sea of fish' })
      : k.background($('bg'), { preset: k[which] ?? k.mesh, clear: read, clearPadding: 8, clearSoftness: 28, palette: 'var(--tone)', opacity: .8 });
  } catch (e) { console.warn('background unavailable', e); }
  try { orb = k.statusOrb($('orb'), { colourByState: false, ring: false }); document.body.classList.contains('idle') ? orb.idle() : orb.loading(); } catch {}
  try {
    oc = k.odometer($('cur'), { value: 0, format: fmt });
    orem = k.odometer($('rem'), { value: 0, format: s => '-' + fmt(s) });
  } catch { oc = orem = null; }
  dither(tr);
  const t = $('title');
  if (t.textContent && !document.body.classList.contains('idle')) try { dec = k.decode(t, { scramble: true, settle: 'text' }); } catch {}
}).catch(e => console.warn('asciify unavailable', e));
