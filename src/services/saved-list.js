// His list of things to learn. The app explains them later, and GitHub keeps them.
import { queueRound } from './outbox.js';
import { isSameWord } from '../core/same-word.js';
import { today } from '../lib/dates.js';
import { lower, tidy } from '../lib/text.js';
import { findWord } from '../store/answers.js';
import { state } from '../store/state.js';

export const isOnList = (text) =>
  state.savedWords.some((saved) => lower(tidy(saved)) === lower(tidy(text)) || isSameWord(saved, text));

/** Where he has it already: "vocabulary", "list", or nothing. */
export const placeOfSaved = (text) => (findWord(text) ? 'vocabulary' : isOnList(text) ? 'list' : '');

/** Returns false if he had it, on the list or in his vocabulary. Whoever calls it sends it, now or later. */
export function addToList(text) {
  if (placeOfSaved(text)) return false;
  queueRound({ date: today(), round: 'word saved', answers: [], wanted: [text] });
  state.savedWords.push(text);
  return true;
}
