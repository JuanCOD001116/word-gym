// How a tool describes its arguments to the model.
import { tidy } from '../prompts.js';

export const TEXT = (description) => ({ type: 'STRING', description });
export const ONE = (list, description) => ({ type: 'STRING', enum: list, description });
export const form = (properties, required = Object.keys(properties)) => ({ type: 'OBJECT', properties, required });
export const short = (text, length = 160) => tidy(text).slice(0, length);

/** The word with that name. The error is for the model: it says what to do. */
export function mustFind(memory, item) {
  const word = memory.find(item);
  if (!word) throw new Error(`"${item}" is not in his words. Use find_words, or save_word to add it`);
  return word;
}
