// A lock of the story: five of his own mistakes. The ones that he repeats most when he writes, and the words that beat him.
import { canBeRepaired, fullSentence } from '../core/exercises.js';
import { tensesOf } from '../core/verb-tenses.js';
import { STATE_SCORE, stateOf } from '../core/word-state.js';
import { addDays, today } from '../lib/dates.js';
import { shuffle } from '../lib/random.js';
import { capitalize } from '../lib/text.js';
import { isOnHold } from './answers.js';
import { exercisesOf, lastSeen } from './bank.js';
import { countMistakes } from './mistakes.js';
import { byUrgency } from './selection.js';
import { state } from './state.js';

export const MISTAKES_IN_A_LOCK = 5;
const MOST_RULES = 3; // the other ones are words
const DAYS = 30;

/** Which sentences can train a rule of his list. The first one that fits; without any, the rule cannot be a lock. */
const SENTENCES_FOR = [
  [/^capital I$/i, (text) => / I('|\b)/.test(text)],
  [/comma/i, (text) => text.includes(',')],
  [/question mark|full stop/i, (text) => /[?.]$/.test(text)],
  [/capital/i, () => true],
  [/^spelling/i, (text) => text.length > 30],
];

const timesText = (times) => (times === 1 ? 'once' : `${times} times`);

/** Words that he knows, first the ones that he has not seen lately. */
const practisedWords = () =>
  shuffle(state.words.filter((word) => word.history.length && word.type !== 'concept' && !isOnHold(word)));

function findSentence(words, used, isGood) {
  const all = words.flatMap((word) => exercisesOf(word).map((exercise) => ({ word, exercise })));
  const good = all.filter(({ exercise }) => !used.has(exercise.id) && isGood(exercise));
  return good.find(({ exercise }) => !lastSeen(exercise.id)) || good[0];
}

/** A sentence with a tense that he fails, to put its verbs in the right form. */
const isWithTense = (rule) => (exercise) =>
  exercise.k === 'v' && tensesOf(exercise).some((tense) => rule.includes(tense));

function ruleLock({ kind, rule, times }, words, used) {
  const label = `${capitalize(rule)}, ${timesText(times)}`;
  const isVerb = kind === 'verb tense';
  const fits = SENTENCES_FOR.find(([pattern]) => pattern.test(rule))?.[1];
  if (!isVerb && !fits) return null;
  const found = isVerb
    ? findSentence(words, used, isWithTense(rule)) || findSentence(words, used, ({ k: type }) => type === 'v')
    : findSentence(words, used, (exercise) => {
        const text = exercise.k === 's' ? fullSentence(exercise) : '';
        return canBeRepaired(text) && fits(text);
      });
  if (!found) return null;
  used.add(found.exercise.id);
  return { label, step: { r: found.word, kind: isVerb ? 'verbs' : 'fix', x: found.exercise.id, l: 2 } };
}

const failsOf = (word) =>
  word.history.filter((entry) => entry[1] === 'wrong' && entry[0] >= addDays(today(), -DAYS)).length;

/** The label never says which word it is: that would open the lock. */
const wordLock = (word) => ({
  label: failsOf(word) ? `Something that beat you ${timesText(failsOf(word))}` : 'Something that is not yours yet',
  step: { r: word, kinds: ['gap', 'turn', 'pick', 'recall', 'choose'] },
});

/** Five mistakes: { label, step }. Less than five if he has just started. */
export function chooseLocks() {
  const words = practisedWords();
  const used = new Set();
  const rules = countMistakes({ days: DAYS })
    .kinds.flatMap(({ kind, rules: list }) => list.map((rule) => ({ kind, ...rule })))
    .sort((a, b) => b.times - a.times)
    .map((rule) => ruleLock(rule, words, used))
    .filter(Boolean)
    .slice(0, MOST_RULES);
  const inRules = new Set(rules.map(({ step }) => step.r));
  const hardest = byUrgency(words)
    .filter((word) => !inRules.has(word))
    .sort((a, b) => failsOf(b) - failsOf(a) || STATE_SCORE[stateOf(a)] - STATE_SCORE[stateOf(b)]);
  return [...rules, ...hardest.map(wordLock)].slice(0, MISTAKES_IN_A_LOCK);
}
