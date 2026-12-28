// The first time that he comes back after missing a day: his streak breaks, unless a shield took the hit.
import { MOST_SHIELDS } from '../../core/shields.js';
import { addDays, today } from '../../lib/dates.js';
import { $ } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { state } from '../../store/state.js';
import { streakNews, streakNewsRead } from '../../store/streak.js';
import { icon } from '../../ui/icons.js';

const nameOf = (day) =>
  day === addDays(today(), -1)
    ? 'yesterday'
    : `on ${new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long' })}`;

const count = (number, name) => `${number} ${name}${number === 1 ? '' : 's'}`;

const rescueView = ({ days, shields }) =>
  html`<div class="rescue">
    <span class="hit">${icon('shield')}</span>
    <h2>Wait. A shield took the hit</h2>
    <p>It broke, and your <b>${count(days, 'day')}</b> are still here.</p>
    <p class="soft">
      ${shields ? `You have ${count(shields, 'shield')} left, of ${MOST_SHIELDS}.` : 'It was the last one. The next day without training, nothing saves you.'}
    </p>
  </div>`;

const newsView = ({ kind, day, days, shields }) =>
  html`<div class="streak-news">
    <span class="broken">${icon('flame')}</span>
    <h2>Your streak of ${count(days, 'day')} broke</h2>
    <p>Nobody trained ${nameOf(day)}.</p>
    ${kind === 'shield' ? rescueView({ days, shields }) : '<p>It is gone. A new one can start today, with any activity.</p>'}
    <button id="sn" class="go">${kind === 'shield' ? 'Keep it alive' : 'Start again'}</button>
  </div>`;

/** Only with the last news of GitHub: a copy of yesterday could say that he missed a day that he did on another device. */
export function showStreakNews() {
  if (!state.isUpToDate || state.isDemo || state.activity) return;
  const news = streakNews();
  const dialog = $('#wd');
  if (!news || dialog.open) return;
  dialog.innerHTML = newsView(news);
  $('#sn').onclick = () => dialog.close();
  dialog.showModal();
  streakNewsRead(news);
}
