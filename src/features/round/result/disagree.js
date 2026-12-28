// "I think my answer is also right". Gemini reads it now, or it waits for the morning or for his tutor.
// Until somebody decides, it does not count as wrong.
import { drawProgress } from '../progress-line.js';
import { nextLabel } from './dock.js';
import { retry, waitingAnswer } from './record.js';
import { $, element, statusLine } from '../../../lib/dom.js';
import { html } from '../../../lib/html.js';
import { escapeHtml, tidy } from '../../../lib/text.js';
import { judgeSentence } from '../../../services/answer-judge.js';
import { isGeminiResting } from '../../../services/gemini.js';
import { autosave } from '../../../services/outbox.js';
import { playEffect } from '../../../services/sound-effects.js';
import { markSeen } from '../../../store/bank.js';
import { state } from '../../../store/state.js';
import { kilo } from '../../../ui/kilo.js';

const ASK_TUTOR = 'I still think it is right. Ask my tutor';
const NOT_ARGUABLE = ['meaning', 'choose', 'listen'];

export function canDisagree({ step, result, details, given, errors, alt, isWaiting, isOtherValid }) {
  if (isWaiting || isOtherValid || details.also1 || details.noAsk || !given) return false;
  if (NOT_ARGUABLE.includes(step.kind)) return false;
  return result === 'wrong' || errors.length > 0 || (!!alt && !alt.fits);
}

/** What Gemini has to judge: his whole sentence next to the right one. */
function claimOf({ word, details, given, sentence }) {
  if (details.wantFull) return details;
  const { gap } = details;
  return {
    task: `Complete the sentence with a word that means "${word.meaning}".`,
    hisFull: gap ? tidy(`${gap.before} ${given} ${gap.after}`).replace(/ ([.,?!;:])/g, '$1') : given,
    wantFull: gap ? sentence : word.item,
  };
}

const plannedRetry = (word) =>
  state.activity.steps.findIndex((step, i) => i > state.activity.i && step.again && step.r === word);

function cancelRetry(word) {
  const i = plannedRetry(word);
  if (i > 0) state.activity.steps.splice(i, 1);
}

function setLastPlate(result) {
  state.plates[state.plates.length - 1] = result;
}

/** Gemini agrees: the answer becomes right, and so does everything on the screen. */
function giveThePoint({ step, word }, answer, box, note) {
  cancelRetry(word);
  if (answer) {
    answer.result = 'right';
    delete answer.form;
    delete answer.log;
    setLastPlate('right');
  }
  markSeen(step, 'right');
  state.activity.heat = 1;
  state.activity.row = (state.activity.row || 0) + 1;
  box.className = 'fb ok';
  $('.fix', box)?.remove();
  $('.h', box).textContent = 'You were right.';
  $('.h', box).insertAdjacentHTML('afterend', html`<p role="status">${escapeHtml(note)}</p>`);
  const dock = $('.dock');
  dock.className = 'dock ok';
  $('.kilo', dock).outerHTML = kilo('cheer');
  $('b', dock).textContent = 'Point for you';
  $('span', dock).textContent = answer ? '+10 kg' : '';
  drawProgress();
  autosave(1);
  playEffect('right');
  $('#next').textContent = nextLabel();
}

/** The wrong answer is taken back, and it waits in the same queue as the others. */
function leaveForLater(outcome) {
  const { word, details } = outcome;
  const waiting = waitingAnswer(outcome, { forTutor: !!details.no });
  state.activity.answers[state.activity.answers.length - 1] = waiting;
  setLastPlate('wait');
  if (waiting.pend.want) cancelRetry(word);
  else {
    const step = retry(outcome, { goal: true, waits: waiting.pend.id });
    const i = plannedRetry(word);
    if (i > 0) state.activity.steps[i] = step;
    else state.activity.steps.push(step);
  }
  drawProgress();
  autosave(1);
}

export function addDisagreeButton(outcome, box) {
  const { step, details, isPractice } = outcome;
  const answer = !step.again && !isPractice ? state.activity.answers.at(-1) : null; // null: this try does not count
  const button = element('button', {
    className: 'mine',
    id: 'mine',
    textContent: details.no ? ASK_TUTOR : 'I think my answer is also right',
  });
  const endWith = (textContent) => button.replaceWith(element('p', { className: 'small', textContent }));

  const askGemini = async () => {
    const round = state.activity;
    button.disabled = true;
    button.textContent = 'Asking Gemini…';
    const opinion = await judgeSentence(claimOf(outcome)).catch(() => null);
    if (state.activity !== round || round.steps[round.i] !== step) return 'he left';
    button.disabled = false;
    if (!opinion) return 'no answer';
    if (opinion.valid) {
      giveThePoint(outcome, answer, box, tidy(opinion.note));
      button.remove();
    } else {
      details.no = tidy(opinion.note);
      button.after(statusLine(details.no, 'why0'));
      button.textContent = ASK_TUTOR;
    }
    return 'decided';
  };

  button.onclick = async () => {
    if (state.isDemo) return endWith('In the demo nothing is sent.');
    const canAsk = state.geminiKey && !isGeminiResting() && !details.no;
    if (canAsk && (await askGemini()) !== 'no answer') return;
    if (!answer) {
      return endWith('This try does not count, so there is nothing to change. Read the explanation and go on.');
    }
    leaveForLater(outcome);
    button.replaceWith(
      statusLine(
        `It does not count as wrong any more. It waits ${details.no ? 'for your tutor: open Antigravity and it is the first thing it decides.' : 'for the morning review or your tutor.'}`,
        'small',
      ),
    );
  };
  $('.h', box).after(button);
}
