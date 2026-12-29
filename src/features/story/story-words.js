// The paragraphs of a chapter, with a line under his own words.
import { findItem } from '../../core/find-item.js';
import { isGrammar } from '../../core/word-state.js';
import { html } from '../../lib/html.js';
import { escapeHtml, plain } from '../../lib/text.js';
import { state } from '../../store/state.js';

const MOST_MARKS = 3; // in one paragraph: more would be a wall of colour

/** Where his words are in a text, also with another ending: [{ item, start, end }]. */
export function hisWordsIn(text) {
  const found = [];
  for (const word of [...state.words, ...state.waitingWords]) {
    if (isGrammar(word) || !plain(word) || word.item.length < 5) continue;
    const place = findItem(word, text);
    if (!place) continue;
    const { start, end } = place;
    if (!found.some((other) => start < other.end && end > other.start)) found.push({ item: word.item, start, end });
  }
  return found
    .sort((a, b) => b.item.length - a.item.length)
    .slice(0, MOST_MARKS)
    .sort((a, b) => a.start - b.start);
}

/** *Like this* is what somebody says on a tape or writes on paper. */
const withItalics = (safeText) => safeText.replace(/\*([^*]+)\*/g, '<em>$1</em>');

export function paragraphView(text, i) {
  let at = 0;
  let out = '';
  for (const { item, start, end } of hisWordsIn(text)) {
    out += escapeHtml(text.slice(at, start));
    out += html`<button class="his" data-w0="${escapeHtml(item)}">${escapeHtml(text.slice(start, end))}</button>`;
    at = end;
  }
  return html`<p data-p="${i}">${withItalics(out + escapeHtml(text.slice(at)))}</p>`;
}
