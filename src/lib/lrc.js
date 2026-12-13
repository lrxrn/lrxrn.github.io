// Synced lyrics for /np: lrclib lookup (from the visitor's browser, see the privacy page), LRC and Lyricsfile parsing.
const LRCLIB = 'https://lrclib.net/api';
// Optional: register this site at https://lrclib.net/developers and paste its public App ID here for a higher rate limit.
// It is not a secret (it is sent from the browser). Never put a Lrclib-Api-Key here, that one is server-side only.
const APP_ID = 'WkyCiMbtme6Cb0pvZwlZtg2E_5PMcg_50oY1T7DewRM';
const HEADERS = { 'Lrclib-Client': 'lrxrn.dev (https://lrxrn.dev)', ...(APP_ID ? { 'Lrclib-App-Id': APP_ID } : {}) };

export function parseLrc(text) {
  const out = [];
  for (const row of text.split('\n')) {
    const line = row.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)) out.push({ t: (+m[1] * 60 + +m[2]) * 1000, text: line });
  }
  return out.sort((a, b) => a.t - b.t);
}

const scalar = v => {
  v = v.trim();
  if (v.startsWith("'")) return v.slice(1, v.lastIndexOf("'")).replace(/''/g, "'");
  if (v.startsWith('"')) { try { return JSON.parse(v); } catch { return v.slice(1, -1); } }
  return v;
};

// Lyricsfile YAML (https://lrclib.net/docs): lines[] with start_ms, end_ms and, for word-synced tracks, words[] with start_ms.
// Only the shape lrclib writes is read, so no YAML library. Returns [{t, end?, text, words?: [{t, text}]}], or null if it does not look right.
export function parseLyricsfile(yaml) {
  const out = []; let line = null, word = null, m;
  for (const row of yaml.split('\n')) {
    if ((m = /^- text:\s?(.*)$/.exec(row))) { line = { t: 0, text: scalar(m[1]), words: [] }; out.push(line); word = null; }
    else if (!line) continue;
    else if ((m = /^  - text:\s?(.*)$/.exec(row))) { word = { t: 0, text: scalar(m[1]) }; line.words.push(word); }
    else if ((m = /^    start_ms:\s*(\d+)/.exec(row))) { if (word) word.t = +m[1]; }
    else if ((m = /^  start_ms:\s*(\d+)/.exec(row))) line.t = +m[1];
    else if ((m = /^  end_ms:\s*(\d+)/.exec(row))) line.end = +m[1];
  }
  for (const l of out) {
    const ok = l.words.length && l.words.every((w, i) => i === 0 || w.t >= l.words[i - 1].t) && l.words.map(w => w.text).join('').trim() === l.text.trim();
    if (!ok) delete l.words; // a line that does not add up falls back to plain line timing
  }
  return out.length && out.every(l => Number.isFinite(l.t)) ? out.sort((a, b) => a.t - b.t) : null;
}

const INTRO_MS = 500, GAP_MS = 3000, EARLY_MS = 250, LINE_MS = 4500, MIN_MS = 250;

// Gives every line and word an end time and turns long silences into interludes: [{t, end, text, words?: [{t, end, text}]}, {t, end, interlude: true, text: ''}].
// Empty lines only mark where the previous line stops. A line with no end_ms ends at the next line, at most LINE_MS later.
export function withInterludes(src) {
  const out = [];
  src.forEach((l, i) => {
    if (!l.text.trim()) return;
    const next = src[i + 1]?.t;
    let end = l.end ?? Math.min(next ?? Infinity, l.t + LINE_MS);
    if (next > l.t) end = Math.min(end, next);
    end = Math.max(end, l.t + MIN_MS);
    const line = { t: l.t, end, text: l.text };
    if (l.words) line.words = l.words.map((w, j) => ({ t: w.t, end: Math.max(l.words[j + 1]?.t ?? end, w.t + 1), text: w.text }));
    out.push(line);
  });
  if (out.length && out[0].t > INTRO_MS) out.unshift({ t: 0, end: out[0].t - EARLY_MS, interlude: true, text: '' });
  for (let i = out.length - 1; i > 0; i--) {
    if (!out[i - 1].interlude && out[i].t - out[i - 1].end >= GAP_MS) out.splice(i, 0, { t: out[i - 1].end, end: out[i].t - EARLY_MS, interlude: true, text: '' });
  }
  return out;
}

// a long word is split into letters that sweep one after another (same thresholds as Liquid Lyrics)
export const sweepsLetters = w => { const n = w.text.trim().length, d = w.end - w.t; return n >= 3 && d >= 750 && d / n >= 90; };

// index of the last line with t <= posMs, -1 before the first line
export function activeIndex(lines, posMs) {
  let lo = 0, hi = lines.length - 1, r = -1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (lines[mid].t <= posMs) { r = mid; lo = mid + 1; } else hi = mid - 1; }
  return r;
}

const json = async url => { const r = await fetch(url, { headers: HEADERS }); return r.ok ? r.json() : null; }; // 404 is a normal "not found"

// word-synced records carry word timings in their Lyricsfile, the rest only have LRC lines
const linesOf = r => { const l = (r.hasWordSync && r.lyricsfile && parseLyricsfile(r.lyricsfile)) || (r.syncedLyrics ? parseLrc(r.syncedLyrics) : null); return l && withInterludes(l); };

async function find(t) {
  const artist = t.artists[0] ?? '', want = Math.round(t.duration_ms / 1000);
  let exact = null;
  if (t.album) exact = await json(`${LRCLIB}/get?${new URLSearchParams({ track_name: t.title, artist_name: artist, album_name: t.album, duration: want })}`).catch(() => null);
  if (exact?.hasWordSync && linesOf(exact)?.length) return { lines: linesOf(exact) };
  const list = await json(`${LRCLIB}/search?${new URLSearchParams({ track_name: t.title, artist_name: artist })}`) ?? [];
  const near = list.filter(x => Math.abs(x.duration - want) <= 3).sort((a, b) => Math.abs(a.duration - want) - Math.abs(b.duration - want));
  // best: a word-synced record, then the exact match, then the closest line-synced one
  const all = [exact, ...near].filter(Boolean);
  const best = all.find(x => x.hasWordSync && linesOf(x)?.length) ?? all.find(x => x.syncedLyrics);
  if (best) return { lines: linesOf(best) };
  return { lines: [], note: exact?.instrumental || near.some(x => x.instrumental) ? 'Instrumental' : 'No synced lyrics' };
}

// one lookup per track (by id, or title and artist on the Discord fallback), kept in memory only: 7 days for lyrics, 30 minutes for a miss so a record added later is found; a network failure is not cached
const HIT_MS = 7 * 864e5, MISS_MS = 30 * 6e4;
const cache = new Map();
export function lyrics(t) {
  const key = t.id ?? `${t.title}|${t.artists[0] ?? ''}`;
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.p;
  const entry = { until: Infinity };
  entry.p = find(t).then(r => { entry.until = Date.now() + (r.lines.length ? HIT_MS : MISS_MS); return r; }).catch(() => { cache.delete(key); return { lines: [], note: 'No synced lyrics' }; });
  cache.set(key, entry);
  return entry.p;
}
