// The next topic to talk or write about: never the same until he has seen them all.
import { shortId } from '../lib/text.js';
import { freshFirst, noteSeen } from './seen.js';

/** How each list is called in what he has seen. The vault uses the same names (services/sections.py). */
const SEEN_AS = { part1: 'talk', cards: 'card', task2: 'essay', task1: 'chart' };

const idOf = (prompt) => shortId(prompt.t || prompt.q || prompt.title || prompt);

export function nextUnasked(name, list) {
  const kind = SEEN_AS[name] || name;
  const [next] = freshFirst(list, kind, idOf);
  noteSeen(idOf(next), kind, 'right');
  return next;
}
