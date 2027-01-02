// His wrong answers, with the question and what he wrote, so the coach can explain them.
import { fullSentence, GAP, VERB } from '../core/exercises.js';
import { answerText, rightAnswers } from '../core/ielts-questions.js';
import { newId } from '../lib/ids.js';
import { bankEntry } from './bank.js';

export const attemptToSave = ({ id, item, kind, ask, given, want, full, result }) => ({
  id,
  item,
  kind,
  ask,
  given,
  want,
  ...(full ? { full } : {}),
  result,
});

export const diagnosisToSave = ({ id, cause, confidence, rule_name, rule, trick, why }) => ({
  id,
  cause,
  confidence: confidence || 'medium',
  rule_name: rule_name || '',
  ...(rule && { rule }),
  ...(trick && { trick }),
  why,
});

const withGap = (exercise) => exercise?.s?.replace(GAP, '____').replace('{}', '____') || '';

/** What the question asked, in words, for each kind of exercise. */
const QUESTIONS = {
  meaning: ({ word }) => word.item,
  say: ({ exercise }) => exercise?.s,
  pick: ({ exercise }) => withGap(exercise),
  why: ({ exercise }) => withGap(exercise),
  gap: ({ exercise }) => withGap(exercise),
  turn: ({ exercise }) => `${exercise?.from || ''} > ${withGap(exercise)}`,
  verbs: ({ exercise }) => exercise?.s.replace(VERB, '[$1]'),
  listen: () => 'Write the word that you hear',
  dictate: () => 'Write the sentence that you hear',
  order: ({ word }) => `Put the words in order. Use: ${word.item}`,
  fix: () => 'Repair the capitals, the spelling and the punctuation',
  use: ({ word }) => `Write a sentence with "${word.item}"`,
};

function rightAnswer({ r: word, kind }, { own, use, want }) {
  if (own) return use?.better || '';
  return want || (kind === 'meaning' ? word.meaning : word.item);
}

/** One wrong answer, with everything that helps to understand it. */
export function attemptOf(step, result, details, slips, id) {
  const { r: word, ex: exercise, kind } = step;
  const { picked, given, reasons, own } = details;
  const chosen = picked && (kind === 'meaning' ? picked.meaning : picked.item);
  const reason = reasons?.find(([option]) => option === given)?.[1];
  return {
    id,
    item: word.item,
    kind,
    ask: QUESTIONS[kind]?.({ word, exercise }) || word.meaning,
    given: chosen || given || 'no idea',
    want: rightAnswer(step, details),
    ...(exercise && !own && { full: fullSentence(exercise) }),
    result: result === 'wrong' ? 'wrong' : 'unsure',
    meaning: word.meaning,
    trap: bankEntry(word).trap || word.watch_out || '',
    slips,
    ...(reason && { reason }),
    ...(picked && { mixed: { item: picked.item, meaning: picked.meaning } }),
    fails: (word.history || []).filter(([, how]) => how === 'wrong').length,
  };
}

/** A wrong answer of the ten questions: about one of his words, or a piece of an exam. */
export function attemptOfTen({ r: word, ex, kind, about }, given) {
  if (word) {
    const want = ex && (kind === 'gap' ? ex.s.match(GAP)?.[1].split('/')[0] : ex.a);
    const reasons = ex?.no;
    return attemptOf({ r: word, ex, kind }, 'wrong', { given, want, reasons }, [], newId());
  }
  return about ? { ...about, id: newId(), given: given || 'no idea', result: 'wrong', slips: [] } : null;
}

/** The same for listening and reading, where the answers are not words of his memory. */
export function examAttempts(text, mine, rights, skill) {
  return text.q
    .map((question, i) =>
      rights[i]
        ? null
        : {
            id: newId(),
            item: text.title,
            kind: question.t === 'tfn' ? 'reading-tfn' : skill,
            ask: question.s.replace(/\{.*?\}/, '____'),
            given: mine[i] ? answerText(question, text, mine[i]) : 'no idea',
            want: answerText(question, text, rightAnswers(question)[0]),
            full: skill === 'listening' ? text.lines[question.line][1] : question.why || '',
            result: 'wrong',
            slips: [],
          },
    )
    .filter(Boolean);
}
