// The eight areas that the app measures, their parts, and how the weakest ones are chosen.
import * as Agent from '../agent/index.js';

export const LISTENING_PARTS = [
  '',
  'Part 1: a phone call',
  'Part 2: a talk about a place',
  'Part 3: students at work',
  'Part 4: a lecture',
];

export const AREAS_UI = {
  listening: ['Listening', 'ear'],
  reading: ['Reading', 'book'],
  speaking: ['Speaking', 'chat'],
  writing: ['Writing', 'pen'],
  grammar: ['Grammar', 'branch'],
  words: ['Words', 'cards'],
  sentences: ['Fix sentences', 'wrench'],
  sounds: ['Pronunciation', 'sound'],
};

export const PARTS_OF_AREA = {
  listening: ['part 1', 'part 2', 'part 3', 'part 4', 'numbers', 'dictation'],
  reading: [
    'gaps',
    'multiple choice',
    'true, false, not given',
    'what the writer thinks',
    'headings',
    'summary with a box',
  ],
  speaking: ['part 1', 'part 2', 'part 3', 'conversation'],
  writing: ['task 1', 'task 2'],
  sounds: ['pairs', 'endings', 'stress', 'links'],
};

export const reasonText = (area) =>
  ({
    never: 'You have never measured it',
    old: `${area.ago} days without it`,
    few: `Only ${area.asked} ${area.asked === 1 ? 'answer' : 'answers'} so far`,
    low: `${Math.round(area.ready * 100)}% of the way to your goal`,
    fine: 'You are at your goal. Keep it warm',
  })[Agent.reasonOf(area)];

/** The parts are already in order, so this is the n-th weakest one that the app can train. */
export const weakestPart = (area, min = 0) =>
  area.parts.filter((part) => PARTS_OF_AREA[area.area]?.includes(part.sub) ?? true)[min];

/** The name of a part inside a sentence. */
export const partName = (part) => (part.sub === 'links' ? 'linking' : part.sub);

export const TALK_KIND = { 'part 1': 'p1', 'part 2': 'p2', 'part 3': 'p3', conversation: 'live' };

export const sortByScore = (list, score) =>
  list
    .map((item) => [score(item), item])
    .sort((a, b) => a[0] - b[0])
    .map((pair) => pair[1]);

export const DEALT_QUESTIONS = 8;

export const pickByScore = (list, weight) => sortByScore(list, (item) => -weight(item) - Math.random() * 0.25)[0];
