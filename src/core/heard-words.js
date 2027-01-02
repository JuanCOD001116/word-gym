// A sentence that he heard, against the real one: which words reached him, in their order.
import { bareText } from '../lib/text.js';

const bare = (word) => bareText(word).replace(/[^a-z0-9]/g, '');

/** The real sentence, word by word: [{ word, isHeard }]. */
export function heardWords(given, want) {
  const his = given.split(/\s+/).map(bare).filter(Boolean);
  const words = want.split(/\s+/).filter(Boolean);
  const real = words.map(bare);
  const longest = Array.from({ length: his.length + 1 }, () => Array(real.length + 1).fill(0));
  for (let i = his.length - 1; i >= 0; i--) {
    for (let j = real.length - 1; j >= 0; j--) {
      longest[i][j] = his[i] === real[j] ? longest[i + 1][j + 1] + 1 : Math.max(longest[i + 1][j], longest[i][j + 1]);
    }
  }
  const heard = new Set();
  for (let i = 0, j = 0; i < his.length && j < real.length;) {
    if (his[i] === real[j] && longest[i][j] === longest[i + 1][j + 1] + 1) {
      heard.add(j);
      i++;
      j++;
    } else if (longest[i + 1][j] >= longest[i][j + 1]) i++;
    else j++;
  }
  return words.map((word, j) => ({ word, isHeard: heard.has(j) }));
}
