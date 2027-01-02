// Is it the same word with a slip of spelling, or is it another word? "peolple" is people, but "of" is not "to".
import { editDistance } from './text.js';

const SHORT = 3; // letters: between two words so small, one letter is already another word
const LONG = 7;

const sorted = (word) => [...word].sort().join('');

/** Both in small letters. Two letters in the wrong order ("teh") are always a slip. */
export function isMisspelt(typed, want) {
  if (!typed || !want) return false;
  if (typed !== want && sorted(typed) === sorted(want) && typed.length > 2) return true;
  const longest = Math.max(typed.length, want.length);
  if (longest <= SHORT) return false;
  return editDistance(typed, want) <= (longest >= LONG ? 2 : 1);
}

/** "picture" and "pictures": the word is right, and what fails is the -s. */
export const changesOnlyItsEnd = (one, other) =>
  one !== other && [`${one}s`, `${one}es`].includes(other) !== [`${other}s`, `${other}es`].includes(one);
