// The four skills, day by day, until the day of the exam. Each one opens its own page (skill-page.js).
import { roundToHalf } from '../../core/ielts-bands.js';
import { hasCriteria } from '../../core/skill-level.js';
import { addDays, today } from '../../lib/dates.js';
import { html } from '../../lib/html.js';
import { levelNow } from '../../store/exam-progress.js';
import { state } from '../../store/state.js';

export const FOUR_SKILLS = { listening: 'Listening', reading: 'Reading', writing: 'Writing', speaking: 'Speaking' };

const DAYS_BACK = 28; // the graph starts four weeks ago, so an old test does not squeeze it
const DAYS_AHEAD = 21;
const [LEFT, RIGHT, FLOOR] = [8, 142, 80];
const LOWEST = 3;

export const shortDay = (date) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const daysBetween = (from, to) => (new Date(to) - new Date(from)) / 864e5;
const goalBand = () => state.goal?.band || 7;
const heightOf = (band) => 8 + (9 - Math.max(LOWEST, band)) * ((FLOOR - 8) / (9 - LOWEST));

/** One point for each day with work, and the dashed line of his goal. */
export function levelGraph(label, points) {
  const start = [addDays(today(), -DAYS_BACK), points[0]?.date || today()].sort().at(-1);
  const end = state.goal?.exam > today() ? state.goal.exam : addDays(today(), DAYS_AHEAD);
  const placeOf = (date) => LEFT + (Math.max(0, daysBetween(start, date)) / daysBetween(start, end)) * (RIGHT - LEFT);
  const path = points.map(({ date, level }) => `${placeOf(date).toFixed(1)} ${heightOf(level).toFixed(1)}`);
  const spoken = points.map(({ date, level }) => `${shortDay(date)}, band ${roundToHalf(level)}`).join('; ');
  const dots = points.map(({ date, level }, i) => {
    const isLast = i === points.length - 1;
    return html`<circle
      cx="${placeOf(date).toFixed(1)}"
      cy="${heightOf(level).toFixed(1)}"
      r="${isLast ? 4.5 : 2.5}"
      fill="var(--go)"
      stroke="var(--card)"
      stroke-width="${isLast ? 2 : 1}"
    >
      <title>${shortDay(date)}: around band ${roundToHalf(level)}</title>
    </circle>`;
  });
  return html`<svg
    viewBox="0 0 150 92"
    role="img"
    aria-label="${label}: ${points.length ? spoken : 'no marks yet'}. Goal: ${goalBand()}"
  >
    <path
      d="M${LEFT} ${heightOf(goalBand())}H${RIGHT}"
      stroke="var(--gold)"
      stroke-width="1.5"
      stroke-dasharray="4 4"
    />
    <path d="M${LEFT} ${FLOOR}H${RIGHT}" stroke="var(--line)" stroke-width="1" />
    ${path.length > 1 ? html`<path d="M${path.join('L')}" stroke="var(--go)" stroke-width="2.5" />` : ''}${dots.join('')}
  </svg>`;
}

/** "up" or "down" since the day before, when the difference is at least half a band. */
export function moveOf({ level, before }) {
  const change = before === null ? 0 : roundToHalf(level) - roundToHalf(before);
  return change
    ? html`<i class="${change > 0 ? 'up' : 'down'}"
        ><span class="sr">${change > 0 ? 'up' : 'down'}</span>${change > 0 ? '▲' : '▼'} ${Math.abs(change)}</i
      >`
    : '';
}

export const resultText = ({ band, right, total }) => (band ? `${band}` : `${right} of ${total}`);

const count = (number, one) => `${number} ${one}${number === 1 ? '' : 's'}`;

export function amountText(skill, { pieces, questions, missing, level }) {
  if (!pieces.length) return 'Do the first one';
  if (!level && !hasCriteria(skill)) return `${count(questions, 'question')}. ${missing} more for your first band`;
  return questions ? count(questions, 'question') : count(pieces.length, hasCriteria(skill) ? 'answer' : 'exam');
}

function skillCard([skill, label]) {
  const now = levelNow(skill);
  return html`<button data-skill="${skill}">
    <span>${label}</span
    ><b>${now.level ? roundToHalf(now.level) : '–'}${now.level ? moveOf(now) : ''}</b
    >${levelGraph(label, now.points)}<small
      >${amountText(skill, now)}${now.level && now.last ? html`<br />Last: <em>${resultText(now.last)}</em>` : ''}</small
    >
  </button>`;
}

export const skillsView = () =>
  html`<div class="four">${Object.entries(FOUR_SKILLS).map(skillCard).join('')}</div>
    <p class="soft small">
      It moves each day that you practise, also with your ten questions. What is newer and longer weighs more. The
      dashed line is your goal, band ${goalBand()}, and the right side is
      ${state.goal?.exam > today() ? 'the day of the exam' : 'three weeks from now'}. Press one to see what is inside.
    </p>`;
