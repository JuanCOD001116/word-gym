// Which of his words belong to each section of his notes.
import { STATE_SCORE, stateOf } from '../core/word-state.js';
import { normalize } from '../lib/text.js';
import { state } from './state.js';

export const isOnShelf = (word, shelf) =>
  shelf.topics.includes(word.topic) || (!!word.source && shelf.sources.includes(word.source));

export const shelfWords = (shelf) => [...state.words, ...state.waitingWords].filter((word) => isOnShelf(word, shelf));

export const shelfById = (id) => state.shelves.find((shelf) => shelf.id === id);

export const shelfGroups = () => [...new Set(state.shelves.map((shelf) => shelf.group))];

export const shelfScore = (shelf) => {
  const words = state.words.filter((word) => word.history.length && isOnShelf(word, shelf));
  return words.length
    ? Math.round(words.reduce((total, word) => total + STATE_SCORE[stateOf(word)], 0) / words.length)
    : null;
};

export const savedItems = () =>
  new Set(
    [
      ...state.sentences.flatMap((sentence) => sentence.pieces || []),
      ...[...state.words, ...state.waitingWords]
        .filter(
          (word) =>
            word.seen_in ||
            word.source === '01-Inbox/Words-to-learn.md' ||
            /Words-to-learn|app/.test(word.source || ''),
        )
        .map((word) => word.item),
    ].map(normalize),
  );
