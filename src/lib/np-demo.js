// Dev only (npm run dev, /np/?demo | ?demo=paused | ?demo=idle | ?demo=skip). Never part of the production build: np.js imports it behind import.meta.env.DEV.
const cover = () => {
  const c = document.createElement('canvas'); c.width = c.height = 480; const g = c.getContext('2d');
  g.fillStyle = '#1B2A6B'; g.fillRect(0, 0, 480, 480);
  g.fillStyle = '#F2A33A'; g.beginPath(); g.arc(340, 140, 84, 0, 7); g.fill();
  ['#E8454F', '#6B46F5', '#12A594', '#0D0B14'].forEach((col, i) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, 250 + i * 54);
    for (let x = 0; x <= 480; x += 12) g.lineTo(x, 250 + i * 54 + Math.sin(x / 48 + i) * 16);
    g.lineTo(480, 480); g.lineTo(0, 480); g.fill();
  });
  return c.toDataURL();
};

const words = ['Hold the light a little longer', 'Tides are pulling me back home', 'Every wave a quiet answer', 'Count the stars along the shore', 'Salt and silver in my hands', 'Carry me beyond the blue', 'Nothing here will fade away', 'Let the current take us through'];
// every other line is word-synced, so both looks can be checked: the words share the line's 4.5s by their length
export const lyrics = async () => ({
  lines: Array.from({ length: 40 }, (_, n) => {
    const text = words[n % words.length], t = (6 + n * 4.5) * 1000;
    if (n % 2) return { t, text };
    let at = t;
    const ws = text.split(' ').map((w, i, a) => ({ text: i < a.length - 1 ? w + ' ' : w }));
    ws.forEach(w => { w.t = at; at += 4000 * w.text.length / (text.length + 1); });
    return { t, text, words: ws };
  }),
});

export function run(apply, viewers) {
  viewers(3);
  const variant = /[?&]demo=(\w+)/.exec(location.search)?.[1];
  if (variant === 'idle') { apply({ playing: false, track: null }); return () => {}; }
  const track = { id: 'demo', title: 'Blue Hour Drift', artists: ['Low Tide', 'Marlowe'], album: 'Salt and Silver', duration_ms: 203_000, url: 'https://open.spotify.com/', art: cover() };
  let t;
  const play = () => { apply({ playing: variant !== 'paused', position_ms: 47_000, track }); t = setTimeout(play, 203_000 - 47_000); };
  play();
  if (variant === 'skip') t = setTimeout(() => apply({ playing: true, position_ms: 1_000, track: { ...track, id: 'demo2', title: 'Second Song', artists: ['Other Artist'] } }), 6_000); // a track change
  return () => clearTimeout(t);
}
