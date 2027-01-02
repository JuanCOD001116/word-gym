// His memory: the files of his private repository, and where each one goes in the state.
// The app opens with the copy of this device, at once, and GitHub brings the news behind. Reading and using are apart:
// first everything arrives, all at the same time, and then it changes the state in one go, never in the middle of an activity.
import { exerciseId } from '../core/exercises.js';
import { localStore } from '../lib/local-store.js';
import { parseJsonLines } from '../lib/text.js';
import { noteError } from './error-log.js';
import { gemini } from './gemini.js';
import { freshFile } from './github.js';
import { keepRoundsOfInbox, readCopy } from './offline-copy.js';
import { INBOX, PAUSED_FILE } from './outbox.js';
import { keepNextPart } from './story.js';
import { addStars } from '../store/favourites.js';
import { addFeedback } from '../store/feedback.js';
import { addReport } from '../store/reports.js';
import { addAttempts, addRoundToBank, addSavedSession, addWritings, applyRound } from '../store/apply-round.js';
import { addToBank } from '../store/bank.js';
import { newRounds } from '../store/new-rounds.js';
import { state } from '../store/state.js';

const FOLDER = '00-System/';
const LISTING = { accept: 'application/vnd.github+json' };

/** The instructions of a file start after its first line "---": before it there is an explanation for people. */
const instructionsOf = (text) => text.split('\n---\n').slice(1).join('\n---\n').trim();

