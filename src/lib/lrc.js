// Synced lyrics for /np: lrclib lookup (from the visitor's browser, see the privacy page) and LRC parsing.
const LRCLIB = 'https://lrclib.net/api';

export function parseLrc(text) {
  const out = [];
  for (const row of text.split('\n')) {
    const line = row.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)) out.push({ t: (+m[1] * 60 + +m[2]) * 1000, text: line });
  }
  return out.sort((a, b) => a.t - b.t);
}

// index of the last line with t <= posMs, -1 before the first line
export function activeIndex(lines, posMs) {
  let lo = 0, hi = lines.length - 1, r = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (lines[mid].t <= posMs) { r = mid; lo = mid + 1; } else hi = mid - 1; }
  return r;
}

const json = async url => { const r = await fetch(url); return r.ok ? r.json() : null; }; // 404 is a normal "not found"

async function find(t) {
  const artist = t.artists[0] ?? '', want = Math.round(t.duration_ms / 1000);
  let exact = null;
  if (t.album) exact = await json(`${LRCLIB}/get?${new URLSearchParams({ track_name: t.title, artist_name: artist, album_name: t.album, duration: want })}`).catch(() => null);
  if (exact?.syncedLyrics) return { lines: parseLrc(exact.syncedLyrics) };
  const list = await json(`${LRCLIB}/search?${new URLSearchParams({ track_name: t.title, artist_name: artist })}`) ?? [];
  const near = list.filter(x => Math.abs(x.duration - want) <= 3).sort((a, b) => Math.abs(a.duration - want) - Math.abs(b.duration - want));
  const best = near.find(x => x.syncedLyrics);
  if (best) return { lines: parseLrc(best.syncedLyrics) };
  return { lines: [], note: exact?.instrumental || near.some(x => x.instrumental) ? 'Instrumental' : 'No synced lyrics' };
}

// one lookup per track (by id, or title and artist on the Discord fallback); a network failure is not cached
const cache = new Map();
export function lyrics(t) {
  const key = t.id ?? `${t.title}|${t.artists[0] ?? ''}`;
  if (!cache.has(key)) cache.set(key, find(t).catch(() => { cache.delete(key); return { lines: [], note: 'No synced lyrics' }; }));
  return cache.get(key);
}
