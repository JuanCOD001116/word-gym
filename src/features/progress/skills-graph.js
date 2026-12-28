// The four skills week by week, and the day of the exam.
import { roundToHalf } from '../../core/ielts-bands.js';
import { addDays, mondayOf, today } from '../../lib/dates.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { daysToExam, weeklyBands } from '../../store/exam-progress.js';
import { state } from '../../store/state.js';

const FOUR_SKILLS = [
  ['listening', 'Listening'],
  ['reading', 'Reading'],
  ['writing', 'Writing'],
  ['speaking', 'Speaking'],
];

const MINUTES_A_DAY = [
  [15, '15 minutes'],
  [60, '1 hour'],
  [120, '2 hours'],
];

export function skillsView() {
  const all = FOUR_SKILLS.map(([skill]) => weeklyBands(skill));
  const first = [...all.flat().map((point) => point.w), mondayOf(today())].sort()[0];
  const end = mondayOf(state.goal?.exam > today() ? state.goal.exam : addDays(today(), 21));
  const weeks = Math.max(4, Math.round((new Date(end) - new Date(first)) / 6048e5));
  const want = state.goal?.band || 7;
  const placeOf = (week) => 8 + Math.round((new Date(week) - new Date(first)) / 6048e5) * (134 / weeks);
  const heightOf = (band) => 8 + (9 - Math.max(3, band)) * (72 / 6);
  const day = (week) => new Date(`${week}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return html`<div class="four">
      ${FOUR_SKILLS.map(([skill, label], i) => {
        const points = all[i];
        const last = points.at(-1);
        return html`<button data-go="${skill === 'reading' ? 'ielts' : skill}">
          <span>${label}</span><b>${last ? roundToHalf(last.v) : '–'}</b
          ><svg
            viewBox="0 0 150 92"
            role="img"
            aria-label="${label}: ${points.length ? points.map((point) => `${day(point.w)}, band ${roundToHalf(point.v)}`).join('; ') : 'no marks yet'}. Goal: ${want}"
          >
            <path d="M8 ${heightOf(want)}H142" stroke="var(--gold)" stroke-width="1.500" stroke-dasharray="4 4" />
            <path d="M8 80H142" stroke="var(--line)" stroke-width="1" />
            ${points.length > 1 ? html`<path d="${points.map((point, j) => `${j ? 'L' : 'M'}${placeOf(point.w)} ${heightOf(point.v)}`).join('')}" stroke="var(--go)" stroke-width="2.500" />` : ''}${points.map((point) => html`<circle cx="${placeOf(point.w)}" cy="${heightOf(point.v)}" r="4.500" fill="var(--go)" stroke="var(--card)" stroke-width="2"><title>Week of ${day(point.w)}: around band ${roundToHalf(point.v)}. ${point.n}</title></circle>`).join('')}</svg
          ><small>${last ? last.n : 'Do the first one'}</small>
        </button>`;
      }).join('')}
    </div>
    <p class="soft small">
      One point for each week. The dashed line is your goal, band ${want}, and the right side is
      ${state.goal?.exam > today() ? 'the day of the exam' : 'three weeks from now'}. They are estimates with few
      questions: look at the direction, not at one point.
    </p>`;
}

export function goalView() {
  const daysLeft = daysToExam();
  return html`<section class="goal1">
    ${daysLeft === null ? '<b>When is your exam?</b><span>With a day, the app can plan the weeks.</span>' : daysLeft < 0 ? '<b>The day of the exam has passed</b><span>How did it go? Write a new day if you repeat it.</span>' : daysLeft === 0 ? '<b>Today is the day</b><span>Breathe, read each question twice, and never leave an empty answer.</span>' : html`<b>${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} to your IELTS</b><span>${state.goal.sure ? '' : 'Around '}${new Date(`${state.goal.exam}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}${state.goal.sure ? '' : ', not booked yet'}. Goal: band ${state.goal.band}.</span>`}
    ${daysLeft === null || daysLeft < 0 ? '' : '<button class="go" data-go="plan" style="margin-top:12px">See my plan by weeks</button>'}
    <details>
      <summary>Change it</summary>
      <form id="gf">
        <label for="gd">Day of the exam</label
        ><input id="gd" type="date" value="${escapeHtml(state.goal?.exam || '')}" min="${today()}" required /><label
          class="keep1"
          ><input type="checkbox" id="gs" ${state.goal?.sure ? 'checked' : ''} /> I have booked it</label
        ><label for="gm">Time that you can study each day</label
        ><select id="gm">
          ${MINUTES_A_DAY.map(([minutes, label]) => html`<option value="${minutes}" ${minutes === (state.goal?.minutes || 60) ? 'selected' : ''}>${label}</option>`).join('')}</select
        ><button class="go">Save the day</button>
      </form>
    </details>
  </section>`;
}
