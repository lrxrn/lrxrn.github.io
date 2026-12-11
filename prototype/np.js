// Look 1 (Apple Music). Colours crossfade between two blob layers when the track changes.
import { mount } from './np-ui.js';

const layers = [...document.querySelectorAll('.layer')];
let cur = 0;
mount({
  colors(cols) {
    const next = layers[1 - cur], old = layers[cur];
    ['c1', 'c2', 'c3', 'c4'].forEach((k, n) => cols?.length ? next.style.setProperty('--' + k, cols[n % cols.length]) : next.style.removeProperty('--' + k));
    next.classList.remove('off'); next.classList.add('on'); old.classList.remove('on');
    setTimeout(() => old.classList.add('off'), 750); // stop painting the hidden layer once faded
    cur = 1 - cur;
  },
});
