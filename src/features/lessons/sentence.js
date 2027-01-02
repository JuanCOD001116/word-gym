// The card of a sentence that he saved, and more details about a word that he already has.
import { STATE_LABELS, stateOf } from '../../core/word-state.js';
import { keepLesson } from './keep-lesson.js';
import { fixedView, skeletonView, toneView, whenView } from './lesson-view.js';
import { explainItem } from './lesson-writer.js';
import { $, onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { loadLessonSounds, loadSounds } from '../../services/dictionary.js';
import { badAnswer } from '../../services/examiner.js';
import { explainGeminiError } from '../../services/gemini.js';
import { sendOutbox } from '../../services/outbox.js';
import { findWord } from '../../store/answers.js';
import { starOf } from '../../store/favourites.js';
import { state } from '../../store/state.js';
import { openWordCard } from '../../ui/navigation.js';
import { hearSentence, sentenceWithIpa } from '../../ui/pronunciation.js';
import { connectStars, starButton } from '../../ui/star.js';

const pieceButton = (word) =>
  html`<button data-w="${escapeHtml(word.item)}">
    <i class="${STATE_LABELS[stateOf(word)][0]}"></i><b>${escapeHtml(word.item)}</b
    ><small>${escapeHtml(word.meaning)}</small>
  </button>`;

function piecesView(items = []) {
  const words = items.map(findWord).filter(Boolean);
  return items.length
    ? html`<h2>Its pieces</h2>
        <div class="list">${words.map(pieceButton).join('')}</div>`
    : '';
}

const sentenceView = ({ text, idea, tone, when, skeleton, fixed, pieces }) =>
  html`${starButton(starOf.sentence({ text }), text)}
    <p class="kind" style="margin:0">sentence</p>
    <p class="word long" style="margin-top:6px">${escapeHtml(text)}</p>
    <div id="srd">${sentenceWithIpa(text)}</div>
    ${hearSentence(text)}
    <p class="ask">${escapeHtml(idea)}</p>
    ${tone ? toneView(tone) : ''}${whenView(when)}${skeletonView(skeleton)}${fixedView(fixed)}${piecesView(pieces)}
    <button class="go" id="wx" style="margin-top:14px">Close</button>`;

export function openSentence(sentence) {
  const dialog = $('#wd');
  const isStillThis = () => dialog.open && dialog.dataset.s === sentence.text;
  dialog.dataset.s = sentence.text;
  loadSounds([sentence.text]).then(() => {
    if (isStillThis()) $('#srd').innerHTML = sentenceWithIpa(sentence.text);
  });
  dialog.innerHTML = sentenceView(sentence);
  connectStars(dialog);
  onClick('#wx', () => dialog.close(), dialog);
  onClick('[data-w]', ({ w: item }) => openWordCard(findWord(item)), dialog);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}

/** Typical mistakes and similar words of one of his words. The button says how it goes. */
export async function deepenWord(word, button) {
  if (!state.geminiKey && !state.isDemo) {
    button.textContent = 'You need your Gemini key for this. It is free: Settings.';
    return;
  }
  button.disabled = true;
  button.textContent = 'Asking Gemini…';
  try {
    const lesson = await explainItem(word.item, word);
    const [piece] = lesson.pieces;
    if (!piece) throw badAnswer();
    piece.r = { ...piece.r, item: word.item };
    lesson.kind = 'word';
    await loadLessonSounds(lesson).catch(() => {});
    keepLesson(lesson, [piece], { isFromList: false });
    if (!state.isDemo) sendOutbox().catch(() => {}); // it stays on this device and goes with the next round
    if ($('#wd').open) openWordCard(word);
  } catch (error) {
    button.disabled = false;
    button.textContent = `${explainGeminiError(error)} Try again`;
  }
}
