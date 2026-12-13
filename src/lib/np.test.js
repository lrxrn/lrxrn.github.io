// Run: node src/lib/np.test.js
import assert from 'node:assert/strict';
import { parseLrc, activeIndex, parseLyricsfile, withInterludes, sweepsLetters } from './lrc.js';
import { spotifyPosition, spotifyEnded } from './np.js';

const lines = parseLrc('[00:05.50]one\n[00:12.00][01:00.25]two\n[00:08.00]\nnoise');
assert.deepEqual(lines.map(l => l.t), [5500, 8000, 12000, 60250]);
assert.equal(lines[1].text, '');
assert.equal(lines[3].text, 'two');
assert.equal(activeIndex(lines, 0), -1);
assert.equal(activeIndex(lines, 5500), 0);
assert.equal(activeIndex(lines, 11999), 1);
assert.equal(activeIndex(lines, 999999), 3);
assert.equal(activeIndex([], 1000), -1);

const lf = parseLyricsfile(`version: '1.0'
metadata:
  title: T
lines:
- text: I been tryna call
  start_ms: 29470
  end_ms: 32330
  words:
  - text: 'I '
    start_ms: 29470
  - text: 'been '
    start_ms: 29843
  - text: 'tryna '
    start_ms: 30020
  - text: call
    start_ms: 30414
- text: ''
  start_ms: 32330
- text: 'don''t stop'
  start_ms: 33000
  words:
  - text: 'don''t '
    start_ms: 33000
  - text: stop
    start_ms: 33500
- text: broken
  start_ms: 40000
  words:
  - text: nope
    start_ms: 40000
`);
assert.deepEqual(lf.map(l => l.t), [29470, 32330, 33000, 40000]);
assert.deepEqual(lf[0].words.map(w => w.t), [29470, 29843, 30020, 30414]);
assert.equal(lf[0].words.map(w => w.text).join(''), 'I been tryna call');
assert.equal(lf[1].words, undefined);
assert.equal(lf[2].text, "don't stop");
assert.equal(lf[2].words[0].text, "don't ");
assert.equal(lf[3].words, undefined); // words that do not add up to the text are dropped
assert.equal(parseLyricsfile('nothing here'), null);

// end times, interludes and letter sweeps
assert.equal(parseLyricsfile("lines:\n- text: a\n  start_ms: 1000\n  end_ms: 2500\n")[0].end, 2500);
const il = withInterludes([
  { t: 4000, text: 'a', end: 6000, words: [{ t: 4000, text: 'x ' }, { t: 5000, text: 'y' }] },
  { t: 6500, text: 'b' },            // 500ms gap: no interlude, no end_ms: ends at the next line
  { t: 7000, text: '' },             // an empty line only marks the end of the one before
  { t: 20000, text: 'c' },
  { t: 20400, text: 'd' },
  { t: 50000, text: 'e' },
]);
assert.deepEqual(il.map(l => l.interlude ? '~' : l.text), ['~', 'a', 'b', '~', 'c', 'd', '~', 'e']);
assert.deepEqual([il[0].t, il[0].end], [0, 3750]);                 // intro ends 250ms before the first line
assert.deepEqual(il[1].words.map(w => [w.t, w.end]), [[4000, 5000], [5000, 6000]]); // a word ends where the next starts, the last at the line end
assert.deepEqual([il[2].t, il[2].end], [6500, 7000]);              // b ends at the empty marker
assert.deepEqual([il[3].t, il[3].end], [7000, 19750]);             // 13s gap becomes an interlude
assert.equal(il[4].end, 20400);                                    // c ends where d starts, so no interlude between them
assert.deepEqual([il[6].t, il[6].end], [24900, 49750]);            // d has no end_ms: capped at 4500ms, then the long gap
assert.equal(il.at(-1).end, 54500);                                // the last line has no next line: 4500ms
assert.equal(il.every((l, i) => i === 0 || l.t >= il[i - 1].t), true);
assert.equal(withInterludes([{ t: 300, text: 'early' }])[0].interlude, undefined); // under 500ms: no intro
assert.deepEqual(withInterludes([]), []);
assert.equal(activeIndex(il, 5000), 1);
assert.equal(activeIndex(il, 10000), 3);                           // inside the interlude
assert.equal(activeIndex(il, 100), 0);

assert.equal(sweepsLetters({ text: 'love ', t: 0, end: 900 }), true);
assert.equal(sweepsLetters({ text: 'love ', t: 0, end: 700 }), false);  // too short
assert.equal(sweepsLetters({ text: 'oh', t: 0, end: 2000 }), false);    // too few letters
assert.equal(sweepsLetters({ text: 'abcdefghijkl', t: 0, end: 1000 }), false); // under 90ms per letter

const play = { playing: true, positionMs: 88_150, duration: 143_876 };
assert.equal(spotifyPosition(play, 2_000), 90_150);
assert.equal(spotifyPosition(play, 999_999), 143_876); // never past the end
assert.equal(spotifyPosition({ ...play, playing: false }, 30_000), 88_150); // paused: frozen
assert.equal(spotifyEnded(play, 10_000), false);
assert.equal(spotifyEnded({ ...play, positionMs: 143_876 }, 4_000), false);
assert.equal(spotifyEnded({ ...play, positionMs: 143_876 }, 6_000), true); // stale snapshot at the end
assert.equal(spotifyEnded({ ...play, playing: false, positionMs: 143_876 }, 60_000), false);
console.log('np ok');
