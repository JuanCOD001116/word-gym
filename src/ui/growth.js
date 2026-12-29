// How much of a section he has done, and the new batch that arrives when he reaches 80%. The vault counts it.
import { html } from '../lib/html.js';
import { escapeHtml } from '../lib/text.js';
import { state } from '../store/state.js';

const AIM = 0.8; // the same as in the vault (domain/growth.py)
const SHOWN = 6; // names of the last batch

const barOf = ({ total, done }) =>
  html`<div class="bar"><i style="width:${Math.round((done / total) * 100)}%"></i><u></u></div>`;

const statusOf = ({ total, done, order }) => `${done} of ${total} done${order ? '. New ones are being written' : ''}`;

const lessonRow = ([name, section]) =>
  html`<button class="lesson1" data-lesson="${escapeHtml(name)}">
    <span>${escapeHtml(section.title)}</span
    ><small class="${section.order ? 'grown' : 'soft'}">${statusOf(section)}</small>
    ${barOf(section)}
  </button>`;

/** The lessons whose name starts like that ("numbers", "listening"), each one with its own bar. Nothing before it is counted. */
export function lessonsList(...kinds) {
  const isOne = (name) => kinds.some((kind) => name === kind || name.startsWith(`${kind} `));
  const rows = Object.entries(state.growth).filter(([name]) => isOne(name));
  if (!rows.length) return '';
  return html`<details class="lessons1">
    <summary>Lesson by lesson (${rows.length})</summary>
    <p class="soft small">Each one has its own count. At 80% of one, new material is written for that one.</p>
    ${rows.map(lessonRow).join('')}
  </details>`;
}

const listOf = (names) =>
  names.slice(0, SHOWN).map(escapeHtml).join(', ') + (names.length > SHOWN ? ` and ${names.length - SHOWN} more` : '');

function newsText({ total, done, order, closed }) {
  if (closed) return 'This one does not grow by itself.';
  if (order) {
    const { new: fresh = 0, similar = 0 } = order;
    return `You reached 80%, so a new batch is on its way: ${fresh} new and ${similar} like the ones that you did.`;
  }
  const left = Math.max(1, Math.ceil(total * AIM) - done);
  return `A new batch is written when you reach 80%: ${left} more to go.`;
}

/** The bar of a section, with what came in the last batch. */
export function growthBox(name) {
  const section = state.growth[name];
  if (!section?.total) return '';
  const { total, done, last } = section;
  return html`<div class="growth">
    <p><b>${done} of ${total} done</b></p>
    ${barOf(section)}
    <p class="soft small">${newsText(section)}</p>
    ${last?.new.length ? html`<p class="small"><b>New:</b> ${listOf(last.new)}.</p>` : ''}
    ${last?.similar.length ? html`<p class="small"><b>The same, in other situations:</b> ${listOf(last.similar)}.</p>` : ''}
  </div>`;
}

/** Says that a text is a cousin of one that he has done. */
export const cousinOf = ({ like }) => (like ? ` Like “${escapeHtml(like)}”.` : '');
