// Where a word or an expression is inside a longer text, also with another ending: "to turn down" in "I turned her down".
import { IRREGULAR_PAST } from './sentence-check.js';
import { coreOf } from './word-state.js';
import { lower } from '../lib/text.js';

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SOMEBODY = /^(something|someone|somebody|sth|sb)$/;
const OWNER = /^(someone's|one's|your|my)$/;

/** The forms of a verb or of a noun: turn, turns, turned, turning. */
function formsOf(word) {
  const short = word.replace(/e$/, '');
  const forms = [word, `${word}s`, `${word}es`, `${short}ed`, `${short}ing`];
  if (/[^aeiou]y$/.test(word)) forms.push(word.replace(/y$/, 'ies'), word.replace(/y$/, 'ied'));
  if (/[^aeiou][aeiou][^aeiouwxy]$/.test(word)) forms.push(`${word}${word.at(-1)}ed`, `${word}${word.at(-1)}ing`);
  if (IRREGULAR_PAST[word]) forms.push(IRREGULAR_PAST[word]);
  return forms;
}

/** Between the verb and its little word there can be one or two words: "turned the light off". */
const AWAY = "(?:\\s+(?:the\\s+|a\\s+|my\\s+|her\\s+|his\\s+)?[\\w']+)?";

function patternOf(word) {
  const parts = lower(coreOf(word)).split(/\s+/);
  const isPhrasal = word.type === 'phrasal' && parts.length === 2;
  const [first, ...rest] = parts;
  if (SOMEBODY.test(first) || OWNER.test(first)) return null;
  const others = rest
    .filter((part, i) => !(SOMEBODY.test(part) && i === rest.length - 1)) // "to blame someone": the person is outside
    .map((part) =>
      SOMEBODY.test(part) ? "[\\w']+" : OWNER.test(part) ? '(?:my|your|his|her|its|our|their)' : escapeRegExp(part),
    );
  const article = /^(a|an) /i.test(word.item) ? `(?:(?:a|an|the|this|that|his|her|my)\\s+)` : '';
  const start = `${article}(?:${formsOf(first).map(escapeRegExp).join('|')})`;
  return new RegExp(`\\b${start}${isPhrasal ? AWAY : ''}${others.map((part) => `\\s+${part}`).join('')}\\b`, 'i');
}

const patterns = new Map();

/** { start, end } of the first time that it is in the text, or null. */
export function findItem(word, text) {
  if (!patterns.has(word.item)) patterns.set(word.item, patternOf(word));
  const match = patterns.get(word.item)?.exec(text);
  return match ? { start: match.index, end: match.index + match[0].length } : null;
}
