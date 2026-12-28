// What another app shares, cleaned: the words are what he wants, and the link and the quotes are not.

const LINK = /https?:\/\/\S+/g;
const QUOTES = /^["“”'‘’«»\s]+|["“”'‘’«»\s]+$/g;

export const LONGEST_SAVED = 300; // the vault keeps this much

/** { text, isOnlyLink }. A video or a post shares only its address, and then there are no words to take. */
export function readShared({ title = '', text = '', url = '' } = {}) {
  const words = text.replace(LINK, ' ').replace(/\s+/g, ' ').replace(QUOTES, '');
  const hasLink = !!url || LINK.test(text);
  LINK.lastIndex = 0;
  if (words) return { text: words, isOnlyLink: false };
  return hasLink ? { text: '', isOnlyLink: true } : { text: title.trim(), isOnlyLink: false };
}

/** The words between two of them, without the comma or the full stop at the ends. */
export const pieceOf = (words, from, to) =>
  words
    .slice(from, to + 1)
    .join(' ')
    .replace(/^[^\p{L}\p{N}$£€]+|[^\p{L}\p{N}%)]+$/gu, '');
