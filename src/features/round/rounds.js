// What goes in each kind of round: words he has met (list), new words (cards) and whole sentences (sentences).
import * as Agent from '../../agent/index.js';
import { isStructure, isTypable, stateOf, wasAskedToday } from '../../core/word-state.js';
import { today } from '../../lib/dates.js';
import { shuffle } from '../../lib/random.js';
import { capitalize, slug } from '../../lib/text.js';
import { canSpeak } from '../../services/speech.js';
import { isOnHold } from '../../store/answers.js';
import { exercisesOf } from '../../store/bank.js';
import { byUrgency, dueWords, failedBefore, newWords, sentenceTasks } from '../../store/selection.js';
import { state } from '../../store/state.js';

const wordsHeHasMet = () => state.words.filter((word) => word.history.length && !isOnHold(word));
const dictations = (n) => (canSpeak ? sentenceTasks(n, 'dictate') : []);
const isForTheLab = (word) => isStructure(word) && exercisesOf(word).length > 1;

const ROUNDS = {
  today() {
    const due = byUrgency(dueWords().filter((word) => word.history.length)).slice(0, 8);
    const early = wordsHeHasMet().filter((word) => word.next > today() && !wasAskedToday(word));
    const list = [...due, ...shuffle(early).slice(0, 1)];
    return {
      title: "Today's round",
      list,
      cards: newWords(Math.max(Agent.newOfTen(state.words, today()), 9 - list.length)),
      sentences: [...sentenceTasks(1), ...dictations(1)],
    };
  },

  new: () => ({ title: 'New words', cards: newWords(6) }),

  weak: () => ({
    title: 'Hard ones',
    list: byUrgency(wordsHeHasMet().filter((word) => ['not clear', 'struggling'].includes(stateOf(word)))).slice(0, 12),
  }),

  /** Without help on the way: he has already met them, and they won. */
  revenge: () => ({ title: 'Revenge', list: byUrgency(failedBefore()).slice(0, 5) }),

  listen: () => ({
    title: 'Listen and write',
    list: shuffle(byUrgency(wordsHeHasMet().filter(isTypable)).slice(0, 24)).slice(0, 5),
    kinds: ['listen'],
    sentences: dictations(5),
  }),

  write: () => ({ title: 'Repair shop', sentences: sentenceTasks(8) }),

  lab() {
    const list = byUrgency(wordsHeHasMet().filter(isForTheLab)).slice(0, 7);
    return {
      title: 'Grammar lab',
      list,
      cards: newWords(Math.max(2, 10 - list.length), isForTheLab),
      kinds: ['order', 'turn', 'pick', 'why', 'gap', 'verbs', 'use'],
    };
  },

  /** A round made for him: only the words that pass the filter f, and the sentences in more. */
  set({ title, f: filter, n = 10, kinds = null, news = 0, more }) {
    const candidates = wordsHeHasMet().filter(filter);
    let list = shuffle(byUrgency(candidates).slice(0, Math.ceil(n * 1.6))).slice(0, n);
    if (news) list = list.slice(0, n - news);
    const cards = newWords(Math.max(Math.min(3, n), n - list.length), filter);
    if (list.length + cards.length < 4 && !more) list = candidates;
    return {
      title,
      list,
      cards,
      kinds,
      sentences: (more || []).flatMap((group) => sentenceTasks(group.n, group.kind, filter)),
    };
  },

  test(topic) {
    const ready = wordsHeHasMet().filter((word) => exercisesOf(word).length > 1);
    return {
      title: topic === 'sunday' ? 'Sunday language' : 'No-help test',
      list: shuffle(byUrgency(ready).slice(0, 30)).slice(0, 12),
      exam: true,
    };
  },

  check: () => ({ title: 'What do I know?', list: shuffle(state.waitingWords).slice(0, 12) }),

  topic(topic) {
    const isOfTopic = (word) => slug(word.topic || 'other') === topic;
    const list = byUrgency(wordsHeHasMet().filter(isOfTopic)).slice(0, 8);
    const example = [...state.words, ...state.waitingWords].find(isOfTopic);
    return {
      title: capitalize(example?.topic || 'Topic'),
      list,
      cards: newWords(Math.max(2, 10 - list.length), isOfTopic),
    };
  },
};

/** The content of a round. How hard each exercise is depends on push, the difficulty that he chose. */
export function planRound(mode, topic, push) {
  const open = state.activity;
  state.activity = { push, heat: 0 };
  const plan = ROUNDS[mode]?.(topic) || {};
  state.activity = open;
  return { title: '', list: [], cards: [], sentences: [], kinds: null, exam: false, ...plan };
}

/** Where each sentence goes, so the round has variety. */
const placeOfSentence = {
  write: (_i, end) => end,
  listen: (i, end) => Math.min(end, i * 2 + 1),
  other: (i, end) => Math.min(end, 4 + i * 5),
};

export function stepsOf(mode, { list, cards, sentences, kinds }) {
  const steps = shuffle(
    list.map((word) =>
      mode === 'check' ? { r: word, kind: 'meaning', first: true, idk: true } : { r: word, ...(kinds && { kinds }) },
    ),
  );
  // a new word is shown first, and asked three questions later
  cards.forEach((word, i) => {
    const place = Math.min(steps.length, i * 3);
    steps.splice(place, 0, { r: word, kind: 'card' });
    steps.splice(Math.min(steps.length, place + 3), 0, {
      r: word,
      first: true,
      ...(kinds && mode !== 'listen' && { kinds }),
    });
  });
  const placeOf = placeOfSentence[mode] || placeOfSentence.other;
  sentences.forEach((sentence, i) => steps.splice(placeOf(i, steps.length), 0, sentence));
  return steps;
}
