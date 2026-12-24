// Writes the /resume page as a PDF in the visitor's browser. Real text in reading order, one column and the
// standard Times fonts, so applicant tracking systems can read it. White is painted, so dark viewers show it white too.
// shortcut: Western European characters only (anything else prints as ?); embed a font if the resume needs more

// Adobe's Times advance widths for characters 32 to 126, in 1/1000 of the font size
const widths = Object.fromEntries(Object.entries({
  R: '250 333 408 500 500 833 778 180 333 333 500 564 250 333 250 278 500 500 500 500 500 500 500 500 500 500 278 278 564 564 564 444 921 722 667 667 722 611 556 722 722 333 389 722 611 889 722 722 556 722 667 556 611 722 722 944 722 722 611 333 278 333 469 500 333 444 500 444 500 444 333 500 500 278 278 500 278 778 500 500 500 500 333 389 278 500 500 722 500 500 444 480 200 480 541',
  B: '250 333 555 500 500 1000 833 278 333 333 500 570 250 333 250 278 500 500 500 500 500 500 500 500 500 500 333 333 570 570 570 500 930 722 667 722 722 667 611 778 778 389 500 778 667 944 722 778 611 778 722 556 667 722 722 1000 722 722 667 333 278 333 581 500 333 500 556 444 556 444 333 500 556 278 333 556 278 833 556 500 556 556 444 389 333 556 500 722 500 500 444 394 220 394 520',
  I: '250 333 420 500 500 833 778 214 333 333 500 675 250 333 250 278 500 500 500 500 500 500 500 500 500 500 333 333 675 675 675 500 920 611 611 667 722 611 611 722 722 333 444 667 556 833 667 722 611 722 611 500 556 722 611 833 611 556 556 389 278 389 422 500 333 500 500 444 500 444 278 500 500 278 278 444 278 722 500 500 500 500 389 389 278 500 444 667 444 444 389 400 275 400 541',
}).map(([font, row]) => [font, row.split(' ').map(Number)]));
const special = { '€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153 }; // WinAnsi codes above Latin-1's order
const specialWidth = { '€': 500, '…': 1000, '‘': 333, '’': 333, '“': 444, '”': 444, '•': 350, '–': 500, '—': 1000, '™': 980 };

const W = 595.28, H = 841.89, X = 37, TOP = 28, BOTTOM = 26; // A4 in points
const SIZE = 9.1, LEAD = 1.24;
const styles = {
  h1: { size: 20, center: true },
  h2: { size: 11.5, before: 7, after: 4, rule: true },
  h3: { size: 9.5, before: 4 },
  h4: { size: 9.5, before: 4, indent: 14, timeline: true },
  li: { indent: 13, bullet: true },
};
const isHeading = b => /^h[2-4]$/.test(b.tag);
const n = x => +x.toFixed(2);

const charWidth = (c, font) => widths[font][c.charCodeAt(0) - 32] ?? specialWidth[c] ?? widths[font][c.normalize('NFD').charCodeAt(0) - 32] ?? 500;
const textWidth = (s, font, size) => [...s].reduce((sum, c) => sum + charWidth(c, font), 0) * size / 1000;
const encode = s => [...s].map(c => {
  const code = special[c] ?? c.codePointAt(0);
  return code > 255 || (code > 126 && code < 160 && !special[c]) ? '?' : String.fromCharCode(code);
}).join('').replace(/[\\()]/g, '\\$&');

// runs ({ text, font, href }) to lines of runs that fit; a word can span two runs ("ScanBridge" and its comma)
function wrap(runs, size, max) {
  const words = [[]];
  for (const run of runs) run.text.split(/\s+/).forEach((text, i) => {
    if (i) words.push([]);
    if (text) words.at(-1).push({ ...run, text });
  });
  const lines = [];
  let width = Infinity;
  for (const word of words.filter(w => w.length)) {
    const w = word.reduce((sum, r) => sum + textWidth(r.text, r.font, size), 0);
    const last = lines.at(-1)?.at(-1);
    const space = last ? textWidth(' ', last.font, size) : 0;
    if (width + space + w > max) { lines.push([]); width = 0; } else { last.text += ' '; width += space; }
    for (const r of word) {
      const prev = lines.at(-1).at(-1);
      if (prev && prev.font === r.font && prev.href === r.href) prev.text += r.text; else lines.at(-1).push({ ...r });
    }
    width += w;
  }
  return lines;
}
const lineWidth = (line, size) => line.reduce((sum, r) => sum + textWidth(r.text, r.font, size), 0);

// blocks: { tag, runs, side?: runs } or { tag: 'contact', items: [{ runs, icon?: polylines on a 24 unit grid }] }
export function toPdf(blocks, title) {
  const pages = [];
  let page, y; // y runs down from the top
  const newPage = () => { pages.push(page = { ops: [`1 1 1 rg 0 0 ${W} ${H} re f 0 g 0 G`], links: [] }); y = TOP; };
  const op = s => page.ops.push(s);
  const rule = (x1, y1, x2, y2, w = .6) => op(`${w} w ${n(x1)} ${n(H - y1)} m ${n(x2)} ${n(H - y2)} l S`);
  const dot = (cx, cy, d) => op(`q 1 J ${d} w ${n(cx)} ${n(H - cy)} m ${n(cx)} ${n(H - cy)} l S Q`); // a zero length line with round ends

  function draw(line, x, base, size) {
    for (const r of line) {
      const w = textWidth(r.text, r.font, size);
      op(`BT /${r.font} ${size} Tf ${n(x)} ${n(H - base)} Td (${encode(r.text)}) Tj ET`);
      if (r.href) {
        const end = x + textWidth(r.text.trimEnd(), r.font, size);
        rule(x, base + 1.6, end, base + 1.6, .4);
        page.links.push({ href: r.href, rect: [x, H - base - 3, end, H - base + size].map(n) });
      }
      x += w;
    }
  }

  const laid = blocks.map((b, i) => {
    const s = { size: SIZE, before: 0, after: 0, indent: 0, ...styles[b.tag] };
    if (b.tag === 'h3' && blocks[i - 1]?.tag === 'h2') s.before = 0; // the section title already leaves a gap
    const side = b.side ? wrap(b.side, SIZE, W)[0] : null;
    const lines = b.items ? [[]] : wrap(b.runs, s.size, W - 2 * X - s.indent - (side ? lineWidth(side, SIZE) + 12 : 0));
    return { ...b, s, side, lines, height: s.before + lines.length * s.size * LEAD + s.after };
  });
  // the first lines are the name, the role and the contact row; bullets under an h4 sit on its timeline
  const firstH2 = laid.findIndex(b => b.tag === 'h2');
  let inRole = false;
  laid.forEach((b, i) => {
    if (i < firstH2) b.s.center = true;
    if (b.tag !== 'li') inRole = b.tag === 'h4';
    b.role = inRole;
    if (inRole && b.tag === 'li') { // narrower, so wrap again
      b.s.indent = 24;
      b.lines = wrap(b.runs, b.s.size, W - 2 * X - 24);
      b.height = b.lines.length * b.s.size * LEAD;
    }
  });

  newPage();
  laid.forEach((b, i) => {
    const { s } = b;
    let need = b.height; // a heading stays with what follows it
    for (let j = i; isHeading(laid[j]) && laid[j + 1]; j++) need += laid[j + 1].height;
    if (y + need > H - BOTTOM) newPage();
    const top = y;
    y += s.before;
    const lead = s.size * LEAD;
    if (b.role) rule(X + 3, laid[i - 1]?.role ? top : top + s.before + lead / 2, X + 3, top + b.height, .5);
    if (s.timeline) dot(X + 3, y + lead / 2, 6);
    if (s.bullet) dot(X + s.indent - 7, y + lead / 2, 2.4);
    if (b.items) contact(b.items, y + s.size);
    b.lines.forEach((line, k) => {
      draw(line, s.center ? (W - lineWidth(line, s.size)) / 2 : X + s.indent, y + s.size, s.size);
      if (k === 0 && b.side) draw(b.side, W - X - lineWidth(b.side, SIZE), y + s.size, SIZE);
      y += lead;
    });
    if (s.rule) rule(X, y, W - X, y);
    y += s.after;
  });

  function contact(items, base) {
    const icon = 8.5, gap = 12, sized = items.map(i => ({ ...i, line: wrap(i.runs, SIZE, W)[0] }));
    const w = i => (i.icon ? icon + 3 : 0) + lineWidth(i.line, SIZE);
    let x = (W - sized.reduce((sum, i) => sum + w(i) + gap, -gap)) / 2;
    for (const i of sized) {
      const at = ([px, py]) => `${n(x + px * icon / 24)} ${n(H - (base - 7.2 + py * icon / 24))}`;
      for (const [first, ...rest] of i.icon ?? []) op(`q 1 J 1 j .7 w ${at(first)} m ${rest.map(p => `${at(p)} l`).join(' ')} S Q`);
      draw(i.line, x + (i.icon ? icon + 3 : 0), base, SIZE);
      x += w(i) + gap;
    }
  }

  const objects = [];
  const add = body => objects.push(body); // returns the new object's number
  const catalog = add(''), tree = add('');
  const info = add(`<< /Title (${encode(title)}) >>`);
  const fonts = ['Roman', 'Bold', 'Italic'].map(f => `/${f[0]} ${add(`<< /Type /Font /Subtype /Type1 /BaseFont /Times-${f} /Encoding /WinAnsiEncoding >>`)} 0 R`).join(' ');
  const kids = pages.map(({ ops, links }) => {
    const stream = ops.join('\n');
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const annots = links.map(l => `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${l.rect.join(' ')}] /A << /S /URI /URI (${encode(l.href)}) >> >>`).join(' ');
    return add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << ${fonts} >> >> /Contents ${content} 0 R /Annots [${annots}] >>`);
  });
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${tree} 0 R /Lang (en) /ViewerPreferences << /DisplayDocTitle true >> >>`;
  objects[tree - 1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(k => `${k} 0 R`).join(' ')}] >>`;

  let out = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => { const at = out.length; out += `${i + 1} 0 obj\n${body}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Uint8Array.from(out, c => c.charCodeAt(0)); // encode() keeps every character to one byte
}

// the rendered page to blocks
export function readPage(root) {
  const runs = el => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), out = [];
    while (walker.nextNode()) {
      const at = walker.currentNode.parentElement;
      const side = at.closest('.side');
      if (side && side !== el) continue; // read on its own
      out.push({ text: walker.currentNode.data, font: at.closest('em') ? 'I' : !side && at.closest('strong, h1, h2, h3, h4') ? 'B' : 'R', href: at.closest('a')?.href });
    }
    return out;
  };
  return [...root.querySelectorAll('h1, h2, h3, h4, p, li')].map(el => {
    const tag = el.localName, links = [...el.querySelectorAll('.link')], side = el.querySelector('.side');
    if (links.length) return { tag: 'contact', items: links.map(l => ({ runs: runs(l), icon: outline(l.querySelector('svg')) })) };
    return { tag, runs: runs(el), side: side && runs(side) };
  });
}

// an svg's shapes as polylines, sampled by the browser
function outline(svg) {
  const step = .5, lines = [];
  for (const shape of svg?.children ?? []) {
    const length = shape.getTotalLength();
    let last;
    for (let d = 0; d < length + step; d += step) {
      const { x, y } = shape.getPointAtLength(Math.min(d, length));
      if (!last || Math.hypot(x - last[0], y - last[1]) > step * 1.5) lines.push([]); // a jump is the next part of the path
      lines.at(-1).push(last = [x, y]);
    }
  }
  return lines;
}
