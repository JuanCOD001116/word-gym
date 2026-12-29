// Numbers and names: the ear for part 1 of the listening. It never ends, and it gets faster.
import { tally } from '../../core/ielts-questions.js';
import { normalizeHeard } from '../../core/listening-answers.js';
import { NUMBER_NAMES } from '../../core/number-drills.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { pickOne } from '../../lib/random.js';
import { capitalize, escapeHtml } from '../../lib/text.js';
import { recordActivity, saveAndReport } from '../../services/outbox.js';
import { playEffect } from '../../services/sound-effects.js';
import { canSpeak, randomVoice, speak } from '../../services/speech.js';
import { minutesSpent } from '../../store/activity.js';
import { adjustNumbersLevel, nextNumber } from '../../store/number-level.js';
import { state } from '../../store/state.js';
import { currentLevel } from '../../store/streak.js';
import { drawProgressDots, setStatus } from '../../ui/header.js';
import { kilo } from '../../ui/kilo.js';
import { goHome } from '../../ui/navigation.js';
import { celebration, confirmLeaving, openPage } from '../../ui/page.js';
import { hearSentence } from '../../ui/pronunciation.js';

const QUESTIONS = 10;
const SPEEDS = [0.85, 0.95, 1.03, 1.12];
const SLOW = 0.7;

const questionView = ({ q: question }) =>
  html`<p class="ask" style="margin-top:22px">${escapeHtml(question)}</p>
    <div class="play"><button id="h1">Play</button><button id="h2">Slowly</button></div>
    <form id="f">
      <label for="a">Write it</label
      ><input id="a" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" /><button
        class="go"
        style="margin-top:12px"
      >
        Check
      </button>
    </form>`;

const answerView = ({ question, given, isRight, needsCapital, right, asked }) =>
  html`<div class="fb ${isRight ? 'ok' : 'no'}">
      <b class="h">${escapeHtml(question.show || question.a[0])}</b>
      ${isRight ? '' : html`<p>You wrote: ${escapeHtml(given)}</p>`}
      <p>“${escapeHtml(question.say)}”</p>
      ${needsCapital ? '<p>Names have a capital letter. In the exam, write them in capitals and you are safe.</p>' : ''}
      ${question.note && !isRight ? html`<p>${escapeHtml(question.note)}</p>` : ''}
    </div>
    <div class="dock ${isRight ? 'ok' : 'no'}">
      <div>
        ${kilo(isRight ? 'cheer' : 'oops')}
        <div>
          <b>${isRight ? pickOne(['Exactly', 'You heard it', 'Clear']) : 'Listen again now'}</b
          ><span>${isRight ? `${right} of ${asked}` : 'Play it while you read it'}</span>
        </div>
        <button class="go" id="next">Continue</button>
      </div>
    </div>`;

const missedView = (missed) =>
  missed.length
    ? html`<h2>To hear again</h2>
        ${missed
          .map(
            (question) =>
              html`<div class="rev">
                <h3>${escapeHtml(question.show || question.a[0])}</h3>
                <p>${escapeHtml(question.say)}</p>
                ${hearSentence(question.say)}
              </div>`,
          )
          .join('')}`
    : '';

const resultView = ({ right, missed, levelBefore }) =>
  html`<div class="end">
      ${kilo(right >= QUESTIONS * 0.7 ? 'cheer' : 'happy')}
      <h2>${right} of ${QUESTIONS}</h2>
      <p>
        Speed ${Math.round(state.numbersLevel)} of 4.
        ${state.numbersLevel >= 3.5 ? 'You hear them like in the exam.' : 'It gets faster as you improve.'}
      </p>
      <p id="sv" role="status">Saving to your progress…</p>
      ${celebration(levelBefore)}
    </div>
    ${missedView(missed)}
    <button class="go" id="n1" style="margin-top:14px">Ten more</button>
    <button id="n2" style="width:100%;text-align:center;margin-top:10px">Back to listening</button>`;

