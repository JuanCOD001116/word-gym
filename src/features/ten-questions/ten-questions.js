// Ten questions, weakest first: a bit of every skill, dealt by what he needs, and two new things.
import * as Agent from '../../agent/index.js';
import { AREAS_UI, DEALT_QUESTIONS, reasonText } from '../../core/areas.js';
import { coachBox } from '../coach/diagnosis.js';
import { debriefBox } from '../debrief/debrief-box.js';
import { areasToAsk } from '../home/day-path.js';
import { correctLateAnswers } from './late-marks.js';
import { makeQuestion } from './makers/index.js';
import { logsOf, reportView, tenToSave, totalOf } from './report.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { loadSounds } from '../../services/dictionary.js';
import { recordActivity, saveAndReport } from '../../services/outbox.js';
import { playEffect } from '../../services/sound-effects.js';
import { canSpeak } from '../../services/speech.js';
import { minutesSpent } from '../../store/activity.js';
import { attemptOfTen } from '../../store/attempts.js';
import { markSeen } from '../../store/bank.js';
import { noteAnswer } from '../../store/learner.js';
import { state } from '../../store/state.js';
import { currentLevel } from '../../store/streak.js';
import { weakMap } from '../../store/weak-points.js';
import { showWhole } from '../../ui/dock-space.js';
import { dropPlates, setStatus } from '../../ui/header.js';
import { icon } from '../../ui/icons.js';
import { kilo } from '../../ui/kilo.js';
import { goHome, openCoach } from '../../ui/navigation.js';
import { closeActivity, confirmLeaving, openPage, thinkingScreen } from '../../ui/page.js';

const NEW_WORD_PLACE = 3;
const NEW_GRAMMAR_PLACE = 7;
const NEW_QUESTIONS = 2;

/** Which area each question is from. The questions of an area are spread over the round. */
function planQuestions(map) {
  const deal = Agent.deal(map, DEALT_QUESTIONS, areasToAsk());
  const places = Object.entries(deal)
    .flatMap(([area, count]) =>
      Array.from({ length: count }, (_, i) => ({ area, at: (i + 0.5) / count + Math.random() * 0.1 })),
    )
    .sort((a, b) => a.at - b.at)
    .map((place) => place.area);
  places.splice(NEW_WORD_PLACE, 0, 'new words');
  places.splice(NEW_GRAMMAR_PLACE, 0, 'new grammar');
  return { deal, places };
}

function introView(deal, weakest) {
  const parts = Object.entries(deal)
    .sort((a, b) => b[1] - a[1])
    .map(([area, count]) => html`<b>${count}</b> of ${AREAS_UI[area][0].toLowerCase()}`);
  return html`<h2>Ten questions, weakest first</h2>
    <p>${parts.join(', ')}, and <b>${NEW_QUESTIONS}</b> new things.</p>
    <p class="soft">${AREAS_UI[weakest.area][0]} is first: ${reasonText(weakest).toLowerCase()}.</p>
    <button class="go" id="g1">Start</button>`;
}

/** isRight is null when the answer is corrected at the end. */
const OUTCOMES = {
  true: { colour: 'ok', dock: 'ok', face: 'cheer', title: 'Right.', note: 'It goes up' },
  false: { colour: 'no', dock: 'no', face: 'oops', title: 'Not this time.', note: 'It comes back soon' },
  null: { colour: 'mid', dock: 'ok', face: 'cheer', title: 'Saved.', note: 'Your correction comes at the end' },
};

const answerView = ({ area, isRight }, explanation, isLast) => {
  const { colour, dock, face, title, note } = OUTCOMES[isRight];
  return html`<div class="fb ${colour}"><b class="h">${title}</b>${explanation}</div>
    <div class="dock ${dock}">
      <div>
        ${kilo(face)}
        <div><b>${AREAS_UI[area][0]}</b><span>${note}</span></div>
        <button class="go" id="next">${isLast ? 'See the result' : 'Continue'}</button>
      </div>
    </div>`;
};

class TenQuestions {
  #used = new Set();
  #questions = [];
  #isDone = false;

  open() {
    const map = weakMap();
    const { deal, places } = planQuestions(map);
    this.places = places;
    this.page = openPage('Ten questions', () => this.askToLeave());
    this.page.off = () => this.stopSounds();
    app.innerHTML = introView(deal, map[0]);
    $('#g1').onclick = () => this.next();
  }

  get isOpen() {
    return state.activity === this.page;
  }

