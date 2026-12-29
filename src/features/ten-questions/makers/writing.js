// Two sentences: an opinion with its reason, or the overview of a chart. It is corrected at the end.
import { weakestPart } from '../../../core/areas.js';
import { CORRECTED_AT_THE_END, writtenBox } from './answer-boxes.js';
import { html } from '../../../lib/html.js';
import { escapeHtml } from '../../../lib/text.js';
import { nextUnasked } from '../../../store/prompts.js';
import { state } from '../../../store/state.js';
import { areaOf } from '../../../store/weak-points.js';
import { chartView } from '../../../ui/charts.js';

function overviewTask() {
  if (weakestPart(areaOf('writing'))?.sub !== 'task 1') return null;
  const charts = state.prompts.task1.filter((prompt) => prompt.x);
  const chart = charts.length && nextUnasked('task1', charts);
  return (
    chart && {
      part: 'task 1',
      ask: `Write the overview of this chart, in one or two sentences: ${chart.title}`,
      data: chart,
      intro: html`<p class="ask">Write the overview, in one or two sentences</p>
        ${chartView(chart)}`,
    }
  );
}

function opinionTask() {
  const { q: ask } = nextUnasked('task2', state.prompts.task2);
  return {
    part: 'task 2',
    ask,
    intro: html`<p class="ask">${escapeHtml(ask)}</p>
      <p class="soft">Give your opinion and one reason, in two sentences.</p>`,
  };
}

export function makeWriting() {
  const { part, ask, data, intro } = overviewTask() || opinionTask();
  const question = { late: true, tag: `Writing, ${part}`, ask, data, sub: [part] };
  const check = (text) => {
    question.text = text;
    return [null, CORRECTED_AT_THE_END];
  };
  question.draw = writtenBox({ intro, check, rows: 4 });
  return question;
}
