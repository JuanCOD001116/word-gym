// "Try the demo": the whole app with invented material, without a key and without saving anything.
import bank from '../../demo/data/bank.json';
import feedback from '../../demo/data/feedback.json';
import listenings from '../../demo/data/listenings.json';
import prompts from '../../demo/data/prompts.json';
import pronunciations from '../../demo/data/pronunciations.json';
import readings from '../../demo/data/readings.json';
import shelves from '../../demo/data/shelves.json';
import soundsLab from '../../demo/data/sounds-lab.json';
import story from '../../demo/data/story.json';
import words from '../../demo/data/words.json';
import { exerciseId } from '../../core/exercises.js';
import { SAMPLE_CONTRACT } from '../../demo/samples.js';
import { addDays, today } from '../../lib/dates.js';
import { addToBank } from '../../store/bank.js';
import { state } from '../../store/state.js';

const DAYS_TO_EXAM = 55;

/** Four weeks of Sunday exams: the day, and the bands of listening, reading, writing and speaking. */
const SUNDAYS = [
  [-27, 4.5, 5.5, 5.5, 5.5],
  [-20, 5, 6, 5.5, 5.5],
  [-13, 5.5, 6, 5.5, 6],
  [-6, 6, 6.5, 6, 6],
];

const sampleSessions = () =>
  SUNDAYS.flatMap(([day, ...bands]) =>
    ['listening', 'reading', 'writing', 'speaking'].map((skill, i) => ({
      date: addDays(today(), day),
      skill,
      band: bands[i],
      total: null,
      correct: null,
      topic: `app: Sunday ${skill}`,
    })),
  );

const practisedWord = (word, i) => ({
  ...word,
  level: i % 3,
  next: today(),
  history: [[addDays(today(), -2), i % 3 ? 'right' : 'wrong', 'app', 'recall']],
});

function sampleWords() {
  const all = structuredClone(words).map(({ isWaiting, ...word }, i) => ({
    isWaiting,
    word: isWaiting ? word : practisedWord(word, i),
  }));
  const pick = (waiting) => all.filter((one) => one.isWaiting === waiting).map((one) => one.word);
  return { words: pick(false), waitingWords: pick(true) };
}

const sampleSentence = () => ({
  text: "It's now or never.",
  said: 'its now or never',
  idea: 'If you do not do it at this moment, you will not have another chance.',
  tone: 'informal',
  when: 'Somebody hesitates before a big decision.',
  skeleton: "It's [now] or [never].",
  fixed: "It needs the apostrophe: it's = it is.",
  pieces: [],
});

const sampleWritings = () => [
  {
    date: today(),
    where: 'app',
    exercise: 'Fix the sentence',
    text: 'although it was late, i left',
    errors: [
      { rule: 'capital at the start of a sentence', kind: 'capital letter', wrong: 'although', right: 'Although' },
      { rule: 'capital I', kind: 'capital letter', wrong: 'i', right: 'I' },
      { rule: 'full stop or question mark at the end', kind: 'punctuation', wrong: 'left', right: 'left.' },
    ],
  },
  {
    date: today(),
    where: 'app',
    exercise: 'Dictation',
    text: 'The waether is nice.',
    errors: [{ rule: 'spelling: weather', kind: 'spelling', wrong: 'waether', right: 'weather' }],
  },
];

const sampleDayPlan = () => ({
  date: today(),
  headline: 'Today: although or despite',
  message: 'You mixed them twice this week: "Although the rain". Today we look at what comes after each one.',
  focus: ['although'],
  pick: { activity: 'lab', topic: '', why: 'It has three exercises about exactly that.' },
});

/** Two weeks of corrections, with what comes out of them. "ago" is the number of days. */
function sampleFeedback() {
  const { cards, reports, portrait, drills, model } = structuredClone(feedback);
  return {
    feedback: cards.map(({ ago, ...card }, i) => ({ ...card, id: `demo-${i}`, date: addDays(today(), -ago) })),
    reports: reports.map(({ ago, ...report }) => ({ ...report, date: addDays(today(), -ago) })),
    portrait,
    habitDrills: drills.map((drill) => ({ ...drill, id: exerciseId(drill) })),
    learnerModel: model,
  };
}

/** The last four days counted, so there is a streak and some chapters are open. */
function sampleDays() {
  const names = {
    4: ["Today's round", 'Story 1'],
    3: ['Ten questions', 'Story 2', 'Box f4'],
    2: ['Hard ones'],
    1: ["Today's round"],
  };
  const days = Object.entries(names).map(([ago, done]) => [addDays(today(), -ago), new Set(done)]);
  return {
    doneByDay: Object.fromEntries(days),
    workByDay: Object.fromEntries(days.map(([day]) => [day, { answers: 12, minutes: 16, kilos: 100 }])),
  };
}

export function loadDemo() {
  Object.assign(state, {
    isDemo: true,
    isMaterialHere: true,
    ...sampleWords(),
    savedWords: ['You gotta face up'],
    pronunciations: structuredClone(pronunciations),
    goal: { exam: addDays(today(), DAYS_TO_EXAM), sure: false, band: 7, minutes: 60, from: addDays(today(), -27) },
    sentences: [sampleSentence()],
    sessions: sampleSessions(),
    writings: sampleWritings(),
    attempts: [],
    ...sampleFeedback(),
    favourites: { 'card:demo-5': ['', 1], 'word:although': ['', 1] },
    ...sampleDays(),
    story: {
      index: { ...structuredClone(story.index), from: addDays(today(), -30) },
      finds: story.finds,
      parts: { 1: story.part },
    },
    recentRounds: [],
    pausedRounds: { at: 0, list: [] },
    pendingAnswers: [],
    decidedAnswers: [],
    bank: {},
    guides: {},
    seenExercises: {},
    listenings: structuredClone(listenings),
    audioIndex: {},
    readings: structuredClone(readings),
    prompts: structuredClone(prompts),
    soundsLab: structuredClone(soundsLab),
    coachBook: {
      text: '## identity\n.\n## diagnose\n.\n## chat\n.',
      contract: SAMPLE_CONTRACT,
      config: { analysis: 'smart', team: {} },
      profile: null,
    },
    dayPlan: sampleDayPlan(),
    shelves: structuredClone(shelves),
    pushInfo: null,
    demoSession: null,
  });
  for (const entry of structuredClone(bank)) addToBank(entry);
}
