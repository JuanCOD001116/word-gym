// The words of the text: his own ones are marked, and any other can be heard and saved with one touch.
import { gapOf } from '../../core/exercises.js';
import { isGrammar } from '../../core/word-state.js';
import { today } from '../../lib/dates.js';
import { $ } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml, lower } from '../../lib/text.js';
import { queueRound, saveAndReport } from '../../services/outbox.js';
import { findWord } from '../../store/answers.js';
import { state } from '../../store/state.js';
import { openWordCard } from '../../ui/navigation.js';
import { soundLine } from '../../ui/pronunciation.js';

const MOST_MARKS = 3; // in one paragraph: more would be a wall of colour

/** Where his words are in a text, also with another ending: [{ item, start, end }]. */
export function hisWordsIn(text) {
  const found = [];
  for (const word of [...state.words, ...state.waitingWords]) {
    if (isGrammar(word) || word.item.length < 5) continue;
    const gap = gapOf({ item: word.item, type: word.type, example: text });
    if (!gap) continue;
    const start = gap.before.length;
    const end = start + gap.answer.length;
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

/** The word under his finger. */
function wordAt({ clientX: x, clientY: y }) {
  const place = document.caretPositionFromPoint?.(x, y);
  const range = place ? null : document.caretRangeFromPoint?.(x, y);
  const node = place?.offsetNode || range?.startContainer;
  const offset = place?.offset ?? range?.startOffset;
  if (node?.nodeType !== Node.TEXT_NODE) return '';
  const before = node.data.slice(0, offset).match(/[\w'’-]*$/)[0];
  const after = node.data.slice(offset).match(/^[\w'’-]*/)[0];
  return (before + after).replace(/^['’-]+|['’-]+$/g, '');
}

function openAnyWord(text) {
  const known = findWord(text) || findWord(`to ${text}`);
  if (known) return openWordCard(known);
  const dialog = $('#wd');
  const isSaved = state.savedWords.some((saved) => lower(saved) === lower(text));
  dialog.innerHTML = html`<p class="word">${escapeHtml(text)}</p>
    ${soundLine(text)}
    <p class="soft small" id="ws1" role="status">
      ${isSaved ? 'It is on your list.' : 'Save it, and the app explains it to you later with exercises.'}
    </p>
    <div class="row">
      <button id="wx">Close</button><button id="wsv" class="go" ${isSaved ? 'disabled' : ''}>Save it</button>
    </div>`;
  $('#wx').onclick = () => dialog.close();
  $('#wsv').onclick = async () => {
    $('#wsv').disabled = true;
    queueRound({ date: today(), round: 'word saved', answers: [], wanted: [text] });
    state.savedWords.push(text);
    await saveAndReport($('#ws1'));
  };
  if (!dialog.open) dialog.showModal();
}

export function connectWords(article) {
  article.onclick = (event) => {
    const his = event.target.closest('[data-w0]');
    if (his) return openWordCard(findWord(his.dataset.w0));
    const text = getSelection().isCollapsed ? wordAt(event) : '';
    if (/^[A-Za-z][\w'’-]+$/.test(text)) openAnyWord(text);
  };
}
