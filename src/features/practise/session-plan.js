// Which activities a session has: from the skills, the words, the level and the minutes that he chose.
import * as Agent from '../../agent/index.js';
import { isStructure, isTypable, stateOf } from '../../core/word-state.js';
import { normalize } from '../../lib/text.js';
import { isGeminiResting } from '../../services/gemini.js';
import { canSpeak } from '../../services/speech.js';
import { isOnHold } from '../../store/answers.js';
import { exercisesOf } from '../../store/bank.js';
import { isOnShelf, savedItems, shelfById } from '../../store/notes.js';
import { state } from '../../store/state.js';
import { weakMap } from '../../store/weak-points.js';

/** [name, icon, label] */
export const SESSION_SKILLS = [
  ['words', 'cards', 'Words'],
  ['grammar', 'branch', 'Grammar'],
  ['sentences', 'wrench', 'Fix sentences'],
  ['listening', 'ear', 'Listening'],
  ['reading', 'book', 'Reading'],
  ['speaking', 'chat', 'Speaking'],
  ['writing', 'pen', 'Writing'],
  ['sounds', 'sound', 'Pronunciation'],
];

const MAX_ROUNDS = 8;
const LONG_ONES = ['reading', 'writing'];

/** The words of the session, by where they come from. */
const FILTERS = {
  all: () => () => true,
  notes({ shelves }) {
    const chosen = shelves.length ? shelves.map(shelfById).filter(Boolean) : state.shelves;
    return (word) => chosen.some((shelf) => isOnShelf(word, shelf));
  },
  hard: () => (word) => ['not clear', 'struggling'].includes(stateOf(word)),
  new: () => (word) => !word.history?.length,
  saved() {
    const saved = savedItems();
    return (word) => saved.has(normalize(word.item));
  },
};

export const filterFor = (spec) => (FILTERS[spec.src] || FILTERS.all)(spec);

/** Every word that can be in the session, also the ones that he has not started. */
export function wordsOf(spec) {
  const isWanted = filterFor(spec);
  return [...state.words, ...state.waitingWords].filter((word) => !isOnHold(word) && isWanted(word));
}

/**
 * One activity of each skill, the n-th time in the session: { k: its name, t: title, m: minutes }.
 * With words of his choice, the activities that can use them go first.
 */
function activityMakers(spec) {
  const words = wordsOf(spec);
  const isOwn = spec.src !== 'all';
  const canCorrect = state.geminiKey || state.isDemo;
  const count = (test) => words.filter(test).length;
  const typable = count(isTypable);
  const hasGrammar = spec.skills.includes('grammar'); // then the structures have their own part
  return {
    words: () =>
      count((word) => !hasGrammar || !isStructure(word)) ? { k: 'words', t: 'Words in new sentences', m: 5 } : null,
    grammar: () =>
      count((word) => isStructure(word) && exercisesOf(word).length)
        ? { k: 'grammar', t: 'Grammar and structures', m: 6 }
        : null,
    sentences: () => ({ k: 'sentences', t: 'Fix the sentences', m: 4 }),
    listening(round) {
      if (!canSpeak && !state.listenings.length) return null;
      if (!(isOwn && typable) && round % 2 === 0) return { k: 'audio', t: 'IELTS listening', m: 6 };
      return canSpeak ? { k: 'dictation', t: 'Listen and write', m: 5 } : null;
    },
    reading(round) {
      const canWriteOne = isOwn && canCorrect && !isGeminiResting() && words.length > 2;
      return canWriteOne && round % 2 === 0
        ? { k: 'mytext', t: 'A text with these words', m: 7 }
        : { k: 'text', t: 'IELTS reading', m: 15 };
    },
    speaking: (round) =>
      (isOwn && typable > 1) || round % 2 === 0
        ? { k: 'talk', t: 'Talk with these words', m: 4 }
        : { k: 'talk-p2', t: 'Speaking, your weakest part', m: 6 },
    writing: () => ({ k: 'desk', t: 'One good paragraph', m: 12 }),
    sounds: () =>
      canSpeak && state.soundsLab.pairs.length ? { k: 'sounds', t: 'Sounds, stress and linking', m: 4 } : null,
  };
}

/** The same activity for the second time says "round 2". */
function withRounds(activities) {
  const times = {};
  return activities.map((activity) => {
    times[activity.k] = (times[activity.k] || 0) + 1;
    const round = times[activity.k];
    return round > 1 ? { ...activity, t: `${activity.t}, round ${round}` } : activity;
  });
}

/** From everything: the time goes where he needs it. */
function planByNeed({ skills, min: minutes }, makers) {
  const areas = weakMap().filter((area) => skills.includes(area.area));
  const most = Math.max(1, Math.round(minutes / 25), skills.length < 3 ? 6 : 0);
  const mostLong = Math.max(1, Math.floor(minutes / 30));
  const next = (area, round) => (round >= (LONG_ONES.includes(area) ? mostLong : most) ? null : makers[area](round));
  return Agent.spread(areas, minutes, next).map(({ area, ...activity }) => ({ ...activity, area, skill: area }));
}

/** With his own words: every skill once, the weakest first, and then again while there is time. */
function planByTurns({ skills, min: minutes }, makers) {
  const order = weakMap().map((area) => area.area);
  const sorted = skills.toSorted((a, b) => order.indexOf(a) - order.indexOf(b));
  const plan = [];
  let left = minutes;
  for (let round = 0; round < MAX_ROUNDS && left > 0; round++) {
    const before = plan.length;
    for (const skill of sorted) {
      const activity = makers[skill](round);
      const isTooMuch = round > 0 && (!activity || activity.m > left || LONG_ONES.includes(skill));
      if (!activity || isTooMuch) continue;
      plan.push({ ...activity, skill });
      left -= activity.m;
    }
    if (plan.length === before) break;
  }
  return plan;
}

/** The list of activities, with what each one is and how long it takes. */
export function planSession(spec) {
  const makers = activityMakers(spec);
  return withRounds(spec.src === 'all' ? planByNeed(spec, makers) : planByTurns(spec, makers));
}

export const totalMinutes = (activities) => activities.reduce((sum, activity) => sum + activity.m, 0);
