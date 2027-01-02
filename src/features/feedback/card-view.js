// One card of feedback: his sentence rewritten in its place, how it sounds better and why.
import { CARD_PLACES, changesOf, piecesOf } from '../../core/feedback-card.js';
import { isLearnt, reviewOf } from '../../core/card-review.js';
import { whenText } from '../../lib/dates.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { starOf } from '../../store/favourites.js';
import { icon } from '../../ui/icons.js';
import { hearSentence, sentenceWithIpa } from '../../ui/pronunciation.js';
import { starButton } from '../../ui/star.js';

/** Also the wrong answers that the coach explained: they are not sentences of his. */
export const PLACES = { ...CARD_PLACES, answers: ['Reading, listening and grammar', 'ear'] };

const LONGEST_TITLE = 64;
const shorten = (text, most) => (text.length > most ? `${text.slice(0, most).replace(/\s+\S*$/, '')}…` : text);

export const dayText = (date) =>
  new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

/** "through the time" crossed out, and "over time" next to it. What was right, but strange, is not crossed out. */
export const swapView = ({ said, better, isWrong }) =>
  html`<del class="${isWrong ? '' : 'strange'}">${escapeHtml(said)}</del>
    <ins>${better === '(nothing)' ? 'leave it out' : escapeHtml(better)}</ins>`;

/** What he said, with each change where it happens. */
export const rewrittenView = (card) =>
  html`<p class="rewritten">
    ${piecesOf(card)
      .map((piece) => (typeof piece === 'string' ? escapeHtml(piece) : swapView(piece)))
      .join('')}
  </p>`;

function titleOf(card) {
  if (card.from === 'answers') {
    return html`<del>${escapeHtml(shorten(card.said, 30))}</del>
      <ins>${escapeHtml(shorten(card.better || '', 30))}</ins>`;
  }
  const [change] = changesOf(card).toSorted((a, b) => isSmall(a) - isSmall(b));
  return change ? swapView(change) : escapeHtml(shorten(card.said, LONGEST_TITLE));
}

/** A capital or a comma is never the title if there is something better to learn. */
const isSmall = ({ kind }) => ['capital letter', 'punctuation', 'spelling'].includes(kind);

const reasonsView = (card) => {
  const changes = changesOf(card);
  return changes.length
    ? html`<h4>What changes, and why</h4>
        <ul class="swaps">
          ${changes
            .map(
              (change, i) =>
                html`<li>
                  ${swapView(change)}
                  <p>${escapeHtml(change.why)}</p>
                  ${change.better.includes(' ') && !isSmall(change) && change.better !== '(nothing)' ? html`<button class="mini1" data-learn="${card.id}|${i}">Save it to learn</button>` : ''}
                </li>`,
            )
            .join('')}
        </ul>`
    : '';
};

const soundsView = ({ sounds = [] }) =>
  sounds.length
    ? html`<h4>Sounds</h4>
        <ul class="swaps">
          ${sounds
            .map(
              ({ word, heard, tip }) =>
                html`<li>
                  <b>${escapeHtml(word)}</b>${heard ? html`, it sounded like “${escapeHtml(heard)}”` : ''}
                  <p>${escapeHtml(tip)}</p>
                </li>`,
            )
            .join('')}
        </ul>`
    : '';

const line = (label, text) => (text ? html`<p><b>${label}</b> ${escapeHtml(text)}</p>` : '');

const adviceOf = ({ good, next, band }) =>
  (band ? html`<p class="soft small">Around band ${band} in that practice.</p>` : '') +
  line('You did well:', good) +
  line('Your next step:', next);

function practiceText(card) {
  const { level, next } = reviewOf(card);
  if (!changesOf(card).length) return 'Nothing to change here.';
  if (isLearnt(card)) return 'You say it well now. It does not come back.';
  return `${level ? `${level} of 5 times right. ` : ''}It comes back ${whenText(next)}.`;
}

const STRANGE = '<p class="soft small">In yellow: it was right, but it can sound better.</p>';

const ownEnglish = (card) =>
  html`<h4>What you said</h4>
    ${rewrittenView(card)}${card.natural?.length ? STRANGE : ''}
    ${
      card.better
        ? html`<h4>How it sounds better</h4>
            <div class="best">${sentenceWithIpa(card.better)}${hearSentence(card.better)}</div>`
        : ''
    }
    ${reasonsView(card)}${soundsView(card)}${adviceOf(card)}
    ${card.from === 'chat' ? '' : html`<p class="soft small">${practiceText(card)}</p>`}`;

const explainedAnswer = (card) =>
  html`<p>
      You answered
      <del>${escapeHtml(card.said)}</del> ${card.better ? html`and it was <ins>${escapeHtml(card.better)}</ins>` : ''}
    </p>
    ${card.full && card.full !== card.better ? html`<p class="soft">${escapeHtml(card.full)}</p>` : ''}
    ${line('Why it happened:', card.why)}${line('The rule:', card.rule)}${line('Next time:', card.trick)}`;

export const cardView = (card) =>
  html`<div class="card1">
    ${starButton(starOf.card(card), changesOf(card)[0]?.said || card.said)}
    <details data-card="${card.id}">
      <summary>
        ${icon(PLACES[card.from]?.[1] || 'star')}
        <span
          ><b>${titleOf(card)}</b
          ><small>${escapeHtml(shorten(card.ask || card.item || PLACES[card.from]?.[0] || '', 90))}</small></span
        >
      </summary>
      <div>
        ${card.ask ? html`<p class="soft">${escapeHtml(card.ask)}</p>` : ''}
        ${card.from === 'answers' ? explainedAnswer(card) : ownEnglish(card)}
        <button class="wide1" data-askcard="${card.id}">Ask the coach about this</button>
      </div>
    </details>
  </div>`;