const goBack = () => goHome(null, '', 'listening');

class NumbersDrill {
  #asked = 0;
  #right = 0;
  #row = 0;
  #missed = [];
  #byKind = {};
  #lastKind = '';

  constructor(only) {
    this.only = only;
  }

  open() {
    this.page = openPage(this.only ? capitalize(NUMBER_NAMES[this.only]) : 'Numbers and names', () => {
      if (!this.#asked || this.#asked >= QUESTIONS) return goBack();
      confirmLeaving('Leave the drill?', 'These answers are not saved.', 'Leave', goBack);
    });
    this.next();
  }

  get isOpen() {
    return state.activity === this.page;
  }

  next() {
    if (!this.isOpen) return;
    if (this.#asked >= QUESTIONS) return this.finish();
    const level = Math.round(state.numbersLevel);
    const question = nextNumber({ level, only: this.only, last: this.#lastKind });
    const { kind } = question;
    const voice = randomVoice(question.say) || undefined;
    this.#lastKind = kind;
    drawProgressDots(QUESTIONS, this.#asked);
    setStatus(`${this.#asked + 1} of ${QUESTIONS}. Speed ${level} of 4`);
    app.innerHTML = questionView(question);
    const hear = () => speak(question.say, SPEEDS[level - 1], voice);
    let wasSlow = false;
    $('#h1').onclick = hear;
    $('#h2').onclick = () => {
      wasSlow = true;
      speak(question.say, SLOW, voice);
    };
    setTimeout(() => this.isOpen && hear(), 350);
    $('#a').focus();
    $('#f').onsubmit = (event) => {
      event.preventDefault();
      const given = $('#a').value.trim();
      if (given) this.check({ question, kind, given, wasSlow });
      else hear();
    };
  }

  check({ question, kind, given, wasSlow }) {
    const isRight = question.a.some((answer) => normalizeHeard(answer) === normalizeHeard(given));
    const hasCapitals = given.split(' ').every((word) => /^[\dA-Z]/.test(word));
    this.#asked++;
    if (isRight) this.#right++;
    else this.#missed.push(question);
    this.#row = isRight ? this.#row + 1 : 0;
    tally(this.#byKind, NUMBER_NAMES[kind], isRight);
    adjustNumbersLevel(isRight, wasSlow);
    question.mark(isRight);
    playEffect(!isRight ? 'wrong' : this.#row > 2 ? 'combo' : 'right');
    drawProgressDots(QUESTIONS, this.#asked);
    $('#a').disabled = true;
    $('#f .go').hidden = true;
    app.insertAdjacentHTML(
      'beforeend',
      answerView({
        question,
        given,
        isRight,
        needsCapital: isRight && question.name && !hasCapitals,
        right: this.#right,
        asked: this.#asked,
      }),
    );
    $('#next').onclick = () => this.next();
    $('#next').focus({ preventScroll: true });
  }

  async finish() {
    const levelBefore = currentLevel();
    recordActivity({
      round: 'Numbers and names',
      minutes: minutesSpent(),
      answers: [],
      exam: {
        skill: 'listening',
        right: this.#right,
        total: QUESTIONS,
        note: `speed ${Math.round(state.numbersLevel)}`,
      },
      skills: { listening: { numbers: [this.#right, QUESTIONS], ...this.#byKind } },
    });
    setStatus('');
    app.innerHTML = resultView({ right: this.#right, missed: this.#missed, levelBefore });
    scrollTo(0, 0);
    playEffect('end');
    $('#n1').onclick = () => openNumbers(this.only);
    $('#n2').onclick = goBack;
    await saveAndReport($('#sv'));
  }
}

/** only: one kind of number of NUMBER_NAMES, for example the names to spell. */
export function openNumbers(only) {
  if (!canSpeak) return goHome('This browser has no voices. Try Chrome or Brave.', 'fb mid');
  new NumbersDrill(only).open();
}
