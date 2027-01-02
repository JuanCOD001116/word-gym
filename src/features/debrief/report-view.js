// How a report looks: the numbers, what costs most, what has value, and what to do now.
import { html } from '../../lib/html.js';
import { capitalize, escapeHtml } from '../../lib/text.js';
import { state } from '../../store/state.js';
import { kilo } from '../../ui/kilo.js';

const SKILLS = { 'use of English': 'English in use' };

const nameOf = (skill) => SKILLS[skill] || capitalize(skill);

function changeView(change) {
  if (change === undefined) return '';
  if (!change) return '<i class="same">the same</i>';
  return change > 0 ? html`<i class="up">▲ ${change}</i>` : html`<i class="down">▼ ${Math.abs(change)}</i>`;
}

const resultRow = ({ skill, result, last_time: last, when, change }) =>
  html`<li>
    <span>${nameOf(skill)}</span
    ><b>${result} ${changeView(change)}</b
    >${last ? html`<small>${when}: ${last}</small>` : '<small>the first time</small>'}
  </li>`;

/** Today next to the last time. */
export const resultsView = (results = []) =>
  results.length
    ? html`<ul class="today1">
        ${results.map(resultRow).join('')}
      </ul>`
    : '';

const criterionChip = ({ name, band, change }) =>
  html`<li class="${change < 0 ? 'down' : change > 0 ? 'up' : ''}">${capitalize(name)} <b>${band}</b></li>`;

function criteriaView(criteria = []) {
  const skills = [...new Set(criteria.map((one) => one.skill))];
  return skills
    .map(
      (skill) =>
        html`<ul class="chips1">
          ${skills.length > 1 ? html`<li class="of1">${nameOf(skill)}</li>` : ''}
          ${criteria
            .filter((one) => one.skill === skill)
            .map(criterionChip)
            .join('')}
        </ul>`,
    )
    .join('');
}

const costlyItem = ({ said, better, name, why, again }) =>
  html`<li>
    <p class="tag1"><b>${escapeHtml(name)}</b>${again ? html`<em>Again: also ${escapeHtml(again)}</em>` : ''}</p>
    <p><del>${escapeHtml(said)}</del> <ins>${better === '(nothing)' ? 'leave it out' : escapeHtml(better)}</ins></p>
    <p>${escapeHtml(why)}</p>
  </li>`;

/** Without the AI: the same list, with the reason that came with each correction. */
export const costlyFromFacts = ({ mistakes, misses }) => [
  ...mistakes.slice(0, 3).map(({ name, examples: [example], before }) => ({
    ...{ name, said: example.said, better: example.better, why: example.why || '' },
    again: before?.last,
  })),
  ...(mistakes.length ? [] : misses.slice(0, 3)).map(({ item, question, given, want, again }) => ({
    ...{ name: item, said: given || 'nothing', better: want, why: question || '', again },
  })),
];

const listOf = (title, className, items) =>
  items?.length
    ? html`<h3>${title}</h3>
        <ul class="${className}">
          ${items.join('')}
        </ul>`
    : '';

const valuableItem = ({ quote, why }) => html`<li><q>${escapeHtml(quote)}</q>${escapeHtml(why)}</li>`;
const aspectItem = ({ name, text }) => {
  const [skill, criterion] = name.split(': ');
  return html`<li><b>${nameOf(skill)}, ${escapeHtml(criterion)}.</b> ${escapeHtml(text)}</li>`;
};
const planItem = ({ activity, why }) =>
  html`<button type="button" class="tutor1" data-plan="${activity}">
    <span
      ><b>${escapeHtml(state.coachBook.contract?.activities?.[activity] || activity)}</b
      ><small>${escapeHtml(why)}</small></span
    >
  </button>`;

/** What the numbers say about the other days, without any opinion. */
export function factLines({ clean = [], last_advice: advice }) {
  const lines = clean.map(
    ({ name, last, he_said: said }) =>
      html`<li class="good">
        <b>${escapeHtml(name)}:</b> not this time. The last one was ${last}, “${escapeHtml(said)}”.
      </li>`,
  );
  if (advice && advice.result !== 'not seen in this practice') {
    const isDone = advice.result.startsWith('done');
    lines.push(
      html`<li class="${isDone ? 'good' : 'bad'}">
        ${capitalize(advice.when)} I asked you to watch <b>${escapeHtml(advice.focus.toLowerCase())}</b>.
        ${isDone ? 'You did it.' : 'It happened again.'}
      </li>`,
    );
  }
  return lines;
}

/** report: what is known by now. facts: only in the moment, not when he reads it another day. */
export function reportCard(report, { facts = {}, note = '' } = {}) {
  const {
    opening,
    results,
    criteria,
    costly = [],
    valuable = [],
    aspects = [],
    compared,
    remember,
    plan = [],
  } = report;
  return html`<header>
      ${kilo(valuable.length || !costly.length ? 'happy' : 'think')}
      <div>
        <h2>Your report</h2>
        ${opening ? html`<p>${escapeHtml(opening)}</p>` : ''}
      </div>
    </header>
    ${resultsView(results)}${criteriaView(criteria)} ${listOf('What costs you most', 'costly1', costly.map(costlyItem))}
    ${listOf('What is worth points', 'worth1', valuable.map(valuableItem))}
    ${listOf('Each part of the mark', 'aspects1', aspects.map(aspectItem))}
    ${compared || factLines(facts).length ? '<h3>Next to your other days</h3>' : ''}
    ${compared ? html`<p>${escapeHtml(compared)}</p>` : ''}
    ${
      factLines(facts).length
        ? html`<ul class="facts1">
            ${factLines(facts).join('')}
          </ul>`
        : ''
    }
    ${remember ? html`<p class="remember1"><b>Remember this</b>${escapeHtml(remember)}</p>` : ''}
    ${
      plan.length
        ? html`<h3>Now</h3>
            ${plan.map(planItem).join('')}`
        : ''
    }${note}`;
}
