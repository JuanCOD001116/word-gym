// In any text of the app he can touch a word, or select some, to know what they mean there and to save them.
import { pickFrom } from '../../core/expressions.js';
import { explainedThere } from './known-there.js';
import { openPicked } from './picked-card.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { findWord } from '../../store/answers.js';
import { openWordCard } from '../../ui/navigation.js';

const PARAGRAPH = 'p, li, h2';
const NOT_WORDS = 'button, a, input, select, textarea, label, summary';
const SHOWN = 60; // letters of the selection in the bar

/** The letters before a place of the page, inside its paragraph. */
function lettersBefore(paragraph, node, offset) {
  const range = document.createRange();
  range.setStart(paragraph, 0);
  range.setEnd(node, offset);
  return range.toString().length;
}

/** What is under his finger: a place in the text of its paragraph. */
function pickTouched({ clientX: x, clientY: y, target }) {
  const paragraph = target.closest(PARAGRAPH);
  const place = document.caretPositionFromPoint?.(x, y);
  const range = place ? null : document.caretRangeFromPoint?.(x, y);
  const node = place?.offsetNode || range?.startContainer;
  if (node?.nodeType !== Node.TEXT_NODE || !paragraph?.contains(node)) return null;
  return pickFrom(paragraph.textContent, lettersBefore(paragraph, node, place?.offset ?? range.startOffset));
}

/** What he has selected with his finger or with the mouse, if it is in one paragraph of this text. */
function pickSelected(container) {
  const selection = getSelection();
  if (selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  const { startContainer: from, startOffset, endContainer: to, endOffset } = range;
  const paragraph = (from.nodeType === Node.TEXT_NODE ? from.parentElement : from).closest(PARAGRAPH);
  if (!paragraph || !container.contains(paragraph)) return null;
  const start = lettersBefore(paragraph, from, startOffset);
  const end = paragraph.contains(to) ? lettersBefore(paragraph, to, endOffset) : paragraph.textContent.length;
  return end > start ? pickFrom(paragraph.textContent, start, end) : null;
}

/** The bar for a selection. It is below, because the menu of the phone is next to the words. */
function selectionBar(container, open, isExam) {
  const bar = document.createElement('div');
  bar.className = 'pickbar';
  bar.hidden = true;
  container.append(bar);
  let picked = null;
  const draw = () => {
    if (!container.isConnected) return document.removeEventListener('selectionchange', draw);
    picked = pickSelected(container);
    bar.hidden = !picked;
    if (!picked) return;
    const text = picked.text.length > SHOWN ? `${picked.text.slice(0, SHOWN)}…` : picked.text;
    bar.innerHTML = html`<span>${escapeHtml(text)}</span
      ><button type="button" class="go">${isExam() ? 'Save it' : 'What is it?'}</button>`;
  };
  document.addEventListener('selectionchange', draw);
  bar.onpointerdown = (event) => event.preventDefault(); // the words stay selected until the click
  bar.onclick = ({ target }) => {
    if (!target.closest('button') || !picked) return;
    const words = picked;
    getSelection().removeAllRanges();
    open(words);
  };
}

/**
 * expressions: the ones that are already explained for this text, if there are any.
 * isExam: while it is true he can only save, and nothing says what the words mean.
 * Returns what he saves for later: [{ text, found }].
 */
export function offerWords(container, { expressions = [], isExam = () => false } = {}) {
  const saved = [];
  const open = (picked) => openPicked(picked, { expressions, isExam: isExam(), onKept: (kept) => saved.push(kept) });
  container.classList.add('touch');
  container.addEventListener('click', (event) => {
    if (!getSelection().isCollapsed) return; // he is selecting
    const his = event.target.closest('[data-w0]');
    const isControl = event.target.closest(NOT_WORDS) && !his;
    const picked = isControl ? null : pickTouched(event);
    // a word of his can be a part of something longer. With the keyboard there is no place, only the word
    if (his && !(picked && explainedThere(picked, expressions))) openWordCard(findWord(his.dataset.w0));
    else if (picked) open(picked);
  });
  selectionBar(container, open, isExam);
  return saved;
}

/** At the end of an exam: what he saved, now with its meaning. */
export async function showSaved(box, saved) {
  if (!saved.length || !box) return;
  const row = ({ text }, found) =>
    found
      ? html`<li>
          <button type="button" class="his" data-w0="${escapeHtml(found.item)}">${escapeHtml(found.item)}</button>:
          ${escapeHtml(found.meaning)}
        </li>`
      : html`<li><b>${escapeHtml(text)}</b> <span class="soft">is on your list, to learn it later</span></li>`;
  const draw = (found) => {
    box.innerHTML = html`<h2>What you saved here</h2>
      <ul class="kept">
        ${saved.map((kept, i) => row(kept, found[i])).join('')}
      </ul>`;
  };
  draw([]);
  draw(await Promise.all(saved.map((kept) => kept.found)));
  box.onclick = ({ target }) => {
    const word = target.closest('[data-w0]');
    if (word) openWordCard(findWord(word.dataset.w0));
  };
}
