// The bar at the bottom after an answer: Kilo, what he wins and the button to go on.
import { app, element } from '../../../lib/dom.js';
import { html } from '../../../lib/html.js';
import { pickOne } from '../../../lib/random.js';
import { state } from '../../../store/state.js';
import { kilo } from '../../../ui/kilo.js';
import { showQuestion } from '../../../ui/navigation.js';

const CHEERS = ['Nice lift', 'Solid', 'Up it goes', 'That is yours'];
const COMFORTS = ['Now you know it', 'Read why, then go on', 'This one gets another try'];
const FACES = { ok: 'cheer', no: 'oops', mid: 'think' };

export const isCombo = ({ isPerfect }) => isPerfect && state.activity.row >= 3;

export function dockColour({ result, isPerfect, isWaiting }) {
  if (isPerfect) return 'ok';
  return result === 'wrong' && !isWaiting ? 'no' : 'mid';
}

function whatHeWins({ step, isPractice, isWaiting, isOtherValid, isPerfect, raised }) {
  if (isPractice || (step.again && !step.goal)) return '';
  if (isWaiting) return 'It counts when it is decided';
  if (isOtherValid) return `+10 kg${raised ? ' for your word' : ' at the end, with the goal'}`;
  return isPerfect ? '+10 kg' : '+5 kg for trying';
}

function cheer(outcome) {
  if (isCombo(outcome)) return `${state.activity.row} in a row`;
  if (outcome.isPerfect) return pickOne(CHEERS);
  if (outcome.isWaiting) return 'On hold';
  return outcome.result === 'wrong' ? pickOne(COMFORTS) : 'Almost there';
}

export const nextLabel = () => (state.activity.i + 1 < state.activity.steps.length ? 'Continue' : 'See the result');

export function drawDock(outcome) {
  const colour = dockColour(outcome);
  const dock = element('div', {
    className: `dock ${colour}`,
    innerHTML: html`<div>
      ${kilo(FACES[colour])}
      <p style="margin:0"><b>${cheer(outcome)}</b><span>${whatHeWins(outcome)}</span></p>
    </div>`,
  });
  const next = element('button', { className: 'go next', id: 'next', textContent: nextLabel() });
  next.onclick = () => {
    state.activity.i++;
    showQuestion();
  };
  dock.firstChild.append(next);
  app.append(dock);
  next.focus({ preventScroll: true });
  return dock;
}
