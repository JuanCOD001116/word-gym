// His memory of feedback: every card, and what is counted from them. The cards are made in core/feedback-card.js.
import * as Agent from '../agent/index.js';
import { afterReview, canPractise, isDue, isLearnt, reviewOf } from '../core/card-review.js';
import { changesOf } from '../core/feedback-card.js';
import { addDays, today } from '../lib/dates.js';
import { lower } from '../lib/text.js';
import { favouritesOf, isFavourite, starOf } from './favourites.js';
import { state } from './state.js';

const OPEN_STATES = ['open', 'new'];
const FOR_THE_EXAMINER = 5;
const LAST_DAYS = 14;

/** What a round brings: new cards, and the ones that he has practised. */
export function addFeedback({ date, feedback = [], trained = [] }) {
  for (const card of feedback) {
    if (!state.feedback.some((known) => known.id === card.id)) state.feedback.push({ ...card, date });
  }
  for (const answer of trained) {
    const card = state.feedback.find((known) => known.id === answer.id);
    if (card) card.review = afterReview(card, answer, date);
  }
}

// ---------- what repeats ----------

/** From everything that he says and writes, also in the chat. */
export const habits = () => Agent.habitsOf(state.feedback);

export const pace = () => Agent.paceOf(state.feedback, addDays(today(), -LAST_DAYS + 1));

/** So the examiner looks at them again and uses the same names. It is about the past: it never adds a mistake. */
export function habitsForTheExaminer() {
  const open = habits().filter((habit) => OPEN_STATES.includes(habit.state));
  if (!open.length) return '';
  const lines = open
    .slice(0, FOR_THE_EXAMINER)
    .map(({ habit, examples: [example] }) => `${habit}: "${example.said}" for "${example.better}"`);
  return `HIS HABITS, from other days (only to compare; never list them if they are not in this answer): ${lines.join('; ')}\n`;
}

// ---------- to read ----------

const newestFirst = (one, other) =>
  one.date < other.date ? 1 : one.date > other.date ? -1 : one.id < other.id ? 1 : -1;

/** What the detective explained about a wrong answer, with the form of a card: { id, date, from: 'answers', … } */
const explainedAnswers = () =>
  state.attempts
    .filter((attempt) => attempt.why && attempt.date)
    .map(({ id, date, item, ask, given, want, full, why, rule, trick, kind }) => ({
      ...{ id, date, from: 'answers', item, ask, why, rule, trick, kind },
      said: given,
      better: want,
      full,
    }));

const textOf = (card) =>
  lower(
    [card.ask, card.said, card.better, card.item, card.why, card.rule, card.good, card.next]
      .concat(changesOf(card).flatMap((change) => [change.said, change.better, change.why]))
      .filter(Boolean)
      .join(' '),
  );

const hasHabit = (card, habit) => changesOf(card).some((change) => change.kind === habit);

/** place: one of CARD_PLACES, "answers" or nothing for every exercise. The chat only appears if he asks for it. */
export function findFeedback({ place = '', habit = '', search = '', stars = false } = {}) {
  const words = lower(search).split(/\s+/).filter(Boolean);
  return [...state.feedback, ...explainedAnswers()]
    .filter((card) => !stars || isFavourite(starOf.card(card)))
    .filter((card) => (place ? card.from === place : habit || card.from !== 'chat'))
    .filter((card) => !habit || hasHabit(card, habit))
    .filter((card) => !words.length || words.every((word) => textOf(card).includes(word)))
    .sort(newestFirst);
}

/** The places that have something, with how many cards. */
export function placesWithFeedback() {
  const counts = {};
  for (const card of [...state.feedback, ...explainedAnswers()]) counts[card.from] = (counts[card.from] || 0) + 1;
  return counts;
}

// ---------- to practise ----------

const isExercise = (card) => card.from !== 'chat';

const hasStar = (card) => isFavourite(starOf.card(card));

/** The ones that come back today: first what matters to him, and then the habits that are still open. */
export function dueCards() {
  const open = new Set(
    habits()
      .filter((habit) => OPEN_STATES.includes(habit.state))
      .map((habit) => habit.habit),
  );
  const isOpen = (card) => changesOf(card).some((change) => open.has(change.kind));
  return state.feedback
    .filter((card) => isExercise(card) && isDue(card, today()))
    .sort(
      (a, b) =>
        hasStar(b) - hasStar(a) || isOpen(b) - isOpen(a) || reviewOf(a).level - reviewOf(b).level || newestFirst(a, b),
    );
}

/** If nothing comes back today, the ones that he knows less. */
export const cardsToWarmUp = () =>
  state.feedback
    .filter((card) => isExercise(card) && canPractise(card) && !isLearnt(card))
    .sort((a, b) => reviewOf(a).level - reviewOf(b).level || newestFirst(a, b));

export const learntCards = () => state.feedback.filter((card) => canPractise(card) && isLearnt(card));

/** New sentences for the habits that are open. The vault writes them, and each one comes only once. */
export function habitDrills() {
  const rank = habits().map((habit) => habit.habit);
  return state.habitDrills
    .filter(({ id }) => !state.seenExercises[`${id}:pick`])
    .sort((a, b) => rank.indexOf(a.habit) - rank.indexOf(b.habit));
}

// ---------- for the coach ----------

const shortCard = (card) => ({
  ...(isFavourite(starOf.card(card)) && { favourite: true }),
  date: card.date,
  where: card.from,
  question: card.ask?.slice(0, 120),
  he_said: card.said.slice(0, 260),
  sounds_better: (card.better || '').slice(0, 260),
  changes: changesOf(card)
    .slice(0, 5)
    .map(({ said, better, why }) => `"${said}" > "${better}": ${why}`),
  ...(card.why && { why: card.why }),
  ...(card.next && { advice: card.next }),
});

/** The coach reads all of it, also the chat. */
export const feedbackForTheCoach = ({ about = '', habit = '' }) => {
  const cards = [...findFeedback({ habit, search: about }), ...findFeedback({ place: 'chat', habit, search: about })];
  return [...new Map(cards.map((card) => [card.id, card])).values()].sort(newestFirst).slice(0, 8).map(shortCard);
};

export const habitsForTheCoach = () =>
  habits()
    .slice(0, 8)
    .map(({ habit, name, state: how, times, clean, last, examples }) => ({
      ...{ habit, name, state: how, texts_with_it: times, clean_texts_since: clean, last_time: last },
      his_words: examples.map(({ said, better }) => `"${said}" > "${better}"`),
    }));

/** What he marked with a star: it matters to him, and that is not the same as being weak at it. */
export function favouritesForTheCoach() {
  const swaps = ({ said, better }) => `"${said}" > "${better}"`;
  const starred = favouritesOf('card')
    .map((id) => state.feedback.find((card) => card.id === id))
    .filter(Boolean);
  return {
    words: favouritesOf('word').slice(0, 15),
    sentences: favouritesOf('sentence').slice(0, 5),
    corrections: starred
      .slice(0, 6)
      .map((card) => changesOf(card).slice(0, 2).map(swaps).join('; ') || card.said.slice(0, 120)),
  };
}
