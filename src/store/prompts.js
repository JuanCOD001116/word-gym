// The next topic to talk or write about: never the same until he has seen them all.
import { localStore } from '../lib/local-store.js';
import { pickOne, randomInt } from '../lib/random.js';

// Not the same question until he has seen them all.
export const nextUnasked = (kind, list) => {
  const asked = localStore.get('asked', {});
  const done = asked[kind] || [];
  const i = list.map((_, i) => i).filter((i) => !done.includes(i));
  const next = i.length ? pickOne(i) : randomInt(0, list.length - 1);
  asked[kind] = [...(i.length ? done : []), next];
  localStore.set('asked', asked);
  return list[next];
};
