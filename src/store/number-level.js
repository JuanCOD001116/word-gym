// Which numbers to ask and how fast.
import { NUMBER_NAMES, NUMBER_QUESTIONS, NUMBER_SETS } from '../core/number-drills.js';
import { localStore } from '../lib/local-store.js';
import { shortId } from '../lib/text.js';
import { freshFirst, noteSeen } from './seen.js';
import { state } from './state.js';
import { needOf } from './weak-points.js';

/** Any kind of number, but more often the ones that he fails. */
const pickNumberKind = (level, last) => {
  const kinds = NUMBER_SETS[level - 1]
    .filter((kind) => kind !== last)
    .map((kind) => [needOf('listening', NUMBER_NAMES[kind]) ** 2 + 0.05, kind]);
  let left = Math.random() * kinds.reduce((a, b) => a + b[0], 0);
  return (kinds.find(([weight]) => (left -= weight) <= 0) || kinds[0])[1];
};

/** The vault makes the same id (services/content.py). */
const idOf = (frame) => shortId(frame.s || frame);

/**
 * One question, with a sentence or a name that he has not heard. only: one kind. last: the kind of the question before.
 * mark(isRight) remembers it.
 */
export function nextNumber({ level, only, last }) {
  const kind = only || pickNumberKind(level, last);
  const [frame] = freshFirst(state.numberFrames[kind], kind, idOf);
  return {
    ...NUMBER_QUESTIONS[kind](level, frame),
    kind,
    mark: (isRight) => noteSeen(idOf(frame), kind, isRight ? 'right' : 'wrong'),
  };
}

/** The speed goes up and down with each answer. Hearing it slowly helps less. */
export function adjustNumbersLevel(isRight, wasSlow) {
  const change = isRight ? (wasSlow ? 0.05 : 0.15) : -0.2;
  state.numbersLevel = Math.max(1, Math.min(4, state.numbersLevel + change));
  localStore.set('numL', state.numbersLevel);
}
