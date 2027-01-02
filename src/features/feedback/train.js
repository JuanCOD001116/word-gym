// "Say it better": his own sentences come back on other days, with new sentences about the same habits.
import { questionOfCard, questionOfHabit } from './drills.js';
import { openFeedback } from './feedback.js';
import { tally } from '../../core/ielts-questions.js';
import { MISTAKE_KINDS } from '../../core/sentence-check.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { recordActivity, saveAndReport } from '../../services/outbox.js';
import { playEffect } from '../../services/sound-effects.js';
import { canSpeak } from '../../services/speech.js';
import { minutesSpent } from '../../store/activity.js';
import { noteSeen } from '../../store/seen.js';
import { cardsToWarmUp, dueCards, habitDrills } from '../../store/feedback.js';
import { state } from '../../store/state.js';
import { currentLevel } from '../../store/streak.js';
import { setStatus } from '../../ui/header.js';
import { kilo } from '../../ui/kilo.js';
import { goHome } from '../../ui/navigation.js';
import { celebration, confirmLeaving, openPage } from '../../ui/page.js';

const MOST_CARDS = 6;
const MOST_DRILLS = 3;
const TITLE = 'Say it better';

const LOOKS = {
  right: {
    colour: 'ok',
    dock: 'ok',
    face: 'cheer',
    title: 'Yes, that is how you say it.',
    note: 'It comes back later',
  },
  unsure: { colour: 'mid', dock: 'ok', face: 'think', title: 'Good idea, other words.', note: 'It comes back soon' },
  wrong: { colour: 'no', dock: 'no', face: 'oops', title: 'Not yet.', note: 'It comes back tomorrow' },
};

/** His sentences, and a new one after every two of them. */
function planQuestions() {
  const due = dueCards();
  const cards = (due.length ? due : cardsToWarmUp()).slice(0, MOST_CARDS).map(questionOfCard);
  const drills = habitDrills().slice(0, MOST_DRILLS).map(questionOfHabit);
  const plan = [];
  while (cards.length || drills.length) plan.push(...cards.splice(0, 2), ...drills.splice(0, 1));
  return plan;
}

/** What it says about each kind of mistake, for the calculation of what he needs most. */
function measureKinds(questions) {
  const sentences = {};
  for (const { kinds, result } of questions) {
    for (const kind of kinds.filter((one) => MISTAKE_KINDS.includes(one))) tally(sentences, kind, result === 'right');
  }
  return Object.keys(sentences).length ? { skills: { sentences } } : {};
}

const toSave = (questions, minutes) => ({
  round: TITLE,
  minutes,
  answers: [],
  trained: questions.map(({ card, drill, result, at }) => ({ id: card?.id || `drill ${drill.id}`, result, at })),
  ...measureKinds(questions),
});

const introView = (count) =>
  html`<h2>${TITLE}</h2>
    <p>
      These are things that you said or wrote, and how they sound better. First you recognise them, and after some days
      you say them alone.
    </p>
    <button class="go" id="g1">Start with ${count}</button>`;

const answerView = (result, explanation, isLast) => {
  const { colour, dock, face, title, note } = LOOKS[result];
  return html`<div class="fb ${colour}"><b class="h">${title}</b>${explanation}</div>
    <div class="dock ${dock}">
      <div>
        ${kilo(face)}
        <div><b>${TITLE}</b><span>${note}</span></div>
        <button class="go" id="next">${isLast ? 'See the result' : 'Continue'}</button>
      </div>
    </div>`;
};

function reportView(questions, levelBefore) {
  const right = questions.filter((question) => question.result === 'right').length;
  const back = questions.filter((question) => question.result !== 'right');
  return html`<div class="end">
      ${kilo(right >= questions.length * 0.6 ? 'cheer' : 'happy')}
      <h2>${right} of ${questions.length}</h2>
      <p id="sv" role="status">Saving to your progress…</p>
      ${celebration(levelBefore)}
    </div>
    ${
      back.length
        ? html`<h2>These come back</h2>
            <ul class="alts">
              ${back.map(({ tag, card, drill }) => html`<li><b>${escapeHtml(tag)}</b><br />${escapeHtml((card?.ask || drill?.s.replace('{}', '____') || card?.said || '').slice(0, 120))}</li>`).join('')}
            </ul>`
        : '<p>All of them. Each one waits more days now.</p>'
    }
    <button class="go" id="n1">See my feedback</button>
    <button id="n2" class="wide1">Back to today</button>`;
}

class SayItBetter {
  #isDone = false;

  constructor() {
    this.questions = planQuestions();
  }

  open() {
    if (!this.questions.length) return openFeedback();
    this.page = openPage(TITLE, () => this.askToLeave());
    this.page.off = () => canSpeak && speechSynthesis.cancel();
    app.innerHTML = introView(this.questions.length);
    $('#g1').onclick = () => this.show(0);
  }

  get answered() {
    return this.questions.filter((question) => question.result);
  }

  askToLeave() {
    if (!this.answered.length || this.#isDone) return openFeedback();
    confirmLeaving('Leave now?', 'The ones that you have answered are not saved.', 'Leave', () => openFeedback());
  }

  drawBars(current) {
    const colourOf = ({ result }, i) => result || (i === current ? 'now' : '');
    $('#seg').innerHTML = this.questions.map((question, i) => html`<i class="${colourOf(question, i)}"></i>`).join('');
  }

  show(i) {
    if (state.activity !== this.page) return;
    const question = this.questions[i];
    if (!question) return this.finish();
    scrollTo(0, 0);
    this.drawBars(i);
    setStatus(`${i + 1} of ${this.questions.length}`);
    app.innerHTML = html`<p class="kind">${escapeHtml(question.tag)}</p>
      <div id="tq"></div>`;
    const box = $('#tq');
    question.draw(box, (result, explanation) => this.answer(i, box, result, explanation));
  }

  answer(i, box, result, explanation) {
    const question = this.questions[i];
    Object.assign(question, { result, at: new Date().toISOString() });
    if (question.drill) noteSeen(question.drill.id, 'pick', result);
    playEffect(result === 'unsure' ? 'mid' : result);
    this.drawBars(i);
    box.insertAdjacentHTML('beforeend', answerView(result, explanation, i + 1 === this.questions.length));
    $('#next').onclick = () => this.show(i + 1);
    $('#next').focus({ preventScroll: true });
    const { bottom } = $('.fb', box).getBoundingClientRect();
    if (bottom > innerHeight - 130) scrollBy({ top: Math.min(bottom - innerHeight + 140, innerHeight * 0.6) });
  }

  async finish() {
    this.#isDone = true;
    this.drawBars(-1);
    setStatus('');
    const levelBefore = currentLevel();
    recordActivity(toSave(this.questions, minutesSpent()));
    scrollTo(0, 0);
    app.innerHTML = reportView(this.questions, levelBefore);
    $('#n1').onclick = () => openFeedback();
    $('#n2').onclick = () => goHome(null, '', 'today');
    playEffect('end');
    await saveAndReport($('#sv'));
  }
}

export function openSayItBetter() {
  new SayItBetter().open();
}
