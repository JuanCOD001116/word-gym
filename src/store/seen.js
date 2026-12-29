// What he has already seen: exercises, topics to talk or write about, and sounds. It travels to his other devices, and the
// vault counts with it how much of each section he has done.
import { today } from '../lib/dates.js';
import { localStore } from '../lib/local-store.js';
import { shuffle } from '../lib/random.js';
import { state } from './state.js';

/** result: "right", "unsure" or "wrong". */
export function noteSeen(id, kind, result) {
  const key = `${id}:${kind}`;
  state.seenExercises[key] = [today(), result[0]];
  state.seenUnsaved[key] = result;
  if (!state.isDemo) localStore.set('seenOut', state.seenUnsaved);
}

/** The ones that he has not seen, then what he failed, and then the oldest. */
export function freshFirst(list, kind, idOf) {
  const order = (thing) => {
    const [day, result] = state.seenExercises[`${idOf(thing)}:${kind}`] || [''];
    return day && (result === 'r' ? '2' : '1') + day;
  };
  return shuffle(list)
    .map((thing) => [order(thing), thing])
    .sort(([one], [other]) => (one < other ? -1 : one > other ? 1 : 0))
    .map(([, thing]) => thing);
}
