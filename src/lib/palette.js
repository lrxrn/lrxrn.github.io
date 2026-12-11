// Up to 4 distinct dominant colours of an image (as rgb() strings), or null if it cannot be read (CORS) or fails to load.
export function palette(src) {
  return new Promise(res => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onerror = () => res(null);
    im.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 24;
        const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 24, 24);
        const d = g.getImageData(0, 0, 24, 24).data, bins = new Map();
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], gr = d[i + 1], b = d[i + 2], sat = Math.max(r, gr, b) - Math.min(r, gr, b);
          const k = (r >> 5) << 6 | (gr >> 5) << 3 | b >> 5, e = bins.get(k) ?? { w: 0, n: 0, r: 0, g: 0, b: 0 };
          e.w += 1 + sat / 32; e.n++; e.r += r; e.g += gr; e.b += b; bins.set(k, e);
        }
        const picks = [];
        for (const e of [...bins.values()].sort((a, b) => b.w - a.w)) {
          const col = [e.r / e.n, e.g / e.n, e.b / e.n];
          if (picks.every(p => Math.hypot(p[0] - col[0], p[1] - col[1], p[2] - col[2]) > 70)) picks.push(col);
          if (picks.length === 4) break;
        }
        res(picks.length ? picks.map(c => `rgb(${c.map(Math.round)})`) : null);
      } catch { res(null); }
    };
    im.src = src;
  });
}

// the most saturated and bright of the colours: the best single ink for the character field
export const vivid = cols => {
  const score = x => { const n = x.match(/\d+/g).map(Number); return Math.max(...n) * (Math.max(...n) - Math.min(...n)); };
  return [...cols].sort((a, b) => score(b) - score(a))[0];
};
