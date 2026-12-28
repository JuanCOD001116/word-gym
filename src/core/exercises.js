// The exercises: how they are written in the bank, which kinds exist and which ones are well made.
import { coreOf } from './word-state.js';
import { countWords, lettersOnly, lower, plain, tidy } from '../lib/text.js';

/** Hides the item inside its own example. */
export function gapOf(word) {
  if (!word.example || !plain(word)) return null;
  const parts = coreOf(word)
    .replace(/ (something|someone)$/, '')
    .split(' ');
  if (!parts[0]) return null;
  const firstWord = parts[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stem = firstWord.length > 3 ? firstWord.replace(/(e|y)$/, '') : firstWord;
  const rest = parts
    .slice(1)
    .map((part) =>
      /^(something|someone)$/.test(part)
        ? '\\S+'
        : /^(someone's|one's|your)$/.test(part)
          ? "[\\w']+"
          : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    )
    .join('\\s+');
  const match = word.example.match(new RegExp(`\\b(${stem}[a-z]{0,4}${rest ? `\\s+${rest}` : ''})(?![a-z])`, 'i'));
  if (!match) return null;
  return {
    before: word.example.slice(0, match.index),
    answer: match[1],
    after: word.example.slice(match.index + match[1].length),
  };
}

export const ANSWER_MODE = {
  meaning: 'recognise',
  choose: 'recognise',
  pick: 'recognise',
  say: 'recognise',
  why: 'recognise',
  gap: 'recall',
  turn: 'recall',
  verbs: 'recall',
  recall: 'recall',
  listen: 'recall',
  order: 'recall',
  use: 'use',
};

export const exerciseId = (exercise) => {
  let hash = 2166136261;
  for (const byte of new TextEncoder().encode(
    `${exercise.k}|${exercise.s}|${exercise.from || ''}|${exercise.a || ''}`,
  )) {
    hash = Math.imul(hash ^ byte, 16777619) >>> 0;
  }
  return hash.toString(36);
};

export const GAP = /\{([^{}|]*)(?:\|([^{}]*))?\}/;

export const VERB = /\[([^[\]|]+)\|([^[\]|]+)\]/g;

export const fullSentence = (exercise) =>
  exercise.k === 'v'
    ? exercise.s.replace(VERB, (_, base, forms) => forms.split('/')[0])
    : exercise.k === 'c'
      ? exercise.s.includes('{}') && !exercise.s.endsWith('? {}')
        ? exercise.s.replace('{}', () => exercise.a)
        : ''
      : exercise.k === 'q'
        ? ''
        : exercise.s.replace(GAP, (_, answer) => answer.split('/')[0]);

// The kinds that prove he knows the word.
export const TEST_KINDS = [
  'meaning',
  'choose',
  'say',
  'pick',
  'order',
  'gap',
  'recall',
  'listen',
  'turn',
  'verbs',
  'why',
  'use',
];

export const canBeRepaired = (text) =>
  /^[A-Z][A-Za-z0-9' ,-]*[.?]$/.test(text) &&
  (text.match(/,/g) || []).length <= 1 &&
  countWords(text) >= 4 &&
  countWords(text) <= 15;

// After a mistake, the word comes back in another sentence.
export const RETRY_KINDS = {
  meaning: ['choose', 'say', 'pick', 'order'],
  choose: ['meaning', 'say', 'pick', 'order'],
  say: ['say', 'choose', 'gap'],
  pick: ['pick', 'order', 'gap'],
  why: ['pick', 'gap'],
  order: ['order', 'gap'],
  gap: ['gap'],
  turn: ['turn', 'gap', 'pick'],
  verbs: ['verbs', 'pick', 'gap'],
  recall: ['gap', 'recall'],
  listen: ['listen'],
  dictate: ['dictate'],
  fix: ['fix'],
  use: ['use', 'turn', 'gap'],
};

export const isSentenceTask = (step) =>
  step.kind === 'fix' || step.kind === 'dictate' || (step.kind === 'verbs' && !step.r.history?.length);

export const BANK_KIND = { gap: 's', rephrase: 'r', choose: 'c', verbs: 'v' };

export const PLAY_KIND = { s: 'gap', r: 'turn', c: 'pick', v: 'verbs' };

const clueFor = (base, ans, sentence) => {
  const wordsOf = (text) => lettersOnly(text).split(' ').filter(Boolean);
  const out = wordsOf(sentence.replace('____', ' '));
  const answerWords = wordsOf(ans);
  const pieces = base
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .filter(
      (piece) =>
        !(wordsOf(piece).every((one) => out.includes(one)) && !wordsOf(piece).some((one) => answerWords.includes(one))),
    );
  return wordsOf(pieces.join(' ')).join(' ') === answerWords.join(' ') ? '' : pieces.join(', ');
};

export function buildExercise(data) {
  const type = BANK_KIND[data.kind];
  const clean = (value) => tidy(String(value || ''));
  const sentence = clean(data.sentence);
  const answer = clean(data.answer);
  const base = clueFor(clean(data.base), clean(data.answer), clean(data.sentence));
  const exercise = { k: type, l: Math.min(4, Math.max(1, data.level | 0)) };
  const no = /[{}|/[\]]/;
  if (type === 'v') {
    Object.assign(exercise, { s: sentence, why: clean(data.why) });
    if (![...sentence.matchAll(VERB)].length || !exercise.why) throw 0;
  } else {
    if (sentence.split('____').length !== 2 || no.test(sentence + answer + base) || !answer) throw 0;
    if (type === 'c') {
      exercise.s = sentence.replace('____', '{}');
      exercise.a = answer;
      exercise.no = data.wrong.slice(0, 3).map((option) => [clean(option.text), clean(option.why)]);
      if (new Set([answer, ...exercise.no.map((pair) => pair[0])]).size < 4 || exercise.no.some((pair) => !pair[1])) {
        throw 0;
      }
    } else {
      const more = data.other
        .map(clean)
        .filter((text) => text && !no.test(text) && lower(text) !== lower(answer))
        .slice(0, 3);
      exercise.s = sentence.replace('____', () => `{${[answer, ...more].join('/')}${base ? `|${base}` : ''}}`);
      if (type === 'r') {
        exercise.from = clean(data.first);
        if (countWords(exercise.from) < 3) throw 0;
      }
    }
  }
  const text = fullSentence(exercise);
  if (text && (countWords(text) < 4 || countWords(text) > 40 || !/^[^a-z].*[.?!"']$/.test(text))) throw 0;
  return exercise;
}

export const EXERCISE_NAMES = {
  fix: 'Fix the sentence',
  verbs: 'Fix the sentence',
  dictate: 'Dictation',
  order: 'Put in order',
  gap: 'Fill the gap',
  turn: 'Say it another way',
  use: 'Your own sentence',
  recall: 'Remember the word',
  listen: 'Write what you hear',
};
