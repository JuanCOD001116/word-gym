// The card of what he has picked in a text: the whole expression with its meaning there, or, in an exam, only a way to save it.
import { knownThere } from './known-there.js';
import { pickWords } from '../../core/expressions.js';
import { LONGEST_SAVED } from '../../core/shared-text.js';
import { $ } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { noteError } from '../../services/error-log.js';
import { explainGeminiError } from '../../services/gemini.js';
import { saveAndReport } from '../../services/outbox.js';
import { canFind, findExpression, keepForLater, learn } from '../../services/picked-words.js';
import { placeOfSaved } from '../../services/saved-list.js';
import { findWord } from '../../store/answers.js';
import { state } from '../../store/state.js';
import { openWordCard } from '../../ui/navigation.js';
import { hearSentence, soundLine } from '../../ui/pronunciation.js';
import { wordChips } from '../../ui/word-chips.js';

const KIND_NAMES = { phrasal: 'phrasal verb' };

/** The sentence with the pieces of the expression in bold: "you will not **switch** it **on**". */
function sentenceWithPieces(sentence, pieces) {
  let at = 0;
  let out = '';
  for (const { start, end } of pieces) {
    out += html`${escapeHtml(sentence.slice(at, start))}<b>${escapeHtml(sentence.slice(start, end))}</b>`;
    at = end;
  }
  return out + escapeHtml(sentence.slice(at));
}

const chipsView = html`<details id="wm">
  <summary>Choose other words</summary>
  <p class="soft small">Press the first word and the last one. If some do not belong, they are taken out.</p>
  <div class="taken" id="tk" role="group" aria-label="The words of the sentence"></div>
  <button id="wf" type="button">Look at these</button>
</details>`;

const foundView = ({ item, type, meaning, pieces }, { sentence }, known) =>
  html`<p class="kind" style="margin:0">${escapeHtml(KIND_NAMES[type] || type)}</p>
    <p class="word" style="margin-top:6px">${escapeHtml(item)}</p>
    ${soundLine(item, item.replace(/^to /, ''))}
    <p class="ask"><span class="soft">Here:</span> ${escapeHtml(meaning)}</p>
    <div class="fb" id="where">
      <p>${sentenceWithPieces(sentence, pieces)}</p>
      ${hearSentence(sentence)}
    </div>
    <p class="soft small" id="ws1" role="status">
      ${known ? 'It is already in your vocabulary.' : 'Save it, and it goes to your vocabulary with this sentence.'}
    </p>
    <div class="row">
      <button id="wx">Close</button><button id="wsv" class="go">${known ? 'Open its card' : 'Save it'}</button>
    </div>
    ${chipsView}`;

/** note: what the app is doing, or why it cannot explain it now. */
const wordsView = ({ text, sentence, start, end }, note, isExam) =>
  html`<p class="word">${escapeHtml(text)}</p>
    ${isExam ? '' : soundLine(text)}
    <div class="fb" id="where"><p>${sentenceWithPieces(sentence, [{ start, end }])}</p></div>
    <p class="soft small" id="ws1" role="status">${escapeHtml(note)}</p>
    <div class="row"><button id="wx">Close</button><button id="wsv" class="go">Save it</button></div>
    ${chipsView}`;

const EXAM_NOTE = 'As in the exam, no help now. Save it, and you see what it means when you finish.';
const LOOKING_NOTE = 'Reading the whole sentence…';

const whyNot = (error) =>
  state.isDemo
    ? 'This is the demo. With your own key, the AI reads the sentence and finds the whole expression.'
    : state.geminiKey
      ? `${error ? explainGeminiError(error) : ''} Save it, and the app explains it to you later.`
      : 'With your Gemini key you see here what it means. Save it, and learn it later.';

class PickedCard {
  constructor(picked, { expressions, isExam, onKept }) {
    Object.assign(this, { picked, expressions, isExam, onKept });
    this.dialog = $('#wd');
  }

  /** The dialog, with something new inside. */
  show(content) {
    delete this.dialog.dataset.s;
    this.dialog.innerHTML = content;
    this.view = $('#where', this.dialog);
    $('#wx').onclick = () => this.dialog.close();
    this.connectChips();
    if (!this.dialog.open) this.dialog.showModal();
  }

  /** He has not closed the dialog or opened another thing in it. */
  get isHere() {
    return this.dialog.open && this.view?.isConnected;
  }

  connectChips() {
    const { sentence, words, from, to } = this.picked;
    let other = this.picked;
    wordChips($('#tk'), words, [from, to], ([first, last]) => {
      other = pickWords(sentence, first, last);
      $('#wf').disabled = !other.text || other.text.length > LONGEST_SAVED;
      $('#wf').textContent = this.isExam ? 'Use these' : 'Look at these';
    });
    $('#wf').onclick = () => {
      this.picked = other;
      this.open();
    };
  }

  open() {
    if (this.isExam) return this.showWords(EXAM_NOTE);
    const known = knownThere(this.picked, this.expressions);
    if (known?.word) return openWordCard(known.word);
    if (known) return this.showFound(known);
    if (!canFind()) return this.showWords(whyNot());
    return this.look();
  }

  async look() {
    const { picked } = this;
    this.showWords(LOOKING_NOTE);
    try {
      const found = await findExpression(picked);
      if (this.isHere && !this.isKept) this.showFound(found);
    } catch (error) {
      noteError(error);
      if (this.isHere && !this.isKept) $('#ws1').textContent = whyNot(error);
    }
  }

  showFound(found) {
    const known = findWord(found.item);
    this.show(foundView(found, this.picked, known));
    $('#wsv').onclick = async () => {
      if (known) return openWordCard(known);
      $('#wsv').disabled = true;
      learn(found, this.picked.sentence);
      await saveAndReport($('#ws1'));
    };
  }

  showWords(note) {
    this.isKept = false;
    const place = placeOfSaved(this.picked.text);
    const places = { list: 'It is on your list.', vocabulary: 'You have it already in your vocabulary.' };
    this.show(wordsView(this.picked, places[place] || note, this.isExam));
    $('#wsv').disabled = !!place;
    $('#wsv').onclick = async () => {
      $('#wsv').disabled = true;
      this.isKept = true;
      this.onKept(keepForLater(this.picked));
      if (this.isExam) {
        $('#ws1').textContent = 'Saved. Go on: you see it again at the end.';
      } // it leaves with the exam
      else await saveAndReport($('#ws1'));
    };
  }
}

export const openPicked = (picked, options) => new PickedCard(picked, options).open();
