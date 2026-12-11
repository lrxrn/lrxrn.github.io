// Look 3 (mix): Apple Music look from np.js + asciify touches from np-ascii.js. asciify is optional; without it this is look 1.
import { mount } from './np-ui.js';
import { fmt } from './np-core.js';

const $ = id => document.getElementById(id);
const layers = [...document.querySelectorAll('.layer')];
let cur = 0, K = null, field, orb, oc, orem, dec, rects = [], dirty = true;
const mark = () => { dirty = true; };
const read = () => {
  if (!dirty) return rects;
  dirty = false;
  rects = [...document.querySelectorAll('.live, .meta, .prog, #lyrics p')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect());
  return rects;
};
addEventListener('resize', mark);

const vivid = x => { const n = x.match(/\d+/g).map(Number); return Math.max(...n) * (Math.max(...n) - Math.min(...n)); };

mount({
  colors(cols) {
    const next = layers[1 - cur], old = layers[cur];
    ['c1', 'c2', 'c3', 'c4'].forEach((k, n) => cols?.length ? next.style.setProperty('--' + k, cols[n % cols.length]) : next.style.removeProperty('--' + k));
    next.classList.remove('off'); next.classList.add('on'); old.classList.remove('on');
    setTimeout(() => old.classList.add('off'), 750);
    cur = 1 - cur;
    const c = cols?.length ? [...cols].sort((a, b) => vivid(b) - vivid(a))[0] : null;
    document.documentElement.style.setProperty('--tone', c ?? 'var(--violet)');
    try { field?.update?.({ palette: c ?? 'var(--violet)' }); } catch {}
    mark();
  },
  track() {
    try { dec?.destroy(); dec = K?.decode($('title'), { scramble: true, settle: 'text' }); } catch {}
    try { orb?.loading(); } catch {}
    mark();
  },
  idle() { try { dec?.destroy(); dec = null; orb?.idle(); } catch {} mark(); },
  time(c, r) { if (oc) { oc.set(c); orem.set(r); } else { $('cur').textContent = fmt(c); $('rem').textContent = '-' + fmt(r); } },
  lines: mark,
  view: mark,
});

import('asciify-engine/kit').then(k => {
  K = k;
  try { field = k.background($('field'), { preset: k.mesh, clear: read, clearPadding: 8, clearSoftness: 28, palette: 'var(--tone)', opacity: .4 }); } catch (e) { console.warn('field unavailable', e); }
  try { orb = k.statusOrb($('orb'), { colourByState: false, ring: false }); document.body.classList.contains('idle') ? orb.idle() : orb.loading(); document.body.classList.add('asc'); } catch {}
  try { oc = k.odometer($('cur'), { value: 0, format: fmt }); orem = k.odometer($('rem'), { value: 0, format: s => '-' + fmt(s) }); } catch { oc = orem = null; }
  if (!document.body.classList.contains('idle')) try { dec = k.decode($('title'), { scramble: true, settle: 'text' }); } catch {}
}).catch(e => console.warn('asciify unavailable', e));
