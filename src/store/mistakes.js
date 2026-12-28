// His mistakes, counted.
import { addDays, today } from '../lib/dates.js';
import { countWords, lower } from '../lib/text.js';
import { state } from './state.js';

const PLACES = {
  'app writing': 'Writing desk',
  'app speaking': 'Speaking',
  'app coach': 'Talking to the coach',
};

/** Where he wrote it. The old texts do not say the exercise: their length does. */
function exerciseNameOf({ where = 'app', exercise, text = '' }) {
  if (where && where !== 'app') return PLACES[where] || 'With your tutor';
  return exercise || (countWords(text) > 3 ? 'Whole sentences' : 'Short answers');
}

/** "spelling: weather" and "spelling: which" are the same rule. */
const ruleName = (rule) =>
  rule.replace(/^spelling: .*/i, 'spelling').replace(/^verb or word form: .*/i, 'form of the word');

const EXAMPLES = 3;

/** Counts by a name, keeping what belongs to each one: { spelling: [error, error] } */
function groupBy(list, nameOf) {
  const groups = {};
  for (const one of list) (groups[nameOf(one)] ??= []).push(one);
  return Object.values(groups);
}

const mostFirst = (list) => list.sort((a, b) => b.times - a.times);

const ruleSummary = (errors) => ({
  rule: ruleName(errors[0].rule),
  times: errors.length,
  examples: errors
    .slice(-EXAMPLES)
    .reverse()
    .map(({ wrong, right, date }) => ({ wrote: wrong, right, date })),
});

const kindSummary = (errors) => ({
  kind: errors[0].kind,
  times: errors.length,
  rules: mostFirst(groupBy(errors, (error) => lower(ruleName(error.rule))).map(ruleSummary)),
});

/**
 * How many mistakes he makes when he writes, by kind, by rule and by exercise. It is arithmetic, so it is exact.
 * days: 1 is only today. exercise and kind: only the ones that have this text in their name.
 */
export function countMistakes({ days = 7, exercise = '', kind = '' } = {}) {
  const from = addDays(today(), 1 - days);
  const has = (text, part) => lower(text || '').includes(lower(part));
  const isWanted = (error) => !kind || has(error.kind, kind) || has(error.rule, kind);
  const texts = state.writings
    .filter((text) => text.date >= from && (!exercise || has(exerciseNameOf(text), exercise)))
    .map((text) => ({
      exercise: exerciseNameOf(text),
      isClean: !text.errors?.length,
      errors: (text.errors || []).filter(isWanted).map((error) => ({ ...error, date: text.date })),
    }));
  const errors = texts.flatMap((text) => text.errors);
  return {
    from,
    texts: texts.length,
    clean: texts.filter((text) => text.isClean).length,
    mistakes: errors.length,
    kinds: mostFirst(groupBy(errors, (error) => error.kind).map(kindSummary)),
    exercises: groupBy(texts, (text) => text.exercise)
      .map((group) => ({
        exercise: group[0].exercise,
        texts: group.length,
        mistakes: group.reduce((sum, text) => sum + text.errors.length, 0),
      }))
      .sort((a, b) => b.mistakes - a.mistakes),
  };
}

/** The exercises of fixing a sentence, with how many he did well: they are in the sessions. */
export const sentencesFixed = (days) => {
  const marks = state.sessions.filter(
    (mark) =>
      mark.date >= addDays(today(), 1 - days) &&
      ((mark.skill === 'use of English' && /capitals and punctuation/.test(mark.topic || '')) || mark.sentences),
  );
  return {
    right: marks.reduce((total, mark) => total + (mark.correct || 0), 0),
    total: marks.reduce((total, mark) => total + (mark.total || 0), 0),
  };
};
