// Run: node src/lib/resume-pdf.test.js
import assert from 'node:assert/strict';
import { toPdf } from './resume-pdf.js';

const r = (text, font = 'R', href) => [{ text, font, href }];
const read = blocks => Buffer.from(toPdf(blocks, 'T (1)')).toString('latin1');

const pdf = read([
  { tag: 'h1', runs: r('Name', 'B') },
  { tag: 'h2', runs: r('Work', 'B') },
  { tag: 'h4', runs: r('Role', 'B'), side: r('2024 - Present') },
  { tag: 'li', runs: r('Did (a) \\ thing – café 漢') },
  { tag: 'h3', runs: [...r('App', 'B', 'https://x.dev/'), ...r(', ', 'B'), ...r('Dev', 'I')] },
]);
const shown = [...pdf.matchAll(/\((.*)\) Tj/g)].map(m => m[1]);
assert.deepEqual(shown, ['Name', 'Work', 'Role', '2024 - Present', 'Did \\(a\\) \\\\ thing \x96 caf\xe9 ?', 'App', ', ', 'Dev']); // reading order, escaped
assert.match(pdf, /\/URI \(https:\/\/x\.dev\/\)/);
assert.match(pdf, /1 1 1 rg 0 0 595\.28 841\.89 re f/); // white page

// every xref offset points at its object, and the stream lengths are right
const start = +pdf.match(/startxref\n(\d+)/)[1];
assert.equal(pdf.slice(start, start + 4), 'xref');
[...pdf.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].forEach((m, i) => assert.ok(pdf.slice(+m[1]).startsWith(`${i + 1} 0 obj`)));
for (const m of pdf.matchAll(/\/Length (\d+) >>\nstream\n/g)) assert.ok(pdf.slice(m.index + m[0].length + +m[1]).startsWith('\nendstream'));

// long text wraps and moves to new pages; a heading is not left alone at the bottom
const long = read(Array.from({ length: 60 }, (_, i) => [{ tag: 'h3', runs: r(`H${i}`, 'B') }, { tag: 'li', runs: r('word '.repeat(60)) }]).flat());
const pages = long.split('stream\n').filter(s => s.startsWith('1 1 1 rg'));
assert.ok(pages.length > 1);
for (const p of pages) assert.match([...p.matchAll(/\((.*)\) Tj/g)].at(-1)[1], /^word/);
console.log('resume pdf ok');
