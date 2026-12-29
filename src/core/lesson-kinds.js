// Which lesson each thing belongs to: every lesson has its own count. The vault has the same rules (services/content.py).
import { slug } from '../lib/text.js';

const LISTS = { headings: 'headings', words: 'summary', people: 'headings' };

/** A reading is of one kind: by its length, or by the question of the exam that only it has. */
export function kindOfText(text) {
  if (text.long) return 'long';
  const special = Object.keys(LISTS).find((name) => text.lists?.[name]);
  if (special) return LISTS[special];
  return text.q.some((question) => question.yn) ? 'opinions' : 'short';
}

const ENDINGS = { '/t/': 't', '/d/': 'd', '/ɪd/': 'id' };
export const kindOfEnding = (sound) => ENDINGS[sound.e] || 'sentences';

/** { "ship-sheep": the pairs with that difference } */
export function pairGroups(pairs) {
  const byTip = new Map();
  for (const pair of pairs) byTip.set(pair.tip, [...(byTip.get(pair.tip) || []), pair]);
  return Object.fromEntries([...byTip.values()].map((group) => [slug(`${group[0].a} ${group[0].b}`), group]));
}
