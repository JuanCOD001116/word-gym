// The words of a sentence as buttons: he presses the first one and the last one, and keeps what is between them.
import { $ } from '../lib/dom.js';
import { html } from '../lib/html.js';
import { escapeHtml } from '../lib/text.js';

const chipsView = (words, [from, to]) =>
  words
    .map((word, i) => {
      const isIn = i >= from && i <= to;
      return html`<button type="button" data-i="${i}" aria-pressed="${isIn}">${escapeHtml(word)}</button>`;
    })
    .join(' ');

/** Draws them in box. onChange receives the range [from, to] now and each time that it changes. */
export function wordChips(box, words, range, onChange) {
  const draw = () => {
    box.innerHTML = chipsView(words, range);
    onChange(range);
  };
  box.onclick = ({ target }) => {
    const i = Number(target.dataset?.i ?? -1);
    if (i < 0) return;
    const [from, to] = range;
    range = to > from || i === from ? [i, i] : [Math.min(from, i), Math.max(from, i)];
    draw();
    $(`[data-i="${i}"]`, box).focus();
  };
  draw();
}