/** "## speaking" and what is under it: { speaking: "…" } */
const sectionsOf = (text) =>
  Object.fromEntries(
    text
      .split(/^## /m)
      .slice(1)
      .map((section) => {
        const end = section.indexOf('\n');
        return [section.slice(0, end).trim(), section.slice(end).trim()];
      }),
  );

// ---------- where the files come from ----------
// Both readers give the text of a file, or null if it is not there.

const fromCopy = async (path) => (await readCopy(state.connection.repo, path))?.text() ?? null;

async function fromGithub(path, options) {
  try {
    return await (await freshFile(path, options)).text();
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

/** The same reader, for each kind of file of the folder of the system. */
const readerOf = (read) => ({
  text: async (name) => (await read(FOLDER + name)) || '',
  json: async (name) => JSON.parse((await read(FOLDER + name)) || 'null'),
  lines: async (name) => parseJsonLines((await read(FOLDER + name)) || ''),
});

// ---------- before the first screen ----------

/** The rounds that GitHub has not added to the progress yet: [{ name, data }] */
async function readInbox(read) {
  const listing = JSON.parse((await read(INBOX, LISTING)) || '[]');
  const names = listing.map((file) => file.name).filter((name) => name.endsWith('.json'));
  const texts = await Promise.all(names.map((name) => read(`${INBOX}/${name}`).catch(() => null)));
  return names.map((name, i) => ({ name, data: JSON.parse(texts[i] || 'null') })).filter((round) => round.data);
}

/** Everything that the first screen needs, or null if his words are not there: without them there is no app. */
async function readFirst(read) {
  const file = readerOf(read);
  const [progress, queue, saved, paused, goal, sessions, pending, decided, checkRules, sentences, stars, inbox] =
    await Promise.all([
      read(`${FOLDER}progress.jsonl`),
      read(`${FOLDER}queue.jsonl`),
      read('01-Inbox/Words-to-learn.md'),
      read(PAUSED_FILE),
      file.json('goal.json'),
      file.lines('sessions.jsonl'),
      file.lines('pending.jsonl'),
      file.lines('decided.jsonl'),
      file.text('instant-check.md'),
      file.lines('sentences.jsonl'),
      file.json('favourites.json'),
      readInbox(read),
    ]);
  if (progress === null || queue === null) return null;
  const words = (text) => parseJsonLines(text).filter((word) => word.project === 'english');
  return {
    words: words(progress),
    waitingWords: words(queue),
    savedWords: (saved || '')
      .split('\n')
      .filter((line) => line.startsWith('- '))
      .map((line) => line.slice(2)),
    paused: JSON.parse(paused || 'null'),
    checkRules: instructionsOf(checkRules),
    ...{ goal, sessions, pending, decided, sentences, stars, inbox },
  };
}

/** The rounds that he left half done, on any device. The last change wins. */
function usePausedRounds(remote) {
  if (!remote?.list || remote.at <= state.pausedRounds.at) return;
  state.pausedRounds = remote;
  localStore.set('paused', remote);
  localStore.set('pausedAt', remote.at);
}

function useFirst(files) {
  const { words, waitingWords, savedWords, goal, sessions, pending, decided, checkRules, sentences, stars } = files;
  const rounds = newRounds(files);
  Object.assign(state, {
    ...{ words, waitingWords, savedWords, checkRules, sentences },
    goal: goal || state.goal,
    pendingAnswers: pending,
    decidedAnswers: decided,
    workByDay: {},
    doneByDay: {},
    sessions: [],
    recentRounds: [],
    favourites: stars || {},
  });
  addStars(state.starsUnsaved);
  usePausedRounds(files.paused);
  for (const session of sessions) addSavedSession(session);
  for (const { data } of rounds) {
    applyRound(data);
    for (const word of data.wanted || []) if (!state.savedWords.includes(word)) state.savedWords.push(word);
  }
  return rounds;
}

/** What GitHub has just said. Its copy of the inbox has also what this device sent in the meantime. */
function useFreshFirst(files) {
  const rounds = useFirst(files);
  const unsent = new Set(state.outbox.filter((round) => !state.sentRounds.includes(round)).map((round) => round.name));
  keepRoundsOfInbox(
    state.connection.repo,
    INBOX,
    rounds.filter((round) => !unsent.has(round.name)),
  );
}

// ---------- the material: the exercises, the exams, the agents and the story ----------

const MONTHS = 6; // the older ones stay in the vault

/** A folder with one file for each month, so no file grows for ever: [row, row] */
async function readMonths(folder, { json, lines }) {
  const { months = [] } = (await json(`${folder}/index.json`)) || {};
  return (await Promise.all(months.slice(-MONTHS).map((month) => lines(`${folder}/${month}.jsonl`)))).flat();
}

async function readMaterial(read) {
  const { text, json, lines } = readerOf(read);
  const wanted = {
    bank: lines('bank.jsonl'),
    seen: json('seen.json'),
    sounds: json('bank-sounds.json'),
    pronunciations: json('pronunciation.json'),
    readings: lines('readings.jsonl'),
    listenings: lines('listenings.jsonl'),
    audioIndex: json('audio.json'),
    prompts: json('prompts.json'),
    soundsLab: json('sounds-lab.json'),
    numbers: json('numbers.json'),
    writings: lines('writing.jsonl'),
    teacherRules: text('teacher-rules.md'),
    exerciseRules: text('exercise-rules.md'),
    coachText: text('agent/coach.md'),
    contract: json('agent/contract.json'),
    config: json('agent/config.json'),
    backup: json('agent/backup.json'),
    profile: json('learner.json'),
    dayPlan: json('coach.json'),
    shelves: json('shelves.json'),
    pushInfo: json('push.json'),
    attempts: lines('attempts.jsonl'),
    weakPoints: json('weak-points.json'),
    growth: json('growth.json'),
    storyIndex: json('story/index.json'),
    finds: json('story/finds.json'),
    feedback: readMonths('feedback', { json, lines }),
    reports: readMonths('reports', { json, lines }),
    portrait: json('agent/portrait.json'),
    habitDrills: lines('habit-drills.jsonl'),
    learnerModel: json('learner-model.json'),
  };
  const values = await Promise.all(Object.values(wanted));
  return Object.fromEntries(Object.keys(wanted).map((name, i) => [name, values[i]]));
}

function useBank({ bank, seen, sounds, pronunciations }) {
  state.bank = {};
  state.guides = {};
  state.bankVersion++;
  for (const entry of bank) addToBank(entry);
  state.seenExercises = { ...seen, ...state.seenExercises };
  state.pronunciations = { ...sounds, ...state.pronunciations, ...pronunciations };
}

function useExamMaterial(files) {
  Object.assign(state, {
    readings: files.readings,
    listenings: files.listenings,
    writings: files.writings,
    audioIndex: files.audioIndex || {},
    prompts: files.prompts || state.prompts,
    soundsLab: files.soundsLab || state.soundsLab,
    numberFrames: files.numbers || state.numberFrames,
    teacherRules: sectionsOf(files.teacherRules),
    exerciseRules: instructionsOf(files.exerciseRules),
  });
}

function useCoach({ coachText, contract, config, backup, profile, dayPlan, shelves, pushInfo, attempts, weakPoints }) {
  if (contract && !contract.correction) console.warn('contract.json is old');
  Object.assign(state, {
    coachBook: { text: coachText, contract, config, backup, profile },
    ...{ dayPlan, pushInfo, attempts },
    shelves: shelves || [],
    tunedModel: weakPoints?.model || null,
    weakMapCache: {},
  });
  if (config?.models) gemini.models = [...new Set(Object.values(config.models).flat())];
}

/** What the agents have told him, and what comes out of it. */
function useFeedback({ feedback, reports, portrait, habitDrills, learnerModel }) {
  const drills = habitDrills.flatMap(({ habit, ex }) =>
    ex.map((exercise) => ({ ...exercise, habit, id: exerciseId(exercise) })),
  );
  Object.assign(state, { feedback, reports, portrait, habitDrills: drills, learnerModel });
}

function useMaterial(files) {
  useBank(files);
  useExamMaterial(files);
  useCoach(files);
  useFeedback(files);
  state.growth = files.growth?.sections || {};
  if (files.storyIndex) Object.assign(state.story, { index: files.storyIndex, finds: files.finds || [] });
  for (const round of state.recentRounds) {
    addRoundToBank(round);
    addWritings(round);
    addAttempts(round);
    addFeedback(round);
    addReport(round);
  }
  state.isMaterialHere = true;
}

// ---------- opening the app ----------

/** Who draws the screen says here what to do when something new arrives. */
let whenLoaded = () => {};
export const onBankLoaded = (action) => {
  whenLoaded = action;
};

/** What arrived in the middle of an activity waits here. Going back to the first screen uses it. */
let news = [];

export function useNews() {
  const waiting = news;
  news = [];
  for (const use of waiting) use();
}

const isStillHere = (connection) => state.connection === connection && !state.isDemo;

/** Opens with the copy of this device. Returns false if there is none, for example the first time. */
export async function openCopy() {
  const { connection } = state;
  try {
    const files = await readFirst(fromCopy);
    if (!files) return false;
    const material = await readMaterial(fromCopy);
    if (!isStillHere(connection)) return false;
    useFirst(files);
    state.isMaterialHere = false;
    if (material.bank.length) useMaterial(material);
    return true;
  } catch (error) {
    noteError(error); // a copy that nobody can read is as if there were none
    return false;
  }
}

/** Without a copy: the first screen waits for his words, and the material arrives behind. */
export async function loadMemory() {
  const { connection } = state;
  const files = await readFirst(fromGithub);
  if (!files) throw Object.assign(new Error(404), { status: 404 });
  state.isOffline = false;
  useFreshFirst(files);
  state.isMaterialHere = false;
  // if something fails, he studies with the rest
  state.bankReady = readMaterial(fromGithub)
    .then((material) => {
      if (isStillHere(connection)) useMaterial(material);
    })
    .catch(noteError)
    .then(() => {
      state.isMaterialHere = true;
      keepNextPart();
      whenLoaded();
    });
  localStore.set('syncedAt', Date.now());
}

/** With the copy on the screen: asks GitHub for the news. Raises an error if the key does not work any more. */
export async function refreshMemory() {
  const { connection } = state;
  const useWhenPossible = (use) => {
    if (!isStillHere(connection)) return;
    news.push(use);
    if (state.activity) return;
    useNews();
    whenLoaded();
  };
  const refresh = async () => {
    const material = readMaterial(fromGithub);
    material.catch(() => {}); // the first screen says it first
    const files = await readFirst(fromGithub);
    if (files) useWhenPossible(() => useFreshFirst(files));
    const all = await material;
    useWhenPossible(() => useMaterial(all));
    keepNextPart();
    state.isOffline = false;
    localStore.set('syncedAt', Date.now());
  };
  const running = refresh();
  if (!state.isMaterialHere) {
    state.bankReady = running
      .catch(() => {})
      .then(() => {
        state.isMaterialHere = true;
      });
  }
  try {
    await running;
  } catch (error) {
    if (!isStillHere(connection)) return;
    if ([401, 403, 404].includes(error.status)) throw error;
    noteError(error);
    state.isOffline = true;
  }
  if (isStillHere(connection)) whenLoaded();
}
