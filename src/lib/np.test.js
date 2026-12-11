// Run: node src/lib/np.test.js
import assert from 'node:assert/strict';
import { parseLrc, activeIndex } from './lrc.js';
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

const play = { playing: true, positionMs: 88_150, duration: 143_876 };
assert.equal(spotifyPosition(play, 2_000), 90_150);
assert.equal(spotifyPosition(play, 999_999), 143_876); // never past the end
assert.equal(spotifyPosition({ ...play, playing: false }, 30_000), 88_150); // paused: frozen
assert.equal(spotifyEnded(play, 10_000), false);
assert.equal(spotifyEnded({ ...play, positionMs: 143_876 }, 4_000), false);
assert.equal(spotifyEnded({ ...play, positionMs: 143_876 }, 6_000), true); // stale snapshot at the end
assert.equal(spotifyEnded({ ...play, playing: false, positionMs: 143_876 }, 60_000), false);
console.log('np ok');
