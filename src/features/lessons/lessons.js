// Learn what he saved: one lesson for each word or sentence of his list, and a round with all of them at the end.
import { spokenForm, TUTOR_SAYS } from '../../core/word-state.js';
import { keepLesson } from './keep-lesson.js';
import { lessonView } from './lesson-view.js';
import { explainItem } from './lesson-writer.js';
import { today } from '../../lib/dates.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { shuffle } from '../../lib/random.js';
import { escapeHtml } from '../../lib/text.js';
import { noteError } from '../../services/error-log.js';
import { loadLessonSounds } from '../../services/dictionary.js';
import { explainGeminiError } from '../../services/gemini.js';
import { recordRound, saveAndReport, sendOutbox } from '../../services/outbox.js';
import { playEffect } from '../../services/sound-effects.js';
import { canSpeak, speak } from '../../services/speech.js';
import { serializeSteps } from '../../store/activity.js';
import { state } from '../../store/state.js';
import { askForKey } from '../../ui/ask-for-key.js';
import { drawProgressDots, setStatus } from '../../ui/header.js';
import { kilo } from '../../ui/kilo.js';
import { beginRound, goHome } from '../../ui/navigation.js';
import { copyForTutor, openPage, thinkingScreen } from '../../ui/page.js';

const MAX_PRACTICE = 8;

const twoWaysView = () =>
  html`<div class="end">
      ${kilo('think')}
      <h2>Two ways to learn them</h2>
    </div>
    <section class="rev">
      <h3>Here, in a few seconds</h3>
      <p>
        Gemini explains each one with its sound, examples, similar words and typical mistakes. You need your free key on
        this device.
      </p>
      <button class="go" id="k1">Add my key</button>
    </section>
    <section class="rev">
      <h3>With your tutor</h3>
      <p>In Antigravity, in a new chat of your project.</p>
      <button id="k2" style="width:100%">Copy "${TUTOR_SAYS}"</button>
    </section>`;

const notExplainedView = (error, text) =>
  html`<div class="end">
      ${kilo('oops')}
      <h2>Not this time</h2>
      <p>${explainGeminiError(error)} "${escapeHtml(text)}" stays on your list.</p>
    </div>
    <button class="go" id="r1">Try again</button>
    <div class="row" style="margin-top:10px">
      <button id="r2">Skip it</button><button id="r3">Ask my tutor</button>
    </div>`;

const choicesView = (hasPieces) =>
  html`<div class="dock solo teach">
    <div>
      <button class="go" id="t1" style="margin:0">${hasPieces ? 'Save it and go on' : 'Take it off my list'}</button>
      <div class="three">
        <button id="t2" ${hasPieces ? '' : 'hidden'}>I know it</button><button id="t3">Later</button
        ><button id="t4">Delete</button>
      </div>
    </div>
  </div>`;

const wordsView = (words) =>
  html`<button class="go" id="e1">Practise ${words.length === 1 ? 'it' : `these ${words.length}`} now</button>
    <ul class="done" style="margin-top:14px">
      ${words
        .map(
          (word) =>
            html`<li><span>${escapeHtml(word.item)}</span><span class="soft">${escapeHtml(word.type)}</span></li>`,
        )
        .join('')}
    </ul>`;

function endView(explained, words) {
  const advice = words.length
    ? 'Now make them yours: a short round while they are fresh.'
    : state.savedWords.length
      ? 'You can come back when you want.'
      : 'Your list is clean.';
  return html`<div class="end">
      ${kilo(explained ? 'cheer' : 'happy')}
      <h2>${explained ? `${explained} explained` : 'They stay on your list'}</h2>
      <p>${advice}</p>
      <p id="sv" role="status"></p>
    </div>
    ${words.length ? wordsView(words) : ''}
    <button id="e2" style="width:100%;text-align:center;margin-top:12px">Back to my words</button>
    <p class="soft small">
      They are in your words now. Search them there at any time to see all of this again, and they come back in your
      daily rounds.
    </p>`;
}

/** Each word twice: first an easy question, and then an exercise. */
function practise(words) {
  const chosen = shuffle(words).slice(0, MAX_PRACTICE);
  const steps = [
    ...chosen.map((word) => ({ r: word, first: true })),
    ...chosen.map((word) => ({ r: word, kinds: ['gap', 'order', 'recall', 'turn', 'pick', 'listen'] })),
  ];
  beginRound({
    mode: 'learned',
    title: 'What I saved',
    steps,
    plan: serializeSteps(steps),
    i: 0,
    answers: [],
    sent: 0,
    total: steps.length,
  });
}

class Lessons {
  #ready = new Map(); // the lessons that are here or on their way: the next one is prepared while he reads
  #position = 0;
  #explained = 0;
  #learned = new Set();
  #lastSavedAt = Date.now();

