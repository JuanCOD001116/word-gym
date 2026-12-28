// Him against him: what he used to fail and does not fail now.
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { overcomeIn, rulesOvercome, wordsOvercome } from '../../store/then-and-now.js';

const MOST = 6;
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
const daysAgo = (days) => (days === 1 ? 'yesterday' : `${days} days ago`);

/** At the end of a round, only if one of these answers has a good story. */
export function overcomeCard(items) {
  const change = overcomeIn(items);
  if (!change) return '';
  return html`<section class="versus">
    <p>
      <b>Then.</b> You failed <b>${escapeHtml(change.word.item)}</b> ${times(change.times)}. It began
      ${daysAgo(change.ago)}.
    </p>
    <p><b>Now.</b> Right, two times in a row.</p>
  </section>`;
}

const line = (name, then, now) =>
  html`<li><b>${escapeHtml(name)}</b><span class="soft">${then}</span><span>${now}</span></li>`;

export function thenAndNow() {
  const words = wordsOvercome();
  const rules = rulesOvercome();
  const lines = [
    ...rules.map((rule) => line(rule.rule, `Broken ${times(rule.times)}`, `Not once in ${rule.ago} days`)),
    ...words.map(({ word, times: failed }) => line(word.item, `Failed ${times(failed)}`, 'Right, two in a row')),
  ];
  return html`<h2>You then, you now</h2>
    ${
      lines.length
        ? html`<ul class="versus-list">
              ${lines.slice(0, MOST).join('')}
            </ul>
            ${lines.length > MOST ? html`<p class="soft small">And ${lines.length - MOST} more.</p>` : ''}`
        : '<p class="soft">Here you will see what you used to fail and do not fail any more. It needs some days of answers.</p>'
    }`;
}
