// One skill from near: its level, what is inside it, and every result.
import { amountText, FOUR_SKILLS, levelGraph, moveOf, resultText, shortDay } from './skills-graph.js';
import { roundToHalf } from '../../core/ielts-bands.js';
import { hasCriteria } from '../../core/skill-level.js';
import { onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { capitalize, escapeHtml } from '../../lib/text.js';
import { insideNow, levelNow } from '../../store/exam-progress.js';
import { state } from '../../store/state.js';
import { goHome } from '../../ui/navigation.js';

const LAST_RESULTS = 12;
const PRACTISE_TAB = { reading: 'ielts' };

const SURE_TEXT = {
  'first idea': 'Only a first idea: there is still very little to judge.',
  early: 'An early estimate. Each new practice makes it more exact.',
  steady: 'A steady estimate, with enough work behind it.',
};

let skill = 'writing';

const changeText = ({ band, before }) => {
  if (before === null || before === band) return '';
  return band > before ? `up from ${before}` : `down from ${before}`;
};

const criterionRow = ({ name, band, before, last }) =>
  html`<div>
    <span><b>${capitalize(name)}</b><em>${band}</em></span>
    <div class="meter">
      <i style="width:${(band / 9) * 100}%"></i><u style="left:${((state.goal?.band || 7) / 9) * 100}%"></u>
    </div>
    <small>The last time: ${last}. ${changeText({ band, before })}</small>
  </div>`;

const partRow = ({ name, right, total }) =>
  html`<div>
    <span><b>${escapeHtml(capitalize(name))}</b><em>${right} of ${total}</em></span>
    <div class="meter"><i style="width:${(right / total) * 100}%"></i></div>
  </div>`;

function insideView() {
  const rows = insideNow(skill);
  if (!rows.length) return '';
  if (!hasCriteria(skill)) {
    return html`<h2>Part by part</h2>
      <p class="soft small">The weakest one is first.</p>
      <div class="bands">${rows.map(partRow).join('')}</div>`;
  }
  const weakest = rows.toSorted((a, b) => a.band - b.band)[0];
  return html`<h2>What the examiner looks at</h2>
    <p class="soft small">
      Each one is a quarter of your mark. The weakest now is <b>${weakest.name}</b>, so it is where you win most.
    </p>
    <div class="bands">${rows.map(criterionRow).join('')}<small class="soft">The line is your goal.</small></div>`;
}

const resultRow = (piece) =>
  html`<li>
    <span>${shortDay(piece.date)}</span><b>${resultText(piece)}</b
    ><small>${escapeHtml(piece.topic.replace(/^app: /, ''))}</small>
  </li>`;

export function skillTab() {
  const now = levelNow(skill);
  const label = FOUR_SKILLS[skill];
  return html`<button data-go="progress" class="back1">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7" /></svg>Progress
    </button>
    <section class="skill1">
      <h2>${label}</h2>
      <b>${now.level ? roundToHalf(now.level) : '–'}${now.level ? moveOf(now) : ''}</b>
      <p>${now.level ? SURE_TEXT[now.sure] : amountText(skill, now)}</p>
      ${levelGraph(label, now.points)}
    </section>
    <button class="go" data-go="${PRACTISE_TAB[skill] || skill}">Practise ${label.toLowerCase()}</button>
    ${insideView()}
    ${
      now.pieces.length
        ? html`<h2>Your results</h2>
            <ul class="results1">
              ${now.pieces.slice(-LAST_RESULTS).toReversed().map(resultRow).join('')}
            </ul>`
        : ''
    }`;
}

export const skillEvents = () =>
  onClick('[data-skill]', ({ skill: chosen }) => {
    skill = chosen;
    goHome(null, '', 'skill');
    scrollTo(0, 0);
  });
