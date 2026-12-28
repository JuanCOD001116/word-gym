// His list of things to learn. The app explains them later, and GitHub keeps them.
import { queueRound } from './outbox.js';
import { today } from '../lib/dates.js';
import { lower, tidy } from '../lib/text.js';
import { state } from '../store/state.js';

export const isOnList = (text) => state.savedWords.some((saved) => lower(tidy(saved)) === lower(tidy(text)));

/** Returns false if it was already there. Whoever calls it sends it, now or later. */
export function addToList(text) {
  if (isOnList(text)) return false;
  queueRound({ date: today(), round: 'word saved', answers: [], wanted: [text] });
  state.savedWords.push(text);
  return true;
}
