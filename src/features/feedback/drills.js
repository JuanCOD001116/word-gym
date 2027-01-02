// The questions of "Say it better". They come from his own sentences, and the last step is to say it again alone.
// A question is { card or habit, tag, draw(box, done) }, and done(result, explanation) gives right, unsure or wrong.
import { rewrittenView, swapView } from './card-view.js';
import { reviewOf } from '../../core/card-review.js';
import { changesOf } from '../../core/feedback-card.js';
import { HABITS } from '../../agent/habits.js';
import { fullSentence } from '../../core/exercises.js';
import { checkRewrite } from '../../core/rewrite-check.js';
import { html } from '../../lib/html.js';
import { shuffle } from '../../lib/random.js';
import { bareText, countWords, escapeHtml, tidy } from '../../lib/text.js';
import { hearSentence, sentenceWithIpa } from '../../ui/pronunciation.js';
import { choiceBox, writtenBox } from '../ten-questions/makers/answer-boxes.js';

const NOTHING = '(nothing)';
const ALONE_FROM = 2; // the level where he says all of it again, without options
const FEWEST_WORDS = 4;
const SMALL = ['capital letter', 'punctuation'];

const habitName = (kind) => HABITS[kind]?.name || 'Your sentence';

/** His sentence with a gap where the change goes. */
function withGap({ said }, change) {
  const at = said.indexOf(change.said);
  const view = (text) => escapeHtml(text.length > 160 ? `…${text.slice(-160).replace(/^\S*\s/, '')}` : text);
  return html`${view(said.slice(0, at))}<b>________</b>${escapeHtml(said.slice(at + change.said.length).slice(0, 160))}`;
}

const bestVersion = (card) =>
  card.better
    ? html`<p><b>All of it, better:</b></p>
        ${sentenceWithIpa(card.better)}${hearSentence(card.better)}`
    : '';

const reasonOf = (card, change) =>
  html`<p>${swapView(change)}</p>
    <p>${escapeHtml(change.why)}</p>
    ${bestVersion(card)}`;

const questionLine = ({ ask }) => (ask ? html`<p class="soft">${escapeHtml(ask)}</p>` : '');

/** Which one sounds right? One of them is what he said. */
function chooseQuestion(card, change) {
  const label = (text) => (text === NOTHING ? 'Nothing: leave it out' : text);
  return choiceBox({
    intro: html`${questionLine(card)}
      <p class="ask">${withGap(card, change)}</p>
      <p class="soft">One of these is what you said. Which one would a native speaker say?</p>`,
    options: shuffle([label(change.better), label(change.said)]),
    answer: label(change.better),
    explain: () => reasonOf(card, change),
  });
}

/** The same place, but now he writes it. */
function writeQuestion(card, change) {
  return writtenBox({
    intro: html`${questionLine(card)}
      <p class="ask">${withGap(card, change)}</p>
      <p class="soft">You said <del>${escapeHtml(change.said)}</del>. What goes there?</p>`,
    check(text) {
      const exact = SMALL.includes(change.kind)
        ? tidy(text) === change.better
        : bareText(text) === bareText(change.better);
      return [exact, (exact ? '' : html`<p>You wrote: ${escapeHtml(text)}</p>`) + reasonOf(card, change)];
    },
  });
}

/** The hardest one: the question again, and his old answer out of sight. */
function sayItAgain(card) {
  const list = (title, changes) =>
    changes.length
      ? html`<p><b>${title}</b></p>
          <ul class="swaps">
            ${changes.map((change) => html`<li>${swapView(change)}</li>`).join('')}
          </ul>`
      : '';
  return (box, done) =>
    writtenBox({
      rows: 4,
      intro: html`<p class="ask">${escapeHtml(card.ask || 'Say this idea again, better.')}</p>
        ${card.ask ? '' : html`<p class="soft">${escapeHtml(card.said)}</p>`}
        <p class="soft">
          You answered this on another day. Answer it again now, as well as you can, in one or two sentences.
        </p>`,
      check(text) {
        if (countWords(text) < FEWEST_WORDS) return ['unsure', '<p>That was too short to see anything.</p>'];
        const { back, used, missing, result } = checkRewrite(card, text);
        return [
          result,
          html`<p>Now: ${escapeHtml(text)}</p>
            ${list('An old mistake is back', back)}${list('You have made these yours', used)}${back.length || used.length ? '' : '<p>You said it in another way, and no old mistake came back.</p>'}${list('You could also use', missing.slice(0, 2))}
            <p><b>The first time you said:</b></p>
            ${rewrittenView(card)}${bestVersion(card)}`,
        ];
      },
    })(box, done);
}

const asResult = (isRight) => (typeof isRight === 'string' ? isRight : isRight ? 'right' : 'wrong');

/** One question about a card. It changes each time that the card comes back, and it gets harder. */
export function questionOfCard(card) {
  const { level, history } = reviewOf(card);
  const changes = changesOf(card).filter((change) => card.said.includes(change.said));
  const worth = changes.filter((change) => !SMALL.includes(change.kind));
  const [list, count] = [worth.length ? worth : changes, history.length];
  const change = list[count % list.length];
  const isAlone = level >= ALONE_FROM && worth.length > 0;
  const draw = isAlone
    ? sayItAgain(card)
    : level === 0 && !SMALL.includes(change.kind)
      ? chooseQuestion(card, change)
      : change.better === NOTHING
        ? chooseQuestion(card, change)
        : writeQuestion(card, change);
  return {
    card,
    kinds: [...new Set((isAlone ? worth : [change]).map(({ kind }) => kind))],
    tag: isAlone ? 'Say it again, alone' : habitName(change.kind),
    draw: (box, done) => draw(box, (isRight, explanation) => done(asResult(isRight), explanation)),
  };
}

/** A new sentence about something that he repeats, so he learns the idea and not the sentence. */
export function questionOfHabit(drill) {
  const draw = choiceBox({
    intro: html`<p class="ask">${escapeHtml(drill.s).replace('{}', '<b>________</b>')}</p>`,
    options: shuffle([drill.a, ...drill.no.map(([option]) => option)]),
    answer: drill.a,
    explain: (isRight, option) =>
      (isRight
        ? ''
        : html`<p>
            <s>${escapeHtml(option)}</s>: ${escapeHtml(drill.no.find(([wrong]) => wrong === option)?.[1] || '')}
          </p>`) + sentenceWithIpa(fullSentence(drill)),
  });
  return {
    drill,
    kinds: [drill.habit],
    tag: `${habitName(drill.habit)}: a new sentence`,
    draw: (box, done) => draw(box, (isRight, explanation) => done(asResult(isRight), explanation)),
  };
}