  constructor(texts, tab) {
    this.texts = [...texts];
    this.tab = tab;
  }

  open() {
    this.page = openPage('Learn what you saved', () => this.leave());
    if (state.geminiKey || state.isDemo) return this.show();
    app.innerHTML = twoWaysView();
    $('#k1').onclick = askForKey;
    $('#k2').onclick = (event) => copyForTutor(event.currentTarget, TUTOR_SAYS);
  }

  get isOpen() {
    return state.activity === this.page;
  }

  leave() {
    goHome(null, '', this.tab);
    if (!state.isDemo) sendOutbox().catch(() => {}); // it stays on this device and goes with the next round
  }

  async #prepare(i) {
    await state.bankReady;
    const lesson = await explainItem(this.texts[i]);
    await loadLessonSounds(lesson).catch(() => {});
    return lesson;
  }

  lessonAt(i) {
    if (!this.#ready.has(i)) {
      const lesson = this.#prepare(i);
      lesson.catch(() => this.#ready.delete(i)); // the next time it is asked again
      this.#ready.set(i, lesson);
    }
    return this.#ready.get(i);
  }

  next() {
    this.#position++;
    this.show();
  }

  async show() {
    if (!this.isOpen) return;
    const i = this.#position;
    if (i >= this.texts.length) return this.finish();
    const text = this.texts[i];
    const isStillHere = () => this.isOpen && this.#position === i;
    drawProgressDots(this.texts.length, i);
    setStatus(`${i + 1} of ${this.texts.length}`);
    scrollTo(0, 0);
    app.innerHTML = thinkingScreen(
      'Preparing your lesson',
      html`<b>${escapeHtml(text)}</b>: its sound, examples, similar words and typical mistakes. A second reading checks
        it.`,
    );
    let lesson;
    let view;
    try {
      lesson = await this.lessonAt(i);
      view = lessonView(lesson);
    } catch (error) {
      noteError(error);
      if (isStillHere()) this.showError(error, text);
      return;
    }
    if (!isStillHere()) return;
    if (this.texts[i + 1]) this.lessonAt(i + 1).catch(() => {}); // if it fails, he sees it when he arrives there
    app.innerHTML = view + choicesView(lesson.pieces.length > 0);
    this.connectChoices(lesson, text);
    if (canSpeak && state.soundEffects) setTimeout(() => isStillHere() && this.say(lesson), 250);
  }

  showError(error, text) {
    app.innerHTML = notExplainedView(error, text);
    $('#r1').onclick = () => this.show();
    $('#r2').onclick = () => this.next();
    $('#r3').onclick = (event) => copyForTutor(event.currentTarget, TUTOR_SAYS);
  }

  say({ pieces, kind, clean }) {
    const isOneWord = pieces.length === 1 && kind !== 'sentence';
    speak(isOneWord ? spokenForm(pieces[0].r) : clean, 0.9, 'ipa');
  }

  /** From one minute to five for each lesson: if he goes for a coffee, it does not count. */
  #minutesSinceLast() {
    const minutes = Math.round((Date.now() - this.#lastSavedAt) / 60_000);
    this.#lastSavedAt = Date.now();
    return Math.max(1, Math.min(5, minutes));
  }

  connectChoices(lesson, text) {
    const chosen = () => lesson.pieces.filter((_, i) => $(`[data-keep="${i}"]`, app)?.checked ?? true);
    const keep = (isKnown) => {
      this.#explained++;
      return keepLesson(lesson, chosen(), { isKnown, minutes: this.#minutesSinceLast() });
    };
    $('#t1').onclick = () => {
      for (const word of keep(false)) this.#learned.add(word);
      playEffect('right');
      this.next();
    };
    $('#t2').onclick = () => {
      keep(true);
      playEffect('mid');
      this.next();
    };
    $('#t3').onclick = () => this.next();
    $('#t4').onclick = () => {
      recordRound({ date: today(), round: 'word deleted', answers: [], unwanted: [text] });
      this.next();
    };
  }

  finish() {
    const words = [...this.#learned];
    drawProgressDots(this.texts.length, this.texts.length);
    setStatus('');
    scrollTo(0, 0);
    app.innerHTML = endView(this.#explained, words);
    $('#e2').onclick = () => this.leave();
    if (words.length) {
      playEffect('end');
      $('#e1').onclick = () => practise(words);
    }
    if (this.#explained) saveAndReport($('#sv'));
  }
}

/** texts: words or sentences. tab: where he goes back to. */
export function openLessons(texts, tab = 'words') {
  if (!texts.length) return goHome('Your list is empty. Save a word or a sentence first.', 'fb mid', 'words');
  new Lessons(texts, tab).open();
}
