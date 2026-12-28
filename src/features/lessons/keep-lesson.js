// What stays in his memory after a lesson: the words, how they work, the examples as exercises and the whole sentence.
import { today } from '../../lib/dates.js';
import { recordRound } from '../../services/outbox.js';
import { findWord } from '../../store/answers.js';
import { state } from '../../store/state.js';

const explanationOf = ({ r: word, form, use, slips, near }, item) => ({
  item,
  form,
  use,
  slips,
  near,
  also: word.also,
  parts: word.parts,
  collocations: word.collocations,
  watch_out: word.watch_out,
});

const sentenceOf = ({ clean, said, idea, tone, when, skeleton, fixed }, pieces) => ({
  text: clean,
  said,
  idea,
  tone,
  when,
  skeleton,
  fixed,
  pieces: pieces.map((piece) => piece.r.item),
});

function roundOf(lesson, pieces, { isKnown, isFromList }) {
  const isSentence = lesson.kind === 'sentence';
  const round = {
    date: today(),
    round: 'words explained',
    answers: [],
    learned: [],
    explain: [],
    bank: [],
    wake: [],
    unwanted: isFromList ? [lesson.said] : [],
    ...(isSentence && { sentences_kept: [sentenceOf(lesson, pieces)] }),
  };
  for (const piece of pieces) {
    const known = findWord(piece.r.item);
    const item = known?.item || piece.r.item;
    if (!known) round.learned.push({ ...piece.r, project: undefined, seen_in: isSentence ? lesson.clean : '' });
    else if (state.waitingWords.includes(known)) round.wake.push(item);
    round.explain.push(explanationOf(piece, item));
    round.bank.push(...piece.ex.map(({ by: _by, ...exercise }) => ({ item, ex: exercise })));
    if (isKnown) round.answers.push({ item, result: 'right', mode: 'recognise' });
  }
  return round;
}

/**
 * pieces: the ones that he wants. Returns the words as they are in his memory now.
 * isKnown: he already knows it. minutes: what he spent on it. isFromList: it leaves the list of things to learn.
 */
export function keepLesson(lesson, pieces, { isKnown = false, isFromList = true, minutes = 0 } = {}) {
  recordRound({ ...roundOf(lesson, pieces, { isKnown, isFromList }), ...(minutes && { minutes }) });
  return pieces.map((piece) => findWord(piece.r.item)).filter(Boolean);
}
