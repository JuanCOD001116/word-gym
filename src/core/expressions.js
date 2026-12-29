// The expressions of a text: "switch (it) on" is one thing, also when another word is in the middle.
import { pieceOf } from './shared-text.js';

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isInside = (offset, { start, end }) => offset >= start && offset <= end;

/** Where it is, each time: [{ start, end, pieces }]. What is in parentheses is in the middle, and it is not a piece. */
export function placesOf(text, written) {
  const parts = written.split(/[()]/); // the odd ones were in parentheses
  const source = parts.map((part) => `(${escapeRegExp(part)})`).join('');
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${source}(?![\\p{L}\\p{N}])`, 'giu');
  return [...text.matchAll(pattern)].map((match) => {
    let at = match.index;
    const pieces = [];
    parts.forEach((part, i) => {
      const inside = match[i + 1].trim();
      const start = at + match[i + 1].indexOf(inside);
      if (inside && i % 2 === 0) pieces.push({ start, end: start + inside.length });
      at += part.length;
    });
    return { start: match.index, end: at, pieces };
  });
}

/** The expression of the list that has that letter, or null. If there are two, the longest one. */
export function expressionAt(text, offset, expressions = []) {
  const found = expressions.flatMap((expression) =>
    placesOf(text, expression.in)
      .filter(({ pieces }) => pieces.some((piece) => isInside(offset, piece)))
      .map((place) => ({ expression, ...place })),
  );
  const sizeOf = ({ pieces }) => pieces.reduce((sum, { start, end }) => sum + end - start, 0);
  return found.sort((a, b) => sizeOf(b) - sizeOf(a))[0] || null;
}

/** The word that has the letter of that position: { start, end }, or null. */
export function wordAt(text, offset) {
  const match = [...text.matchAll(/[\p{L}\p{N}](?:[\p{L}\p{N}'’-]*[\p{L}\p{N}])?/gu)].find((one) =>
    isInside(offset, { start: one.index, end: one.index + one[0].length }),
  );
  return match ? { start: match.index, end: match.index + match[0].length } : null;
}

/** A full stop ends a sentence, but not in "Dr. Muir", in "3.5" or in “Really?” she said. */
const END = /(?<!\b(?:Mrs?|Ms|Dr|Prof|St|vs|e\.g|i\.e|[A-Z]))[.?!…]+["”’)]*\s+(?!\p{Ll})/gu;

/** The sentence around that position, without the quotes that open or close there: { start, end }. */
export function sentenceAt(text, offset) {
  const ends = [0, ...[...text.matchAll(END)].map((match) => match.index + match[0].length), text.length];
  const i = Math.max(
    1,
    ends.findIndex((end) => end > offset),
  ); // -1 is after the last letter
  const [from, to] = offset >= text.length ? ends.slice(-2) : [ends[i - 1], ends[i]];
  const start = from + text.slice(from, to).match(/^[\s"“]*/)[0].length;
  const clean = text.slice(start, to).trimEnd();
  return { start, end: start + (clean.includes('“') ? clean : clean.replace(/["”]+$/, '')).length };
}

/** Some words of a sentence, from one to another: what he has picked. { sentence, words, from, to, start, end, text } */
export function pickWords(sentence, from, to) {
  const words = sentence.split(' ');
  const text = pieceOf(words, from, to);
  const start = sentence.indexOf(text, words.slice(0, from).join(' ').length);
  return { sentence, words, from, to, start, end: start + text.length, text };
}

/** What he has picked in a paragraph, with one touch (a position) or with a selection (two). Null if there are no words. */
export function pickFrom(paragraph, start, end = start) {
  const first = start === end ? wordAt(paragraph, start) : { start, end };
  if (!first || !/\p{L}/u.test(paragraph.slice(first.start, first.end))) return null;
  const begin = first.start + paragraph.slice(first.start).search(/\S/);
  const sentence = sentenceAt(paragraph, begin);
  const last = Math.max(sentence.end, sentenceAt(paragraph, first.end - 1).end);
  const countTo = (offset) => paragraph.slice(sentence.start, offset).split(/\s+/).length - 1;
  const text = paragraph.slice(sentence.start, last).replace(/\s+/g, ' ');
  const from = Math.max(0, countTo(begin));
  const to = Math.max(from, countTo(sentence.start + paragraph.slice(sentence.start, first.end).trimEnd().length));
  const picked = pickWords(text, from, to);
  return picked.text ? picked : null;
}
