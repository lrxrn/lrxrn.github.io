// Shared DOM controller for both /np looks. Hooks let a look add its own effects:
// colors(cols|null), track(t), idle(), time(curSec, remSec), frame(pos, dur), view(v)
import { q, fmt, activeIndex, parseLrc, palette, lyricsFor, demoTrack, live } from './np-core.js';

export function mount(h = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (q.has('theme')) document.documentElement.dataset.theme = q.get('theme');
  const $ = id => document.getElementById(id);
  const el = { root: $('np'), artbox: $('artbox'), art: $('art'), title: $('title'), artist: $('artist'), source: $('source'), fill: $('fill'), bar: $('bar'),
    cur: $('cur'), rem: $('rem'), panel: $('panel'), lyrics: $('lyrics'), live: $('livetxt'), toggle: $('toggle') };

  let track = null, lines = [], active = -2, token = 0, demoLoop = false, curS = -1;

  // nothing playing: the whole screen becomes one random emoji (picked once per idle spell) and "Nothing playing"
  const EMOJI = ['\u{1F988}', '\u{1F41F}', '\u{1F30A}', '\u{1F634}', '\u{1FAE7}', '\u{1F41A}', '\u{1F9A6}', '\u{1F319}', '\u2615', '\u{1F35C}', '\u{1FA90}', '\u{1F6F8}', '\u{1F388}', '\u{1F9F8}', '\u{1F335}', '\u{1F349}', '\u{1F986}', '\u{1F419}', '\u{1F989}', '\u{1F98B}', '\u{1F344}', '\u{1F9CA}', '\u{1F36A}', '\u{1F995}', '\u{1F9A5}', '\u{1F33B}', '\u{1F680}', '\u{1F3A3}', '\u{1F9E9}', '\u{1F40C}'];
  const nothing = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'nothing', innerHTML: '<span class="emoji" aria-hidden="true"></span><p></p>' }));
  let playing = false;
  document.body.classList.add('wait'); // hidden until the first update says what to show
  const say = (kind, t) => {
    document.body.classList.remove('wait');
    if (kind !== 'play' && (playing || !nothing.firstChild.textContent)) nothing.firstChild.textContent = EMOJI[Math.floor(Math.random() * EMOJI.length)];
    playing = kind === 'play';
    nothing.lastChild.textContent = kind === 'reconnecting' ? 'Reconnecting\u2026' : 'Nothing playing';
    document.body.classList.toggle('idle', kind !== 'play');
    el.live.textContent = kind === 'play' ? 'lrxrn is listening to' : kind === 'reconnecting' ? 'Reconnecting…' : 'lrxrn isn’t listening right now';
  };

  // lyrics: every line is moved by one shared offset (--sy), so lines can be staggered by distance from the active one
  function render(ls, note) {
    lines = ls; active = -2;
    el.lyrics.replaceChildren(...(note ? [Object.assign(document.createElement('p'), { className: 'note', textContent: note })]
      : ls.map(l => Object.assign(document.createElement('p'), { textContent: l.text || '♪' }))));
    place(-1, true);
  }
  function place(i, snap) {
    const ps = el.lyrics.children;
    if (!ps.length) return;
    el.lyrics.classList.toggle('snap', !!snap || reduced);
    const first = ps[Math.max(i, 0)];
    el.lyrics.style.setProperty('--sy', `${el.panel.clientHeight * 0.28 - first.offsetTop}px`);
    for (let n = 0; n < ps.length; n++) {
      const p = ps[n], d = Math.abs(n - i);
      p.className = d === 0 && i >= 0 ? 'on' : d === 1 && i >= 0 ? 'near' : '';
      p.style.transitionDelay = snap ? '0ms' : `${Math.min(d, 4) * 15}ms`;
    }
    if (snap) requestAnimationFrame(() => el.lyrics.classList.remove('snap'));
    h.lines?.();
  }

  const showTime = (c, r) => h.time ? h.time(c, r) : (el.cur.textContent = fmt(c), el.rem.textContent = '-' + fmt(r));

  function swap() { // re-trigger the entrance animations
    el.root.classList.remove('swap'); void el.root.offsetWidth; el.root.classList.add('swap');
  }

  async function setTrack(t) {
    if (track && track.title === t.title && track.artist === t.artist && track.start === t.start) return;
    track = t; say('play');
    el.title.textContent = t.title; el.artist.textContent = t.artist; el.source.textContent = t.source ? `on ${t.source.replace(/^spotify$/i, 'Spotify')}` : '';
    document.title = `${t.title} · ${t.artist} | lrxrn`;
    el.bar.setAttribute('aria-valuemax', Math.round((t.end - t.start) / 1000));
    el.art.hidden = !t.art; if (t.art) { el.art.src = t.art; el.art.onerror = () => { el.art.hidden = true; }; }
    curS = -1; swap();
    h.track?.(t);
    const my = ++token;
    palette(t.art ?? '').then(c => { if (my === token) h.colors?.(c); });
    if (t.lrc) return render(parseLrc(t.lrc));
    render([], 'Looking for lyrics…');
    const r = await lyricsFor(t);
    if (my === token) render(r.lines, r.note);
  }
  function setIdle(kind = 'idle') {
    track = null; token++; say(kind);
    el.title.textContent = kind === 'reconnecting' ? 'Reconnecting…' : 'Nothing playing'; el.artist.textContent = kind === 'idle' ? 'Check back soon' : ''; el.source.textContent = '';
    el.art.hidden = true; el.fill.style.transform = 'scaleX(0)'; curS = -1; showTime(0, 0); h.frame?.(0, 1);
    document.title = 'Now playing | lrxrn';
    render([], ''); h.colors?.(null); h.idle?.();
  }

  function tick() {
    if (track) {
      const dur = track.end - track.start;
      let pos = Date.now() - track.start;
      if (pos > dur && demoLoop) { track.start = Date.now(); pos = 0; }
      pos = Math.min(Math.max(pos, 0), dur);
      el.fill.style.transform = `scaleX(${pos / dur})`;
      h.frame?.(pos, dur);
      const s = Math.floor(pos / 1000);
      if (s !== curS) {
        curS = s; el.bar.setAttribute('aria-valuenow', s);
        showTime(s, Math.round(dur / 1000) - s);
      }
      const i = activeIndex(lines, pos);
      if (i !== active && lines.length) { const jump = active < 0 || Math.abs(i - active) > 3; active = i; place(i, jump); }
    }
    requestAnimationFrame(tick);
  }

  // mobile: player <-> lyrics. The art glides between its two sizes (FLIP: transform only).
  function setView(v, anim = true) {
    if (el.root.dataset.view === v) return;
    const a = el.artbox.getBoundingClientRect();
    el.root.dataset.view = v; el.toggle.setAttribute('aria-pressed', v === 'lyrics');
    const b = el.artbox.getBoundingClientRect();
    if (anim && !reduced && a.width && b.width) {
      const s = el.artbox.style;
      s.transition = 'none'; s.transformOrigin = '0 0';
      s.transform = `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width})`;
      void el.artbox.offsetWidth;
      s.transition = 'transform 280ms var(--ease-out)'; s.transform = '';
      el.root.classList.remove('vs'); void el.root.offsetWidth; el.root.classList.add('vs');
    }
    place(active, true); h.view?.(v);
  }
  el.toggle.onclick = () => setView(el.root.dataset.view === 'lyrics' ? 'player' : 'lyrics');
  addEventListener('resize', () => place(Math.max(active, -1), true));
  if (q.get('view') === 'lyrics') setView('lyrics', false);

  if (q.has('idle')) setIdle();
  else if (q.has('demo')) { demoLoop = true; setTrack(demoTrack()); }
  else live(setTrack, setIdle);
  requestAnimationFrame(tick);
  return { el, setView };
}
