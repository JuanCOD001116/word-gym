// The report at the end of a practice. The numbers are there at once, and the words of the coach come a few seconds later.
import { costlyFromFacts, reportCard } from './report-view.js';
import { beginSuggested } from '../coach/diagnosis.js';
import { $, element, onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { noteError } from '../../services/error-log.js';
import { canDebrief, writeDebrief } from '../../services/debriefing.js';
import { explainGeminiError } from '../../services/gemini.js';

export const connectPlan = (box) => onClick('[data-plan]', ({ plan }) => beginSuggested(plan), box);

const WRITING_IT = '<p class="soft" role="status" id="dw">Your coach is reading everything. A few seconds…</p>';

const tryAgain = (error) =>
  html`<p class="soft">${error ? explainGeminiError(error) : 'With your Gemini key, your coach also writes here.'}</p>
    ${error ? '<button type="button" id="dr" class="wide1">Ask for the whole report again</button>' : ''}`;

/** box: where it goes. facts: what recordActivity returned. Without facts there is nothing to say. */
export async function debriefBox(box, facts) {
  if (!box || !facts) return;
  const card = element('section', { className: 'report1' });
  box.replaceChildren(card);
  const calculated = { ...facts, costly: costlyFromFacts(facts) };
  const draw = (report, options) => {
    card.innerHTML = reportCard(report, { facts, ...options });
    connectPlan(card);
  };
  if (!canDebrief()) return draw(calculated, { note: tryAgain() });
  draw(calculated, { note: WRITING_IT });
  try {
    const report = await writeDebrief(facts);
    if (card.isConnected) draw(report);
  } catch (error) {
    noteError(error);
    if (!card.isConnected) return;
    draw(calculated, { note: tryAgain(error) });
    $('#dr', card).onclick = () => debriefBox(box, facts);
  }
}
