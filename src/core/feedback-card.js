// A card of feedback: one thing that he said or wrote, how it sounds better, and why.
// Every agent that corrects him makes the same card, so his screen, the coach and the exercises read only one memory.
import { validErrors } from './sentence-check.js';
import { newId } from '../lib/ids.js';
import { bareText, countWords, tidy } from '../lib/text.js';

/** Right English that a native speaker would not say like that. The names are the same in the vault (domain/feedback.py). */
export const NATURAL_KINDS = [
  'from Spanish',
  'word partners',
  'too long',
  'too simple',
  'too formal',
  'too informal',
  'linking ideas',
  'vague words',
];

/** Where a card comes from. The chat trains the coach, but it is not an exercise. */
export const CARD_PLACES = {
  speaking: ['Speaking', 'chat'],
  writing: ['Writing', 'pen'],
  sentence: ['Your sentences', 'puzzle'],
  plan: ['Essay plans', 'branch'],
  chat: ['Coach chat', 'heart'],
};

const MOST_NATURAL = 4;
const MOST_FIXES = 14;
const LONGEST = { ask: 300, text: 1600, better: 2000, piece: 200, why: 300, advice: 400 };

const cut = (text, most) => tidy(String(text ?? '')).slice(0, most);

/** Half of its words, or more, are already in his mistakes. The same rule is in the vault. */
function isExplained(piece, errors) {
  const inside = errors.filter((error) => piece.includes(error.wrong));
  const count = inside.reduce((sum, error) => sum + countWords(error.wrong), 0);
  return count * 2 >= countWords(piece) || errors.some((error) => error.wrong.includes(piece));
}

/** Only what he really said, when the other way is really different and no mistake explains it already. */
export function validNatural(list, text, errors = []) {
  return (list || [])
    .map((one) => ({
      said: cut(one?.said, LONGEST.piece),
      better: cut(one?.better, LONGEST.piece),
      why: cut(one?.why, LONGEST.why),
      kind: NATURAL_KINDS.includes(one?.kind) ? one.kind : 'word partners',
    }))
    .filter(({ said, better, why }, i, all) => {
      const isReal = said && better && why && text.includes(said) && bareText(said) !== bareText(better);
      return isReal && !isExplained(said, errors) && all.findIndex((other) => other.said === said) === i;
    })
    .slice(0, MOST_NATURAL);
}

const withContent = (fields) =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => (Array.isArray(value) ? value.length : value)));

/**
 * from     one of CARD_PLACES
 * ask      the question that he was answering
 * errors   his mistakes: { wrong, right, rule, kind, why }
 * natural  what is right but sounds strange: { said, better, why, kind }
 * good, next, band, sounds: what the examiner said about the whole practice. Only the first card of a practice has them
 * Returns null if he did not say anything.
 */
export function feedbackCard({ from, ask, text, better, errors = [], natural = [], good, next, band, sounds = [] }) {
  const said = cut(text, LONGEST.text);
  if (!said) return null;
  const fixes = validErrors(errors, said).slice(0, MOST_FIXES);
  const best = cut(better, LONGEST.better);
  return withContent({
    id: newId(),
    from,
    ask: cut(ask, LONGEST.ask),
    said,
    better: bareText(best) === bareText(said) ? '' : best,
    fixes,
    natural: validNatural(natural, said, fixes),
    good: cut(good, LONGEST.advice),
    next: cut(next, LONGEST.advice),
    band,
    sounds: sounds.map(({ word, heard, tip }) => ({ word: cut(word, 60), heard: cut(heard, 60), tip: cut(tip, 200) })),
  });
}

/** The cards of one practice: an answer is a card, and the advice about all of them goes with the first one. */
export function cardsOfPractice(from, answers, advice = {}) {
  const cards = answers.map((answer) => feedbackCard({ from, ...answer })).filter(Boolean);
  const [first] = cards;
  if (!first) return [];
  const { good, next, band, sounds } = feedbackCard({ from, text: first.said, ...advice });
  Object.assign(first, withContent({ good, next, band, sounds: sounds || [] }));
  return cards;
}

/** Everything that changes in a card: [{ said, better, why, kind, isWrong }]. First what is wrong, then what sounds strange. */
export const changesOf = ({ fixes = [], natural = [] }) => [
  ...fixes.map(({ wrong, right, why, rule, kind }) => ({
    said: wrong,
    better: right,
    why: why || rule,
    kind,
    isWrong: true,
  })),
  ...natural,
];

/** His sentence cut in pieces, to draw each change where it happens: 'text' or { said, better }. */
export function piecesOf(card) {
  const { said } = card;
  const places = changesOf(card)
    .map((change) => ({ ...change, at: said.indexOf(change.said) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at || b.said.length - a.said.length);
  const pieces = [];
  let end = 0;
  for (const change of places) {
    if (change.at < end) continue; // two agents looked at the same words: the first one stays
    pieces.push(said.slice(end, change.at), change);
    end = change.at + change.said.length;
  }
  return [...pieces, said.slice(end)].filter(Boolean);
}
