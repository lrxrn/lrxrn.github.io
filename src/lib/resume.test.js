// Run: node src/lib/resume.test.js
import assert from 'node:assert/strict';
import { render } from './resume.js';

assert.equal(render('# A\n\ntext'), '<h1>A</h1>\n<p>text</p>\n');
assert.equal(render('- a\n- b\nc'), '<ul>\n<li>a</li>\n<li>b</li>\n</ul>\n<p>c</p>\n');
assert.equal(render('- a'), '<ul>\n<li>a</li>\n</ul>\n');
assert.equal(render('### [X](https://x.dev/a_b) | 2024'), '<h3><span><a href="https://x.dev/a_b">X</a></span> <span class="side">2024</span></h3>\n');
assert.equal(render('**B:** *i* R&D <b>'), '<p><strong>B:</strong> <em>i</em> R&amp;D &lt;b></p>\n');
assert.ok(!render('[x](javascript:alert(1))').includes('<a'));
assert.equal(render('### A\n## Projects\n### B\n### C\n## D\n### E').replace(/<.+?>/g, ''), 'A\nProjects\n1. B\n2. C\nD\nE\n');
const row = render(':mail: [a](mailto:a@b.c) · :nope: x');
assert.match(row, /^<p><span class="link"><svg aria-hidden="true".*<\/svg><a href="mailto:a@b.c">a<\/a><\/span> <span class="link">:nope: x<\/span><\/p>\n$/);
console.log('resume ok');
