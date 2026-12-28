// The line over the question: how many he has done and how many come back.
import { $ } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { countedAnswers, stepsToRepeat } from '../../store/activity.js';
import { state } from '../../store/state.js';
import { drawBar, setStatus } from '../../ui/header.js';

export function drawProgress(fresh) {
  const done = countedAnswers();
  const back = stepsToRepeat().length;
  const left = Math.max(0, state.activity.total - done.length);
  drawBar(state.activity.total, fresh);
  setStatus(`${done.length} of ${state.activity.total} done${back ? `, ${back} to repeat` : ''}`);
  $('#seg').innerHTML =
    done.map((answer) => html`<i class="${state.activity.exam ? 'done1' : answer.result}"></i>`).join('') +
    Array.from(
      { length: left },
      (_, i) => html`<i class="${i === 0 && !state.activity.answered ? 'now' : ''}"></i>`,
    ).join('') +
    '<i class="back"></i>'.repeat(back);
}
