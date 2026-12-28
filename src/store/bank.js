// The bank of exercises: what there is for each word and what he has already seen.
import { exerciseId, fullSentence, gapOf } from '../core/exercises.js';
import { today } from '../lib/dates.js';
import { localStore } from '../lib/local-store.js';
import { countWords, normalize } from '../lib/text.js';
import { state } from './state.js';

export function addToBank(line) {
  if (line.guide) {
    state.guides[line.guide] = line;
    return;
  }
  const entry = (state.bank[normalize(line.item)] ??= { ex: [] });
  for (const key of ['form', 'use', 'trap', 'slips', 'near']) if (line[key]) entry[key] = line[key];
  for (const exercise of line.ex || []) {
    const id = exerciseId(exercise);
    if (!entry.ex.some((saved) => saved.id === id)) entry.ex.push({ ...exercise, id });
  }
  state.bankVersion++;
  state.lexicon = null;
}

export const bankEntry = (word) => state.bank[normalize(word.item)] || {};

const exerciseCache = new WeakMap();

/** The bank, plus the sentence of his notes. */
export function exercisesOf(word) {
  const cached = exerciseCache.get(word);
  if (cached && cached.v === state.bankVersion) return cached.l;
  const gap = gapOf(word);
  const text = word.example || '';
  const words = countWords(text);
  const own =
    text && !/[{}[\]|]| [/>] /.test(text) && words >= 4 && words <= 20
      ? [
          {
            k: 's',
            l: 1,
            s: gap ? `${gap.before}{${gap.answer}}${gap.after}` : text,
            own: 1,
            ...(words >= 5 && words <= 11 && !/["“]/.test(text) ? { o: 1 } : {}),
          },
        ].map((exercise) => ({ ...exercise, id: exerciseId(exercise) }))
      : [];
  const all = [...(bankEntry(word).ex || []), ...own];
  exerciseCache.set(word, { v: state.bankVersion, l: all });
  return all;
}

export const knownWords = () =>
  (state.lexicon ||= new Set(
    [...state.words, ...state.waitingWords]
      .flatMap((item) => [item.item, item.example || '', item.meaning])
      .concat(Object.values(state.bank).flatMap((saved) => saved.ex.map((exercise) => fullSentence(exercise))))
      .join(' ')
      .toLowerCase()
      .replace(/[’]/g, "'")
      .match(/[a-z']+/g) || [],
  ));

export const markSeen = (step, res) => {
  if (!step.x) return;
  const key = `${step.x}:${step.kind}`;
  state.seenExercises[key] = [today(), res[0]];
  state.seenUnsaved[key] = res;
  if (!state.isDemo) localStore.set('seenOut', state.seenUnsaved);
};

export const lastSeen = (id) =>
  ['gap', 'order', 'dictate', 'fix', 'turn', 'verbs', 'pick', 'why', 'say']
    .map((key) => state.seenExercises[`${id}:${key}`]?.[0])
    .filter(Boolean)
    .sort()
    .at(-1);
