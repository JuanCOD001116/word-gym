// When a card of feedback comes back to be practised. The vault has the same rules (domain/feedback.py), and the same table of tests.
import { addDays } from '../lib/dates.js';

/** Days until it comes back, by level. After the last one, it is his: it does not come back any more. */
export const DAYS_BY_LEVEL = [1, 3, 7, 16, 35];
const MOST_HISTORY = 12;

const firstReview = (card) => ({ level: 0, next: addDays(card.date, DAYS_BY_LEVEL[0]), history: [] });

export const reviewOf = (card) => card.review || firstReview(card);

/** Is there something in it that he can practise? */
export const canPractise = (card) => !!(card.fixes?.length || card.natural?.length);

export const isLearnt = (card) => reviewOf(card).level >= DAYS_BY_LEVEL.length;

export const isDue = (card, date) => canPractise(card) && !isLearnt(card) && reviewOf(card).next <= date;

/** result: right, unsure or wrong. at: the moment of the answer, so the same one never counts twice. */
export function afterReview(card, { result, at }, date) {
  const review = reviewOf(card);
  if (review.history.some(([, , moment]) => moment === at)) return review;
  const level = { right: review.level + 1, unsure: review.level, wrong: 0 }[result];
  const days = DAYS_BY_LEVEL[Math.min(level, DAYS_BY_LEVEL.length - 1)];
  return {
    level,
    next: addDays(date, days),
    history: [...review.history, [date, result, at]].slice(-MOST_HISTORY),
  };
}
