// The plan until the exam: this week with what is left to do, how each skill goes, and the weeks that come.
import { AREAS_UI } from '../../core/areas.js';
import { roundToHalf } from '../../core/ielts-bands.js';
import { PHASES } from '../../core/week-plan.js';
import { addDays } from '../../lib/dates.js';
import { html } from '../../lib/html.js';
import { daysToExam } from '../../store/exam-progress.js';
import { examPlan } from '../../store/exam-plan.js';
import { state } from '../../store/state.js';
import { icon } from '../../ui/icons.js';

const STATUS = {
  ahead: ['Ahead', 'check'],
  'on track': ['On track', 'check'],
  behind: ['Behind', 'flame'],
  'not measured': ['Not measured yet', 'ask'],
};

/** What each kind of week asks from him, in one sentence. */
const ADVICE = {
  start: 'First we need to know where you are. Without that, the rest is a guess.',
  build: 'Most of the time goes to what you need most. The numbers change each Monday, with your results.',
  check: 'A complete test again, to see what has changed and to correct the plan.',
  rehearsal: 'The last complete test, at the same hour as the real one. After it, only repair.',
  final: 'Nothing new now. Short practice, read your mistakes, and sleep.',
};

/** Tasks that are not one of the four skills: [icon, label, unit, where it goes]. */
const OTHER_TASKS = {
  full: ['exam', 'A complete test', 'parts', 'data-go="full"'],
  weekly: ['exam', 'The short exam', 'parts', 'data-go="weekly"'],
  days: ['flame', 'Days that count', 'days', 'data-go="today"'],
};

const shortDay = (date) => new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const taskDetails = (name) => {
  if (OTHER_TASKS[name]) return OTHER_TASKS[name];
  const [label, picture] = AREAS_UI[name];
  return [picture, label, 'practices', `data-m="best:${name}"`];
};

function taskView({ name, done, total }) {
  const [picture, label, unit, where] = taskDetails(name);
  const isDone = done >= total;
  return html`<li class="${isDone ? 'done' : ''}">
    <span class="dot">${icon(isDone ? 'check' : picture)}</span
    ><button ${where}><b>${label}</b><small>${done} of ${total} ${unit}</small></button>
  </li>`;
}

function skillView({ skill, now, target, status }) {
  const [label, picture] = STATUS[status];
  const numbers = target
    ? html`Now around ${roundToHalf(now)}. Goal of this week: ${target.toFixed(1)}`
    : 'One practice is enough to start';
  return html`<li class="${status.replace(' ', '-')}">
    <b>${AREAS_UI[skill][0]}</b><span class="status">${icon(picture)}${label}</span><small>${numbers}</small>
  </li>`;
}

const weekView =
  (current) =>
  ({ monday, phase }, i) =>
    html`<li class="${i < current ? 'past' : i === current ? 'now' : ''}" ${i === current ? 'aria-current="step"' : ''}>
      <b>Week ${i + 1}</b><span>${PHASES[phase].title}</span
      ><small>${shortDay(monday)} to ${shortDay(addDays(monday, 6))}</small>
    </li>`;

const noPlanView = () =>
  html`<p>Write the day of your exam in Progress, and the weeks appear here.</p>
    <button class="go" data-go="progress">Write the day</button>`;

export function planTab() {
  const plan = examPlan();
  const back = html`<button data-go="progress" class="back1">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7" /></svg>Progress
    </button>
    <h2 style="margin-top:10px">Your plan to the exam</h2>`;
  if (!plan) return back + noPlanView();
  const { weeks, i, phase, skills, tasks } = plan;
  return html`${back}
    <section class="coach1">
      <h2>Week ${i + 1} of ${weeks.length}: ${PHASES[phase].title}</h2>
      <p>${ADVICE[phase]}</p>
    </section>
    <h2>This week</h2>
    <ul class="path">
      ${tasks.map(taskView).join('')}
    </ul>
    <h2>How you are going</h2>
    <ul class="going">
      ${skills.map(skillView).join('')}
    </ul>
    <p class="soft small">
      The bands are estimates with few questions. The goal of each week is a straight line from your first measure to
      band ${state.goal.band || 7}. One bad day does not mean that you are behind: look at the direction.
    </p>
    <h2>The weeks</h2>
    <ol class="weeks">
      ${weeks.map(weekView(i)).join('')}
    </ol>
    <p class="soft small">
      ${daysToExam()} days
      left${state.goal.sure ? '' : '. You have not booked the exam yet: if the day changes, the plan changes too'}.
    </p>`;
}

/** On the first screen: the days that are left, the week and how much of it is done. */
export function planCard() {
  const plan = examPlan();
  if (!plan) return '';
  const days = daysToExam();
  const done = plan.tasks.filter((task) => task.done >= task.total).length;
  return html`<button class="days" data-go="plan">
    <b>${days}</b> ${days === 1 ? 'day' : 'days'} to your IELTS${state.goal.sure ? '' : ', more or less'}<small
      >Week ${plan.i + 1} of ${plan.weeks.length}: ${PHASES[plan.phase].title.toLowerCase()}. ${done} of
      ${plan.tasks.length} goals done</small
    >
  </button>`;
}
