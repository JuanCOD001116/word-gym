// What he marks with a star to find it again: words, sentences and corrections. The same stars on all his devices.
import { localStore } from '../lib/local-store.js';
import { lower, normalize } from '../lib/text.js';
import { state } from './state.js';

/** The name of each thing. */
export const starOf = {
  card: ({ id }) => `card:${id}`,
  word: ({ item }) => `word:${normalize(item)}`,
  sentence: ({ text }) => `sentence:${lower(text)}`,
};

export const isFavourite = (name) => !!state.favourites[name]?.[1];

/** stars: { name: [moment, 1 or 0] }. The newest mark wins, so an old device never undoes a new one. */
export function addStars(stars = {}) {
  for (const [name, mark] of Object.entries(stars)) {
    if (!state.favourites[name] || state.favourites[name][0] < mark[0]) state.favourites[name] = mark;
  }
}

/** Puts the star or takes it off. Returns if it is there now. */
export function toggleStar(name) {
  const mark = [new Date().toISOString(), isFavourite(name) ? 0 : 1];
  state.favourites[name] = mark;
  state.starsUnsaved[name] = mark;
  if (!state.isDemo) localStore.set('starsOut', state.starsUnsaved);
  return !!mark[1];
}

/** The names with a star of one kind, the newest first: ["scarce"]. */
export const favouritesOf = (kind) =>
  Object.entries(state.favourites)
    .filter(([name, mark]) => mark[1] && name.startsWith(`${kind}:`))
    .sort(([, one], [, other]) => (one[0] < other[0] ? 1 : -1))
    .map(([name]) => name.slice(kind.length + 1));

/** The ones that go with the next round, or null. */
export function takeStars() {
  const stars = state.starsUnsaved;
  if (!Object.keys(stars).length) return null;
  state.starsUnsaved = {};
  localStore.del('starsOut');
  return stars;
}
