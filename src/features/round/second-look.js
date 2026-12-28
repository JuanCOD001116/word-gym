// After a test he can disagree with a correction: Gemini reads it now, or it waits for a decision.
import { newId } from './result/outcome.js';
import { today } from '../../lib/dates.js';
import { element } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml, tidy } from '../../lib/text.js';
import { judgeSentence } from '../../services/answer-judge.js';
import { isGeminiResting } from '../../services/gemini.js';
import { queueRound, sendOutbox } from '../../services/outbox.js';
import { applyRound } from '../../store/apply-round.js';
import { state } from '../../store/state.js';

const secondLook = (more) => ({ date: today(), round: 'second look', answers: [], ...more });

const send = (data) => {
  queueRound(data);
  sendOutbox().catch(() => {}); // it stays on this device and goes with the next round
};

function countAsRight(answer) {
  if (answer.fix) return;
  const data = secondLook({ answers: [{ item: answer.of, result: 'right', mode: 'recall' }] });
  applyRound(data);
  send(data);
}

const pendingAnswer = (answer, note) => ({
  id: newId(),
  at: new Date().toISOString(),
  item: answer.of,
  typed: answer.hisFull,
  gap: null,
  then: null,
  want: answer.wantFull,
  task: answer.task || '',
  counts: !answer.fix,
  ...(note && { tutor: true, note }),
});

export function connectSecondLook(button, answer) {
  let refusal = ''; // why Gemini said no, if it did
  const endWith = (textContent) => button.replaceWith(element('p', { className: 'why0', textContent }));

  button.onclick = async () => {
    button.disabled = true;
    button.textContent = 'Asking…';
    const canAsk = state.geminiKey && !state.isDemo && !isGeminiResting() && !refusal;
    const opinion = canAsk ? await judgeSentence(answer).catch(() => null) : null;
    if (opinion?.valid) {
      countAsRight(answer);
      return endWith(`You were right. ${tidy(opinion.note)}`);
    }
    if (opinion) {
      refusal = tidy(opinion.note);
      button.disabled = false;
      button.insertAdjacentHTML('beforebegin', html`<p class="why0">${escapeHtml(refusal)}</p>`);
      button.textContent = 'I still think it is right. Ask my tutor';
      return;
    }
    if (state.isDemo) return endWith('In the demo nothing is sent.');
    send(secondLook({ pending: [pendingAnswer(answer, refusal)] }));
    endWith(refusal ? 'Your tutor will decide it.' : 'It waits for the morning review or your tutor.');
  };
}
