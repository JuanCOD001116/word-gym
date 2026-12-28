// The last hours of a day that does not count yet: how long is left, and the shortest way to save it.
import { minuteOfDay } from '../../lib/dates.js';
import { $ } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { state } from '../../store/state.js';
import { goHome } from '../../ui/navigation.js';

const FROM = 21 * 60;
const MIDNIGHT = 24 * 60;
const EVERY = 10_000;

const timeLeft = () => {
  const left = MIDNIGHT - minuteOfDay();
  const [hours, minutes] = [Math.floor(left / 60), left % 60];
  return [hours && `${hours} h`, (minutes || !hours) && `${minutes} min`].filter(Boolean).join(' ');
};

export function countdownView({ isDoneToday, days }) {
  if (isDoneToday || state.isDemo || minuteOfDay() < FROM) return '';
  const what = days
    ? `to save your streak of ${days} ${days === 1 ? 'day' : 'days'}`
    : 'for today to count, and start a streak';
  return html`<section class="countdown">
    <p><b id="left" role="timer">${timeLeft()}</b> ${what}</p>
    <button class="go" data-m="ten">Do the ten questions</button>
    <p class="soft small">Any activity counts. If you start it before midnight, you can finish it later.</p>
  </section>`;
}

let clock;

export function startCountdown() {
  clearInterval(clock);
  if (!$('#left')) return;
  clock = setInterval(() => {
    const label = $('#left');
    if (!label) clearInterval(clock);
    else if (minuteOfDay() < FROM) {
      goHome();
    } // it is another day
    else label.textContent = timeLeft();
  }, EVERY);
}