  stopSounds() {
    for (const question of this.#questions) question.off?.();
    if (canSpeak) speechSynthesis.cancel();
  }

  askToLeave() {
    const hasAnswers = this.#questions.some((question) => question.isRight !== undefined);
    if (!hasAnswers || this.#isDone) return goHome();
    confirmLeaving('Leave the ten questions?', 'These answers are not saved.', 'Leave', () => goHome());
  }

  drawBars(current) {
    const colourOf = (question, i) => {
      if (!question) return i === current ? 'now' : '';
      if (question.isRight === null) return 'unsure';
      return question.isRight === false ? 'wrong' : 'right';
    };
    $('#seg').innerHTML = this.places.map((_, i) => html`<i class="${colourOf(this.#questions[i], i)}"></i>`).join('');
  }

  async next() {
    if (!this.isOpen) return;
    scrollTo(0, 0);
    const i = this.#questions.length;
    if (i >= this.places.length) return this.finish();
    this.drawBars(i);
    setStatus(`${i + 1} of ${this.places.length}`);
    app.innerHTML = '<p class="soft" role="status">One second…</p>';
    const question = await makeQuestion(this.places[i], this.#used);
    if (!this.isOpen) return question?.off?.();
    if (!question) {
      this.places.splice(i, 1);
      return this.next();
    }
    this.#questions.push(question);
    if (question.r) await loadSounds([question.r.item]).catch(() => {});
    if (this.isOpen) this.show(question);
  }

  show(question) {
    app.innerHTML = html`<p class="kind ten1">
        ${icon(AREAS_UI[question.area][1], 1)}<span>${escapeHtml(question.tag)}</span>
      </p>
      <div id="tq"></div>`;
    const box = $('#tq');
    this.shownAt = Date.now();
    this.page.answered = undefined; // a card that teaches, or a task for the end: he can look at any word
    const ask = () => {
      if (!question.late) this.page.answered = false;
      question.draw(box, (isRight, explanation, given) => this.answer(question, box, { isRight, explanation, given }));
    };
    if (!question.card) return ask();
    box.innerHTML = html`${question.card}<button class="go" id="kn">Now a question about it</button>`;
    $('#kn').onclick = () => {
      this.shownAt = Date.now();
      scrollTo(0, 0);
      ask();
    };
  }

  answer(question, box, { isRight, explanation, given }) {
    question.isRight = isRight;
    this.page.answered = true;
    if (isRight === false) question.log = attemptOfTen(question, given);
    this.noteForTheModel(question);
    question.off?.();
    if (isRight !== null) {
      question.whenAnswered?.(isRight);
      if (question.x) markSeen({ x: question.x, kind: question.kind }, isRight ? 'right' : 'wrong');
      playEffect(isRight ? 'right' : 'wrong');
    }
    const isLast = this.#questions.length >= this.places.length;
    box.insertAdjacentHTML('beforeend', answerView(question, explanation, isLast));
    $('#next').onclick = () => this.next();
    $('#next').focus({ preventScroll: true });
    showWhole($('.fb', box));
  }

  /** The model learns from the questions about his words. */
  noteForTheModel({ r: word, kind, ex, x, mode, isRight }) {
    if (!word || mode === 'taught' || isRight === null) return;
    const seconds = (Date.now() - this.shownAt) / 1000;
    noteAnswer(word, { kind, level: ex?.l, exercise: x, result: isRight ? 'right' : 'wrong', seconds });
  }

  /** What he said and wrote goes to Gemini now, all together. */
  async correctLate() {
    const late = this.#questions.filter((question) => question.late && (question.text || question.blob));
    if (!late.length) return {};
    app.innerHTML = thinkingScreen('Correcting what you said and wrote', 'A few seconds. The rest is ready.');
    return correctLateAnswers(late);
  }

  async finish() {
    this.stopSounds();
    this.#isDone = true;
    const questions = this.#questions;
    const minutes = minutesSpent();
    this.drawBars(-1);
    setStatus('');
    const corrections = await this.correctLate();
    if (!this.isOpen) return;
    const levelBefore = currentLevel();
    const facts = recordActivity(tenToSave({ questions, corrections, minutes }));
    scrollTo(0, 0);
    app.innerHTML = reportView({ questions, corrections, levelBefore, weakest: weakMap()[0] });
    const { right, total } = totalOf(questions);
    this.connectReport(right, total);
    coachBox($('#cb'), logsOf(questions));
    playEffect('end');
    if (total && right === total) dropPlates();
    await saveAndReport($('#sv'));
    await debriefBox($('#db'), facts);
  }

  connectReport(right, total) {
    $('#n1').onclick = () => {
      closeActivity();
      openTenQuestions();
    };
    $('#n2').onclick = () => {
      closeActivity();
      openCoach(
        `I finished ten questions: ${right} of ${total} right. Look at my weak points, teach me the first one in a few lines and tell me what to do now.`,
      );
    };
    $('#n3').onclick = () => goHome(null, '', 'today');
  }
}

export async function openTenQuestions() {
  if (!Object.keys(state.bank).length && !state.isDemo) {
    app.insertAdjacentHTML('afterbegin', '<p class="soft" role="status">Getting your exercises…</p>');
  }
  await state.bankReady;
  new TenQuestions().open();
}
