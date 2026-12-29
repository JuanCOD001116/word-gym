// The kinds of talk and their questions: { ask, secs, prep, say, words, aloud }.
import { liveTalk } from './live-talk.js';
import { nextUnasked } from '../../store/prompts.js';
import { markSound, nextSounds } from '../../store/sounds.js';
import { hardWords } from '../../store/selection.js';
import { state } from '../../store/state.js';

const shortQuestions = () => nextUnasked('part1', state.prompts.part1).q.map((ask) => ({ ask, secs: 40 }));
const newCard = () => nextUnasked('cards', state.prompts.cards);
const longTurn = (card) => ({ ask: `Describe ${card.t}.`, say: card.say, secs: 120, prep: 60 });
const discussion = (card) => card.part3.map((ask) => ({ ask, secs: 60 }));

function threeParts(title, { short, opinions }) {
  const card = newCard();
  return {
    title,
    about:
      'The three parts, as in the exam: questions about you, a topic for two minutes and a discussion. No corrections until the end.',
    questions: [...shortQuestions().slice(0, short), longTurn(card), ...discussion(card).slice(0, opinions)],
  };
}

const TALKS = {
  p1: () => ({
    title: 'Speaking part 1',
    about: 'Four short questions about you. Two or three sentences for each one: an answer, a reason and a detail.',
    questions: shortQuestions(),
  }),
  p2: () => ({
    title: 'Speaking part 2',
    about: 'One topic. You have one minute to prepare it and then you talk for up to two minutes, alone.',
    questions: [longTurn(newCard())],
  }),
  p3: () => ({
    title: 'Speaking part 3',
    about: 'Three questions to give your opinion. Say what you think, why, an example, and what others might say.',
    questions: discussion(newCard()),
  }),
  explain: () => ({
    title: 'Explain anything',
    about:
      'Explain it as if the other person knew nothing about it. If you do not know a word, go around it: that is the skill.',
    questions: [{ ask: `Explain ${nextUnasked('explain', state.prompts.explain)}.`, secs: 90, prep: 20 }],
  }),
  words: (words) => ({
    title: 'Talk with your words',
    about: 'Tell something true about your week and use these words. They go up in your progress if you use them well.',
    questions: [
      {
        ask: 'Talk about something that happened to you, or about your plans.',
        words: (words?.length ? words : hardWords(4)).map((word) => word.item),
        secs: 90,
        prep: 30,
      },
    ],
  }),
  live: liveTalk,
  aloud: () => ({
    title: 'Read it aloud',
    about: 'Read each sentence as if you were telling it to a friend. Hear it first, if you want.',
    questions: nextSounds('aloud', 4).map((sentence) => {
      markSound('aloud', sentence, true);
      return { ask: sentence.s, secs: 20, aloud: sentence.focus };
    }),
  }),
  sunday: () => threeParts('Sunday speaking', { short: 2, opinions: 2 }),
  full: () => threeParts('Full speaking test', { short: 4, opinions: 3 }),
};

export const planTalk = (kind, words) => (TALKS[kind] || TALKS.full)(words);
