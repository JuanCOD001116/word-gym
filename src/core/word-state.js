// A word of his: how well he knows it, how it is said and what kind of thing it is.
import { today } from '../lib/dates.js';
import { lower, normalize, plain } from '../lib/text.js';

export const stateOf = (word) => {
  const results = (word.history || []).slice(-5).map((entry) => entry[1]);
  if (!results.length) return 'new';
  const wrong = results.filter((result) => result === 'wrong').length;
  if (word.level <= 2 && (results.at(-1) === 'wrong' || wrong >= 3)) return 'not clear';
  if (results.at(-1) !== 'right' || wrong) return 'struggling';
  return word.level >= 5 ? 'mastered' : 'getting there';
};

export const URGENCY = { 'not clear': 1, struggling: 0.8, new: 0.6, 'getting there': 0.4, mastered: 0.1 };

export const STATE_SCORE = { 'not clear': 0, new: 0, struggling: 25, 'getting there': 60, mastered: 100 };

export const spokenForm = (word) =>
  word.item
    .replace(/\(.*?\)/g, '')
    .replace(/\+ .*/, '')
    .replace(/\s\/\s/g, ' or ')
    .replace(/\.\.\./g, ' ')
    .trim();

export const coreOf = (word) => word.item.replace(/^(to|a|an|the) /i, '').trim();

export const isTypable = (word) => plain(word) && !isGrammar(word) && coreOf(word).split(' ').length <= 6;

// X would also be a right answer for r, so it is never a trap.
export const isSameMeaning = (word, other) =>
  (word.also || []).some((answer) => normalize(answer.answer) === normalize(other.item));

export const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const isGrammar = (word) => ['grammar', 'concept'].includes(word.type);

export const daysLate = (word) => Math.min(10, Math.max(0, (new Date(today()) - new Date(word.next)) / 864e5));

export const wasAskedToday = (word) => (word.history || []).at(-1)?.[0] === today();

export const STATE_LABELS = {
  mastered: ['s-mastered', 'Mastered'],
  'getting there': ['s-getting', 'Getting there'],
  struggling: ['s-hard', 'Hard'],
  'not clear': ['s-hard', 'Hard'],
  new: ['', 'New'],
};

export const TUTOR_SAYS = 'break-down my saved list';

export const stemOfItem = (word) => {
  const first =
    lower(coreOf(word))
      .replace(/\b(something|someone|somebody|one's|your)\b/g, '')
      .trim()
      .split(/\s+/)
      .sort((a, b) => b.length - a.length)[0] || '';
  return first.length > 5 ? first.slice(0, -2) : first.length > 4 ? first.slice(0, -1) : first;
};

export const isStructure = (word) => (isGrammar(word) && word.type !== 'concept') || word.type === 'connector';
