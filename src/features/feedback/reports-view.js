// The reports of his practices, to read them again: the last one, what comes back from one to another, and the older ones.
import { dayText } from './card-view.js';
import { reportCard } from '../debrief/report-view.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { newestReports, repeatedIn } from '../../store/reports.js';

const SHOWN = 8;
const DAYS = 14;
const MOST_REPEATED = 4;

const resultsText = ({ results = [] }) => results.map(({ skill, result }) => `${skill} ${result}`).join(', ');

const repeatedView = (repeated) =>
  repeated.length
    ? html`<div class="again1">
        <h3>In more than one practice, these last ${DAYS} days</h3>
        <ul>
          ${repeated
            .slice(0, MOST_REPEATED)
            .map(
              ({ name, practices, times }) =>
                html`<li><b>${escapeHtml(name)}</b><span>${practices} practices, ${times} times</span></li>`,
            )
            .join('')}
        </ul>
      </div>`
    : '';

const olderView = (report) =>
  html`<details>
    <summary>${dayText(report.date)}<small>${escapeHtml(resultsText(report))}</small></summary>
    <section class="report1">${reportCard(report)}</section>
  </details>`;

export function reportsView() {
  const [last, ...older] = newestReports(SHOWN);
  if (!last) {
    return html`<p class="soft small">
      At the end of your next practice, your coach writes you a whole report, and it stays here.
    </p>`;
  }
  return html`<h3 class="day1">${dayText(last.date)}</h3>
    <section class="report1">${reportCard(last)}</section>
    ${repeatedView(repeatedIn(DAYS))}${
      older.length
        ? html`<div class="older1">
            <h3>Before that</h3>
            ${older.map(olderView).join('')}
          </div>`
        : ''
    }`;
}
