// After each answer: it is saved in the round, and he sees if it is right and why.
import { isSentenceTask } from '../../core/exercises.js';
import { isGrammar, spokenForm } from '../../core/word-state.js';
import { whyBox } from '../coach/diagnosis.js';
import { drawProgress } from './progress-line.js';
import { addDisagreeButton, canDisagree } from './result/disagree.js';
import { dockColour, drawDock, isCombo } from './result/dock.js';
import { feedbackColour, feedbackView, sentenceToShow } from './result/feedback.js';
import { readOutcome } from './result/outcome.js';
import { countRow, recordAnswer, recordExamAnswer } from './result/record.js';
import { app, element } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { autosave } from '../../services/outbox.js';
import { playEffect } from '../../services/sound-effects.js';
import { canSpeak, speak } from '../../services/speech.js';
import { stepsToRepeat } from '../../store/activity.js';
import { noteAnswer } from '../../store/learner.js';
import { state } from '../../store/state.js';
import { showQuestion } from '../../ui/navigation.js';

function drawComingBack() {
  const names = stepsToRepeat().map((step) =>
    isSentenceTask({ ...step, kind: step.kinds?.[0] }) ? 'a sentence to write' : step.r.item,
  );
  const different = [...new Set(names)];
  if (!different.length) return;
  app.append(
    element('p', {
      className: 'small',
      innerHTML: html`<b>Coming back before you finish (${different.length}):</b>
        ${different.map(escapeHtml).join(', ')}`,
    }),
  );
}

/** The correction is never behind the button. */
function scrollToSee(box, dock) {
  const { top, bottom } = box.getBoundingClientRect();
  const hidden = bottom + 16 - (innerHeight - dock.offsetHeight);
  if (hidden > 0) scrollBy({ top: Math.min(hidden, top - 14) });
}

function playResult(outcome) {
  const { isPerfect } = outcome;
  if (isCombo(outcome)) playEffect('combo');
  else if (isPerfect) playEffect('right');
  else playEffect(dockColour(outcome) === 'no' ? 'wrong' : 'mid');
}

/** He hears the right sentence, after the sound of the result. */
function sayIt(outcome) {
  const { step, word, result, isSentence } = outcome;
  if (!canSpeak || result === 'wrong' || ['listen', 'dictate', 'use'].includes(step.kind)) return;
  const sentence = sentenceToShow(outcome);
  const text = sentence && (isSentence || isGrammar(word) || step.ex) ? sentence : spokenForm(word);
  const round = state.activity;
  setTimeout(
    () => {
      if (state.activity === round && round.answered) speak(text, 0.95);
    },
    state.soundEffects ? 380 : 0,
  );
}

/** The model learns from the first try of each question, with how long it took. */
function noteForTheModel({ step, word, result, isWaiting, isOtherValid, isPractice }) {
  if (step.again || step.goal || isWaiting || isPractice) return;
  noteAnswer(word, {
    kind: step.kind,
    level: step.l,
    exercise: step.x,
    result: isOtherValid ? 'right' : result,
    seconds: (Date.now() - state.activity.shownAt) / 1000,
  });
}

export function showResult(step, result, details = {}) {
  const outcome = readOutcome(step, result, details);
  noteForTheModel(outcome);
  state.activity.answered = true;
  if (state.activity.exam) {
    recordExamAnswer(outcome);
    autosave(1);
    state.activity.i++;
    return showQuestion();
  }
  recordAnswer(outcome);
  drawProgress(!step.again && !outcome.isOtherValid && !outcome.isWaiting);

  const box = element('div', { className: `fb ${feedbackColour(outcome)}`, innerHTML: feedbackView(outcome) });
  app.append(box);
  if (outcome.log && !details.wait) whyBox(box, outcome.log);
  if (canDisagree(outcome)) addDisagreeButton(outcome, box);
  drawComingBack();

  countRow(outcome);
  const dock = drawDock(outcome);
  scrollToSee(box, dock);
  playResult(outcome);
  autosave(1);
  sayIt(outcome);
}
