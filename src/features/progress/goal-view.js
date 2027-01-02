// The day of the exam, and how much time he has.
import { today } from '../../lib/dates.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { daysToExam } from '../../store/exam-progress.js';
import { state } from '../../store/state.js';

const MINUTES_A_DAY = [
  [15, '15 minutes'],
  [60, '1 hour'],
  [120, '2 hours'],
];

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
