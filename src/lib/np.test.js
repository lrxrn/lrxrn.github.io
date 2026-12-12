// Run: node src/lib/np.test.js
import assert from 'node:assert/strict';
import { parseLrc, activeIndex, parseLyricsfile } from './lrc.js';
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

const play = { playing: true, positionMs: 88_150, duration: 143_876 };
assert.equal(spotifyPosition(play, 2_000), 90_150);
assert.equal(spotifyPosition(play, 999_999), 143_876); // never past the end
assert.equal(spotifyPosition({ ...play, playing: false }, 30_000), 88_150); // paused: frozen
assert.equal(spotifyEnded(play, 10_000), false);
assert.equal(spotifyEnded({ ...play, positionMs: 143_876 }, 4_000), false);
assert.equal(spotifyEnded({ ...play, positionMs: 143_876 }, 6_000), true); // stale snapshot at the end
assert.equal(spotifyEnded({ ...play, playing: false, positionMs: 143_876 }, 60_000), false);
console.log('np ok');
