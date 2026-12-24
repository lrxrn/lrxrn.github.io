// Renders src/data/resume.md for the /resume page; the PDF is a print of that page.
// shortcut: only the Markdown the resume uses (# to ####, "- ", **bold**, *italic*, [links](url)), one line per block; swap in a library if it needs more
// Lucide v0.468.0 (ISC), written as :name: in the Markdown. Hidden from readers, so ATS and screen readers only get the text.
const icons = {
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  'map-pin': '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/>',
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
};
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;

const inline = s => s
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
  .replace(/\[([^\]]+)\]\(((?:https?:|mailto:|tel:)[^)\s]+)\)/g, '<a href="$2">$1</a>')
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\*(.+?)\*/g, '<em>$1</em>')
  .replace(/:([a-z-]+): /g, (all, name) => icons[name] ? icon(name) : all);

// "left | right" puts the right part (dates, place) at the end of the line
const sides = s => {
  if (s.startsWith(':')) return s.split(' · ').map(part => `<span class="link">${inline(part)}</span>`).join(' '); // the contact row
  const [left, right] = s.split(' | ');
  return right ? `<span>${inline(left)}</span> <span class="side">${inline(right)}</span>` : inline(left);
};

export function render(md) {
  let html = '', list = false, number = 0; // number counts the titles under "## Projects", 0 elsewhere
  for (const line of md.split(/\r?\n/).map(l => l.trim()).filter(Boolean)) {
    const item = line.startsWith('- ');
    if (item !== list) html += item ? '<ul>\n' : '</ul>\n';
    list = item;
    const [, hashes, text] = line.match(/^(#{1,4}) (.+)/) ?? [];
    if (hashes === '##') number = text === 'Projects' ? 1 : 0;
    const count = number && hashes === '###' ? `${number++}. ` : '';
    const tag = item ? 'li' : hashes ? `h${hashes.length}` : 'p';
    html += `<${tag}>${item ? inline(line.slice(2)) : sides(count + (text ?? line))}</${tag}>\n`;
  }
  return list ? html + '</ul>\n' : html;
}
