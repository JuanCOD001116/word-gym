// From what his finger touched to the whole expression: "«switch» it on" is "to switch on". The code checks that it is there.
import { schemaOf, sections, tidy } from './prompts.js';

const MOST_WORDS_AWAY = 8; // between two pieces of the same expression
const MOST_WORDS_MORE = 3; // "somebody", "to" and "one's" can be in the item and not in the sentence
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** picked: { sentence, start, end }, where start and end are the letters that he marked. */
const withMarks = ({ sentence, start, end }) =>
  `${sentence.slice(0, start)}«${sentence.slice(start, end)}»${sentence.slice(end)}`;

export function finderRequest({ coachText, contract, picked }) {
  const rules = sections(coachText).finder;
  if (!rules || !contract.finder) throw new Error('coach.md and contract.json need "finder"');
  return { system: rules, schema: schemaOf(contract, 'finder'), input: `SENTENCE: ${withMarks(picked)}` };
}

const countWords = (text) => text.split(/\s+/).filter(Boolean).length;
const isLetter = (letter) => !!letter && /[\p{L}\p{N}]/u.test(letter);

/** Where a piece is, each time, only as whole words. */
function placesOf(sentence, piece) {
  const [text, wanted] = [sentence, piece].map((one) => one.toLowerCase().replace(/’/g, "'"));
  const places = [];
  for (let at = text.indexOf(wanted); at >= 0; at = text.indexOf(wanted, at + 1)) {
    const end = at + wanted.length;
    if (!isLetter(text[at - 1]) && !isLetter(text[end])) places.push({ start: at, end });
  }
  return places;
}

/** The pieces in order, as near as possible, and around what he touched. Null if they are not in the sentence like that. */
function locate(pieces, { sentence, start, end }) {
  const all = pieces.map((piece) => placesOf(sentence, piece));
  const options = all[0].map((first) => {
    const places = [first];
    for (const next of all.slice(1)) {
      const last = places.at(-1);
      const place = next.find((one) => one.start >= last.end);
      if (!place || countWords(sentence.slice(last.end, place.start)) > MOST_WORDS_AWAY) return null;
      places.push(place);
    }
    return places;
  });
  const size = (places) => places.at(-1).end - places[0].start;
  return (
    options
      .filter((places) => places && places[0].start < end && places.at(-1).end > start)
      .sort((a, b) => size(a) - size(b))[0] || null
  );
}

/** { item, type, cefr, meaning, pieces: [{ start, end }] }. An error if the answer is not about his sentence. */
export function readFound(raw, picked) {
  const pieces = (raw?.pieces || []).map((piece) => tidy(piece).replace(/^[«"“]+|[»"”.,;:!?]+$/g, '')).filter(Boolean);
  const item = tidy(raw?.item).replace(/[.,;:!]+$/, '');
  const meaning = tidy(raw?.meaning);
  if (!pieces.length || !item || !meaning || /[{}|«»]/.test(item)) throw new Error('the answer is not complete');
  const places = locate(pieces, picked);
  if (!places) throw new Error('that is not in the sentence, or he did not touch it');
  if (countWords(item) > countWords(pieces.join(' ')) + MOST_WORDS_MORE) throw new Error('the item is too long');
  const cefr = LEVELS.includes(raw.cefr) ? raw.cefr : undefined;
  return { item, type: raw.type || 'word', ...(cefr && { cefr }), meaning, pieces: places };
}
