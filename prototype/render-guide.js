'use strict';
// The guide uses headings, paragraphs, lists, emphasis and inline code only.
// Escape all input first; raw HTML and Markdown links are never interpreted.
const escapeHtml = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
function inline(text) {
  return text.split(/(`[^`]+`)/g).map(part => part.startsWith('`') && part.endsWith('`')
    ? `<code>${escapeHtml(part.slice(1, -1))}</code>`
    : escapeHtml(part).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')).join('');
}
function renderGuide(markdown) {
  const output = []; let list = null, paragraph = [];
  const flushParagraph = () => {if (paragraph.length) {output.push(`<p>${inline(paragraph.join(' '))}</p>`); paragraph = [];}};
  const closeList = () => {if (list) {output.push(`</${list}>`); list = null;}};
  for (const line of markdown.split(/\r?\n/)) {
    if (!line.trim()) {flushParagraph(); closeList(); continue;}
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {flushParagraph(); closeList(); const level = heading[1].length; output.push(`<h${level}>${inline(heading[2])}</h${level}>`); continue;}
    const item = /^(?:([-*])\s+|\d+\.\s+)(.+)$/.exec(line);
    if (item) {
      flushParagraph(); const kind = item[1] ? 'ul' : 'ol';
      if (list !== kind) {closeList(); output.push(`<${kind}>`); list = kind;}
      output.push(`<li>${inline(item[2])}</li>`); continue;
    }
    closeList(); paragraph.push(line);
  }
  flushParagraph(); closeList(); return output.join('\n');
}
module.exports = {renderGuide};
