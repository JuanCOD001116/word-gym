// What the cards say when they are put together: how he sounds, and what he repeats.
import { html } from '../../lib/html.js';
import { capitalize, escapeHtml } from '../../lib/text.js';
import { habits, pace } from '../../store/feedback.js';
import { state } from '../../store/state.js';
import { swapView } from './card-view.js';

const STATE_TEXTS = {
  open: ['Open', ({ times }) => `In ${times} of your texts`],
  new: ['Seen once', () => 'It may be only a slip'],
  improving: ['Getting better', ({ clean }) => `${clean} clean texts in a row`],
  closed: ['Closed', ({ clean }) => `${clean} clean texts in a row, on different days`],
};
const SHOWN = 5;

// ---------- the portrait ----------

const proofView = ({ text, quote }) =>
  html`<li>${escapeHtml(text)}${quote ? html` <q>${escapeHtml(quote)}</q>` : ''}</li>`;

const portraitHabit = ({ name, what, instead, quotes = [] }) =>
  html`<li>
    <b>${escapeHtml(capitalize(name))}.</b> ${escapeHtml(what)}
    ${quotes.map((quote) => html`<q>${escapeHtml(quote)}</q>`).join(' ')}
    <p>${escapeHtml(instead)}</p>
  </li>`;

/** What the coach has concluded about him. Each thing that it says comes with his own words. */
export function portraitView() {
  const { portrait } = state;
  if (!portrait) {
    return html`<section class="portrait1">
      <h2>How you sound</h2>
      <p>
        After five corrections, the coach writes here how you sound: your strong points, what you repeat and what to
        change first, always with your own words as proof.
      </p>
    </section>`;
  }
  const { voice, strengths = [], habits: repeated = [], next } = portrait;
  return html`<section class="portrait1">
    <h2>How you sound</h2>
    <p>${escapeHtml(voice)}</p>
    ${next ? html`<p class="first1"><b>Change this first.</b> ${escapeHtml(next)}</p>` : ''}
    <details>
      <summary>The proof, in your own words</summary>
      ${
        strengths.length
          ? html`<h3>What works</h3>
              <ul class="swaps">
                ${strengths.map(proofView).join('')}
              </ul>`
          : ''
      }${
        repeated.length
          ? html`<h3>What you repeat</h3>
              <ul class="swaps">
                ${repeated.map(portraitHabit).join('')}
              </ul>`
          : ''
      }
      <p class="soft small">The coach writes it again when it has new things of yours to read.</p>
    </details>
  </section>`;
}

// ---------- the habits ----------

const dotsView = ({ recent }) => {
  const count = recent.filter(Boolean).length;
  return html`<span class="dots1" role="img" aria-label="In ${count} of your last ${recent.length} texts"
    >${recent.map((happened) => html`<i class="${happened ? 'on' : ''}"></i>`).join('')}</span
  >`;
};

function habitRow(habit, chosen) {
  const [label, details] = STATE_TEXTS[habit.state];
  const [example] = habit.examples;
  return html`<li>
    <button data-habit="${escapeHtml(habit.habit)}" aria-pressed="${habit.habit === chosen}">
      <span class="top1"><b>${habit.name}</b><em class="${habit.state}">${label}</em></span>
      <span class="ex1">${swapView(example)}</span>
      <span class="top1"><small>${details(habit)}</small>${dotsView(habit)}</span>
    </button>
  </li>`;
}

function paceText() {
  const { before, now } = pace();
  if (now === null) return '';
  const change = before === null ? '' : now < before ? `, and before it was ${before}` : `. Before it was ${before}`;
  return html`<p>In the last two weeks you make <b>${now}</b> mistakes in every 100 words${change}.</p>`;
}

/** chosen: the habit whose cards he is looking at. */
export function habitsView(chosen) {
  const all = habits();
  if (!all.length) return '';
  const rows = (list) =>
    html`<ul class="habits1">
      ${list.map((habit) => habitRow(habit, chosen)).join('')}
    </ul>`;
  return html`<h2>Your habits</h2>
    ${paceText()}
    <p class="soft small">
      Each dot is one of your last texts, the newest on the right, and it is lit if it happened there. A habit closes
      after eight clean texts on three different days. Press one to see its cards.
    </p>
    ${rows(all.slice(0, SHOWN))}${
      all.length > SHOWN
        ? html`<details ${all.slice(SHOWN).some((habit) => habit.habit === chosen) ? 'open' : ''}>
            <summary>The other ${all.length - SHOWN}</summary>
            ${rows(all.slice(SHOWN))}
          </details>`
        : ''
    }`;
}
