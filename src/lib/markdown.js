// His notes are Markdown: only what they use, and nothing gets in as code.
import { html } from './html.js';
import { escapeHtml } from './text.js';

export const inlineMarkdown = (text) =>
  escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<i>$2</i>')
    .split(/\n+/)
    .map((line) => (/^\s*[-•*] /.test(line) ? html`<li>${line.replace(/^\s*[-•*] /, '')}</li>` : html`<p>${line}</p>`))
    .join('')
    .replace(/(<li>.*?<\/li>)+/g, '<ul>$&</ul>');

/** Markdown of his vault to HTML: headings, tables, lists, callouts and links between notes. Everything is escaped first. */
export function markdownToHtml(md) {
  const span1 = (text) =>
    escapeHtml(text)
      .replace(/!\[\[.*?\]\]/g, '')
      .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
      .replace(/\[\[([^\]]+)\]\]/g, (_, path) => path.split('/').pop())
      .replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, '$1')
      .replace(/`([^`]+)`/g, '<b>$1</b>')
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/~~(.+?)~~/g, '<s>$1</s>')
      .replace(/(^|[\s(])[*_]([^*_]+)[*_](?=[\s.,;:)?!]|$)/g, '$1<i>$2</i>')
      .replace(/==(.+?)==/g, '<mark>$1</mark>');
  const out = [];
  let list = null;
  let table = null;
  const close = () => {
    if (list) {
      out.push(`</${list}>`);
      list = null;
    }
    if (table) {
      out.push('</table></div>');
      table = null;
    }
  };
  for (const raw of md.replace(/^---\n[\s\S]*?\n---\n/, '').split('\n')) {
    const line = raw
      .replace(/^>\s?/, '')
      .replace(/^\[!\w+\][+-]?\s*/, '')
      .trimEnd();
    let match;
    if (/^\s*\|/.test(line)) {
      const cells = line
        .trim()
        .replace(/^\||\|$/g, '')
        .split(/(?<!\\)\|/)
        .map((cell) => cell.trim().replace(/\\\|/g, '|'));
      if (cells.every((cell) => /^:?-+:?$/.test(cell))) continue;
      if (!table) {
        close();
        out.push('<div class="tb"><table>');
        table = 'th';
      }
      out.push(
        html`<tr>
          ${cells.map((cell) => `<${table}>${span1(cell)}</${table}>`).join('')}
        </tr>`,
      );
      table = 'td';
      continue;
    }
    if ((match = line.match(/^(#{1,6}) (.*)/))) {
      close();
      out.push(html`<h${match[1].length < 3 ? 3 : 4}>${span1(match[2])}</h${match[1].length < 3 ? 3 : 4}>`);
      continue;
    }
    if ((match = line.match(/^\s*(?:[-*]|(\d+)\.) (?:\[.\] )?(.*)/))) {
      const tag = match[1] ? 'ol' : 'ul';
      if (list !== tag) {
        close();
        out.push(`<${tag}>`);
        list = tag;
      }
      out.push(html`<li>${span1(match[2])}</li>`);
      continue;
    }
    if (!line.trim() || /^---+$/.test(line)) {
      close();
      continue;
    }
    if (list && /^\s+/.test(raw)) {
      out[out.length - 1] = out.at(-1).replace(/<\/li>$/, html`<br>${span1(line.trim())}</li>`);
      continue;
    }
    close();
    out.push(html`<p>${span1(line)}</p>`);
  }
  close();
  return out.join('');
}

/** One heading of a note, with everything under it. The whole note if there is no name or it is not there. */
export function noteSection(markdown, name) {
  const lines = markdown.split('\n');
  const depthOf = (line) => line.match(/^#+(?= )/)?.[0].length || 0;
  const title = (line) => line.replace(/^#+ /, '').toLowerCase();
  const start = name ? lines.findIndex((line) => depthOf(line) && title(line).startsWith(name.toLowerCase())) : -1;
  if (start < 0) return markdown;
  const depth = depthOf(lines[start]);
  const end = lines.findIndex((line, i) => i > start && depthOf(line) && depthOf(line) <= depth);
  return lines.slice(start, end < 0 ? undefined : end).join('\n');
}
