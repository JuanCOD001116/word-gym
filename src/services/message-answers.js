// The questions that he answered inside a notification. sw.js leaves the answers here, because it has no key to send them.
import { recordRound } from './outbox.js';
import { dayOf } from '../lib/dates.js';
import { findWord } from '../store/answers.js';

const ANSWERS_CACHE = 'word-gym-answers'; // the same name as in sw.js

const roundOf = ({ item, seen, result, at }) => ({
  date: dayOf(at),
  round: 'A question in a message',
  answers: [{ item, result, mode: 'recognise' }],
  seen: { [seen]: result },
});

/** Adds them to his progress, each one once. Returns how many. */
export async function takeMessageAnswers() {
  if (!('caches' in window)) return 0;
  const cache = await caches.open(ANSWERS_CACHE);
  let count = 0;
  for (const request of await cache.keys()) {
    const saved = await cache.match(request);
    if (!saved || !(await cache.delete(request))) continue; // another window has it
    const answer = await saved.json();
    if (!findWord(answer.item)) continue;
    recordRound(roundOf(answer));
    count++;
  }
  return count;
}
