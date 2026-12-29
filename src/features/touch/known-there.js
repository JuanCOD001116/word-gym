// What the app knows about the words that he picked without asking the AI.
import { expressionAt } from '../../core/expressions.js';
import { findItem } from '../../core/find-item.js';
import { coreOf, isGrammar } from '../../core/word-state.js';
import { plain } from '../../lib/text.js';
import { findWord } from '../../store/answers.js';
import { state } from '../../store/state.js';

/** After one of these, a word can be part of a phrasal verb, so the sentence has to be read. */
const PARTICLE =
  /\b(up|down|on|off|in|out|away|back|over|through|round|around|about|along|across|apart|by|for|into|to|with|after|at)\b/i;
const NEAR = 5; // words after the one that he touched

const isLong = (word) => !isGrammar(word) && plain(word) && coreOf(word).includes(' ');

/** An expression of his own that is there: "to turn down" in "she turned it down". */
function hisExpression({ sentence, start, end }) {
  const isThere = (word) => {
    const place = findItem(word, sentence);
    return place && place.start <= start && place.end >= end;
  };
  return [...state.words, ...state.waitingWords].filter(isLong).find(isThere);
}

function hisWord({ text, words, to }) {
  const word = findWord(text) || findWord(`to ${text}`);
  return word && !PARTICLE.test(words.slice(to + 1, to + 1 + NEAR).join(' ')) ? word : null;
}

/** An expression of the text that is already explained, with the places of its pieces in the sentence, or null. */
export function explainedThere({ sentence, start, end }, expressions) {
  const place = expressionAt(sentence, start, expressions);
  return place && end <= place.end ? { ...place.expression, pieces: place.pieces } : null;
}

/** What is explained, or { word } if it is one of his own. If not, null. */
export function knownThere(picked, expressions) {
  const explained = explainedThere(picked, expressions);
  if (explained) return explained;
  const word = hisExpression(picked) || hisWord(picked);
  return word ? { word } : null;
}
