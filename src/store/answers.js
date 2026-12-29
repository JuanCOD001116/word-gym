// If an answer is right, and which other words of his are also valid.
import { isSameWord } from '../core/same-word.js';
import { inflectLike } from '../core/sentence-check.js';
import { coreOf, isSameMeaning } from '../core/word-state.js';
import { addDays, today } from '../lib/dates.js';
import { shuffle } from '../lib/random.js';
import { editDistance, lettersOnly, lower, normalize } from '../lib/text.js';
import { knownWords } from './bank.js';
import { state } from './state.js';

const HOLD_DAYS = 3;

export const isOnHold = (word) =>
  state.pendingAnswers.some(
    (pending) => normalize(pending.item) === normalize(word.item) && addDays(pending.date, HOLD_DAYS) >= today(),
  );

/** The word of his vocabulary, also if it is written in another form: "switched on" finds "to switch on". */
export function findWord(item) {
  const all = [...state.words, ...state.waitingWords];
  const name = normalize(item);
  return all.find((word) => normalize(word.item) === name) || all.find((word) => isSameWord(word.item, item));
}

// Another valid answer: {a, fits} or null. fits=false: the meaning is right, but not the grammar of this sentence.
export function otherAnswers(word, typed, gap) {
  if (gap && gap.x && !gap.x.own) {
    // a new sentence: the other answer has to take the form of the target
    const near1 = (want) => {
      const check = checkAnswer(typed, want);
      return check === 'right' ? 2 : check === 'unsure' ? 1 : 0;
    };
    return (
      (word.also || [])
        .map((other) => {
          const form = inflectLike(other.answer, gap, word);
          const points = near1(form) || (other.gap && lower(coreOf(word)) === lower(gap.answer) ? near1(other.gap) : 0);
          const inBase = near1(other.answer);
          return points
            ? { a: other, fits: true, good: near1(form) ? form : other.gap, n: points + 3 }
            : inBase
              ? { a: other, fits: false, form: true, good: form, n: inBase }
              : null;
        })
        .filter(Boolean)
        .sort((one, other) => other.n - one.n)[0] || null
    );
  }
  const list = [
    ...(word.also || []),
    ...[...state.words, ...state.waitingWords]
      .filter((synonym) => synonym !== word && synonym.meaning === word.meaning && !isSameMeaning(word, synonym))
      .map((synonym) => ({ answer: synonym.item, cefr: synonym.cefr, gap: '', note: '' })),
  ];
  const near = (want) => {
    const check = checkAnswer(typed, want);
    return check === 'right' ? 2 : check === 'unsure' ? 1 : 0;
  };
  const best = list
    .map((candidate) => {
      const base = near(candidate.answer);
      return gap
        ? candidate.gap && near(candidate.gap)
          ? { a: candidate, fits: true, good: candidate.gap, n: near(candidate.gap) }
          : base
            ? { a: candidate, fits: false, form: !!candidate.gap, good: candidate.gap || candidate.answer, n: base }
            : null
        : base
          ? { a: candidate, fits: true, good: candidate.answer.replace(/^(to|a|an|the) /i, ''), n: base }
          : null;
    })
    .filter(Boolean)
    .sort((one, other) => other.n - one.n || other.fits - one.fits);
  return best[0] || null;
}

export const distractors = (word, read) => {
  const all = [...state.words, ...state.waitingWords].filter(
    (item) =>
      normalize(item.item) !== normalize(word.item) &&
      item.meaning !== word.meaning &&
      !isSameMeaning(word, item) &&
      !isSameMeaning(item, word),
  );
  const near = shuffle(all.filter((item) => item.type === word.type && item.topic !== word.topic));
  const same = shuffle(all.filter((item) => item.type === word.type && item.topic === word.topic));
  const out = [];
  for (const item of [...same.slice(0, 1), ...near, ...shuffle(all)]) {
    if (!out.some((chosen) => read(chosen) === read(item)) && read(item) !== read(word)) out.push(item);
    if (out.length === 3) break;
  }
  return out;
};

export function checkAnswer(given, want, strict) {
  const strip = (text) => lettersOnly(text).replace(/^(to|a|an|the) /, '');
  const mine = strip(given);
  let right = strip(want);
  if (/^be /.test(right) && !/^be /.test(mine)) right = right.slice(3); // "keen on" is enough for "to be keen on"
  if (!mine) return 'wrong';
  if (mine === right) return 'right';
  if (right.length < 5 || editDistance(mine, right) !== 1) return 'wrong'; // one letter away: a slip, unless it is another word that exists (lose, loose)
  const mineWords = mine.split(' ');
  const rightWords = right.split(' ');
  const i = mineWords.findIndex((word, i) => word !== rightWords[i]);
  return (mineWords.length === rightWords.length &&
    (strict || mineWords[i].length > 3) &&
    knownWords().has(mineWords[i])) ||
    (mineWords.length !== rightWords.length && strict)
    ? 'wrong'
    : 'unsure';
}
