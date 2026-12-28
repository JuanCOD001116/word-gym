// What he used to fail and does not fail any more, with his own answers. This is what shows that he learns.
import { addDays, daysSince, today } from '../lib/dates.js';
import { state } from './state.js';

const DAYS_BETWEEN = 5; // less is still memory of the same week
const RIGHT_IN_A_ROW = 2;

/** A word that he failed days ago, and that he now says without help. */
function changeOfWord(word) {
  const wrong = word.history.filter((entry) => entry[1] === 'wrong');
  const lately = word.history.slice(-RIGHT_IN_A_ROW);
  const isRightNow = lately.length === RIGHT_IN_A_ROW && lately.every((entry) => entry[1] === 'right');
  if (!wrong.length || !isRightNow) return null;
  const [then] = wrong[0];
  const [now] = word.history.at(-1);
  if (addDays(then, DAYS_BETWEEN) > now) return null;
  return { word, times: wrong.length, then, now, ago: daysSince(then) };
}

/** The best stories first: more mistakes before, and longer ago. */
export const wordsOvercome = () =>
  state.words
    .map(changeOfWord)
    .filter(Boolean)
    .sort((a, b) => b.times - a.times || b.ago - a.ago);

/** Of the answers of one round, the word with the best story. */
export const overcomeIn = (items) =>
  wordsOvercome().find(({ word, now }) => now === today() && items.includes(word.item)) || null;

const CLEAN_DAYS = 7;
const OFTEN = 3;

/** Rules that he used to break when he wrote, and has not broken for a week in which he has written. */
export function rulesOvercome() {
  const limit = addDays(today(), -CLEAN_DAYS);
  const recent = state.writings.filter((text) => text.date > limit);
  if (recent.length < OFTEN) return [];
  const rules = {};
  for (const text of state.writings) {
    for (const { rule } of text.errors || []) {
      rules[rule] ??= { rule, times: 0, last: '' };
      rules[rule].times++;
      if (text.date > rules[rule].last) rules[rule].last = text.date;
    }
  }
  return Object.values(rules)
    .filter(({ times, last }) => times >= OFTEN && last <= limit)
    .map((rule) => ({ ...rule, ago: daysSince(rule.last) }))
    .sort((a, b) => b.times - a.times);
}
