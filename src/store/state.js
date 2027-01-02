// The memory of the app while it is open. It is the only thing that several parts of the app can change,
// so it lives in one place with readable names. What lasts is in GitHub (services/memory.js, services/outbox.js).
import NUMBER_FRAMES from '../core/number-frames.json' with { type: 'json' };
import { DEFAULT_SPEC } from '../core/session-spec.js';
import { localStore } from '../lib/local-store.js';

export const state = {
  // Who he is: his private repository and his Gemini key. Both stay on this device.
  connection: localStore.get('cfg', null),
  geminiKey: localStore.get('ai', ''),
  isDemo: false,
  sentRounds: [], // what this device has sent since the app is open: [{ name, data }]
  isUpToDate: false, // GitHub has said the last word since the app is open
  isOffline: false, // what he sees is the last copy of this device

  // His vocabulary and everything he has done
  words: [],
  waitingWords: [],
  savedWords: [],
  pronunciations: {},
  goal: null,
  sentences: [],
  sessions: [],
  writings: [],
  attempts: [],
  feedback: [], // cards of what he says and writes, with how it sounds better: store/feedback.js
  reports: [], // the report at the end of each practice: store/reports.js
  portrait: null, // what the coach has concluded about how he sounds, always with his own words as proof
  habitDrills: [], // new sentences about what he repeats
  favourites: {}, // what has a star: store/favourites.js
  starsUnsaved: localStore.get('starsOut', {}),
  workByDay: {},
  doneByDay: {},
  lastDay: '', // of the last thing that he recorded
  recentRounds: [],

  // Answers that a slower and stricter check decides
  pendingAnswers: [],
  decidedAnswers: [],
  checkRules: '',

  // The material: exercises, guides, readings, listenings, sounds
  bank: {},
  bankVersion: 0,
  lexicon: null, // every word he has met, made the first time it is needed
  bankReady: Promise.resolve(),
  isMaterialHere: false, // before it, nobody can say what he needs most
  guides: {},
  readings: [],
  listenings: [],
  audioIndex: {},
  prompts: { part1: [], cards: [], explain: [], task1: [], task2: [] },
  numberFrames: NUMBER_FRAMES, // the sentences and names of the drill of numbers
  soundsLab: { pairs: [], endings: [], stress: [], links: [], aloud: [] },
  story: { index: null, finds: [], parts: {} }, // see services/story.js
  growth: {}, // how much of each section he has done, and the new batch that is on its way
  exerciseRules: '',
  teacherRules: {},
  seenExercises: {},
  seenUnsaved: localStore.get('seenOut', {}),

  // The coach and what the numbers say
  coachBook: { text: '', contract: null, config: null, profile: null },
  dayPlan: null,
  shelves: [],
  pushInfo: null,
  tunedModel: null,
  learnerModel: null, // the model that guesses his next answer: agent/learner.js
  answersUnsaved: localStore.get('logOut', []), // what it learns from, before it goes to GitHub
  weakMapCache: {},

  // What has not reached GitHub yet
  outbox: localStore.get('unsaved', []),
  pausedRounds: localStore.get('paused', { at: 0, list: [] }),

  // What is on the screen now
  activity: null, // the round, text, audio or talk that is open; null in the main screens
  flow: null, // the session or the exam that the activity belongs to, and which part
  demoSession: null,
  sessionSpec: { ...DEFAULT_SPEC, ...localStore.get('spec', {}) }, // what he chose last time in the session builder
  tab: 'today',
  practiseView: 'build',
  plates: [],
  soundEffects: localStore.get('sfx', true),
  accent: localStore.get('ipa', 'us'),
  numbersLevel: localStore.get('numL', 1),
};
