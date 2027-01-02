// Who makes the question of each area. A question is:
//   { tag, sub, draw(box, done) }  its name on the screen, the parts of the skill that it measures and how it is drawn
//   r, mode                        if it is about one of his words
//   late, ask, text or blob        if Gemini corrects it at the end
//   about                          what the coach needs to explain a wrong answer: store/attempts.js
//   off()                          what has to stop when he leaves
// used remembers what has already appeared, so nothing is repeated in the same round.
import { isStructure } from '../../../core/word-state.js';
import { makeListening } from './listening.js';
import { makeReading } from './reading.js';
import { makeSentence } from './sentences.js';
import { makeSounds } from './sounds.js';
import { makeSpeaking } from './speaking.js';
import { makeWord } from './words.js';
import { makeWriting } from './writing.js';
import { noteError } from '../../../services/error-log.js';

const MAKERS = {
  listening: makeListening,
  reading: makeReading,
  speaking: makeSpeaking,
  writing: makeWriting,
  sounds: makeSounds,
  sentences: makeSentence,
  grammar: (used) => makeWord('grammar', used),
  words: (used) => makeWord('words', used),
};

const areaOfWord = (word) => (isStructure(word) ? 'grammar' : 'words');
const otherArea = (area) => (area === 'words' ? 'grammar' : 'words');

/** place: an area, or "new words" and "new grammar". Returns null if there is nothing left to ask. */
export async function makeQuestion(place, used) {
  const isNew = place.startsWith('new ');
  const area = isNew ? place.slice('new '.length) : place;
  let question = null;
  try {
    question = isNew ? makeWord(area, used, true) || makeWord(otherArea(area), used, true) : await MAKERS[area](used);
  } catch (error) {
    noteError(error); // a question that fails never stops the round
  }
  const made = question || makeWord('words', used) || makeWord('grammar', used);
  if (!made) return null;
  made.area = made.r ? areaOfWord(made.r) : area;
  return made;
}
