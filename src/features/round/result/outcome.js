// What an answer means, before showing or saving anything.
import { EXERCISE_NAMES, fullSentence, isSentenceTask, VERB } from '../../../core/exercises.js';
import { tenseOf } from '../../../core/verb-tenses.js';
import { CEFR } from '../../../core/word-state.js';
import { attemptOf } from '../../../store/attempts.js';
import { state } from '../../../store/state.js';

export const newId = () => `${new Date().toISOString().replace(/\D/g, '')}-${Math.random().toString(36).slice(2, 6)}`;

/** How many levels the first word is above the second one. null if one of them has no level. */
const levelsAbove = (his, wanted) =>
  his.cefr && wanted.cefr ? CEFR.indexOf(his.cefr) - CEFR.indexOf(wanted.cefr) : null;

/** What this answer says about a part of a skill: his ear, or each tense of the sentence. */
function partsMeasured(step, result, lostVerbs) {
  if (step.kind === 'dictate') return [['listening', 'dictation', result !== 'wrong']];
  if (step.kind === 'listen') return [['listening', 'single words', result !== 'wrong']];
  if (step.kind !== 'verbs' || !step.ex) return null;
  return [...step.ex.s.matchAll(VERB)].map(([, verb, form], i) => [
    'sentences',
    tenseOf(verb, form),
    !lostVerbs.includes(i),
  ]);
}

/** Is it something that the coach should know? Not if it waits, if it is practice or if another word was also right. */
function isMistake({ result, errors, alt, isWaiting, isOtherValid, isPractice }) {
  if (result === 'right' || isWaiting || isOtherValid || isPractice) return false;
  return result === 'wrong' || errors.length > 0 || !!alt;
}

/**
 * result   right, unsure (small mistakes or a hint) or wrong
 * details  what the question knows: given, want, form (his mistakes), alt (another word that is also valid), why...
 */
export function readOutcome(step, result, details) {
  const { given = '', want, form, alt, helped } = details;
  const { practice: isPractice, exam: isExam } = state.activity;
  const isOtherValid = !!alt?.fits && !step.goal; // the word of the lesson comes back at the end
  const errors = form?.errors || [];
  const outcome = {
    step,
    word: step.r,
    result: alt && !isOtherValid ? 'unsure' : result,
    details,
    given,
    want,
    form,
    alt,
    errors,
    isPractice,
    isWaiting: !!details.wait && !step.again && !isPractice && !isExam,
    isOtherValid,
    isSentence: isSentenceTask(step),
    levelsUp: isOtherValid ? levelsAbove(alt.a, step.r) : null,
    sentence: step.ex ? fullSentence(step.ex) : '',
    raised: '', // "up" or "new" when the word that he used goes up too
  };
  if (form && EXERCISE_NAMES[step.kind]) form.exercise = EXERCISE_NAMES[step.kind];
  outcome.isPerfect = isOtherValid || (outcome.result === 'right' && !errors.length && !helped);
  outcome.measured = partsMeasured(step, outcome.result, details.lost || []);
  outcome.log = isMistake(outcome) ? attemptOf(step, outcome.result, details, errors, newId()) : null; // for the coach
  return outcome;
}
