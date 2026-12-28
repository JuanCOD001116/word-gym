// His memory: the files of his private repository, and where each one goes in the state.
// First only what the first screen needs, and then the rest in the background.
import { localStore } from '../lib/local-store.js';
import { parseJsonLines } from '../lib/text.js';
import { noteError } from './error-log.js';
import { gemini } from './gemini.js';
import { githubFile } from './github.js';
import { forgetOldRounds } from './offline-copy.js';
import { INBOX, PAUSED_FILE } from './outbox.js';
import { loadStory } from './story.js';
import { addAttempts, addRoundToBank, addSavedSession, addWritings, applyRound } from '../store/apply-round.js';
import { addToBank } from '../store/bank.js';
import { state } from '../store/state.js';

const FOLDER = '00-System/';
const LISTING = { accept: 'application/vnd.github+json' };

/** The file, or nothing if it is not there or there is no connection. Any other error stops the loading. */
async function readIfExists(path, type = 'text', options = undefined) {
  try {
    const response = await githubFile(path, options);
    return await response[type]();
  } catch (error) {
    const wasNeverThere = error.status === 404 || state.isOffline; // with the copy, nobody can say it again
    if (error.status && !wasNeverThere) throw error;
    return null;
  }
}

const readText = async (name) => (await readIfExists(FOLDER + name)) || '';
const readJson = (name) => readIfExists(FOLDER + name, 'json');
const readLines = async (name) => parseJsonLines(await readText(name));

/** In the background the browser asks GitHub if the file has changed, so it is always the last one. */
const background = { cache: 'no-cache' };
const loadText = async (name) => (await readIfExists(FOLDER + name, 'text', background)) || '';
const loadJson = (name) => readIfExists(FOLDER + name, 'json', background);
const loadLines = async (name) => parseJsonLines(await loadText(name));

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

// ---------- before the first screen ----------

async function loadWords() {
  const mustRead = async (name) => {
    const text = await (await githubFile(`${FOLDER}${name}.jsonl`)).text(); // without his words there is no app
    return parseJsonLines(text).filter((word) => word.project === 'english');
  };
  [state.words, state.waitingWords] = await Promise.all([mustRead('progress'), mustRead('queue')]);
  const saved = (await readIfExists('01-Inbox/Words-to-learn.md')) || '';
  state.savedWords = saved
    .split('\n')
    .filter((line) => line.startsWith('- '))
    .map((line) => line.slice(2));
}

/** The rounds that he left half done, on any device. The last change wins. */
async function loadPausedRounds() {
  const remote = await readIfExists(PAUSED_FILE, 'json');
  if (!remote || remote.at <= state.pausedRounds.at) return;
  state.pausedRounds = remote;
  localStore.set('paused', remote);
  localStore.set('pausedAt', remote.at);
}

async function loadSessions() {
  state.workByDay = {};
  state.doneByDay = {};
  state.sessions = [];
  for (const session of await readLines('sessions.jsonl')) addSavedSession(session);
}

/** The rounds that GitHub has not added to the progress yet: the ones in its inbox and the ones on this device. */
async function applyNewRounds() {
  const listing = (await readIfExists(INBOX, 'json', LISTING)) || [];
  const names = listing.map((file) => file.name).filter((name) => name.endsWith('.json'));
  if (!state.isOffline) forgetOldRounds(state.connection.repo, INBOX, names);
  const sent = await Promise.all(names.map((name) => readIfExists(`${INBOX}/${name}`, 'json').catch(() => null)));
  const unsent = state.outbox.filter((round) => !names.includes(round.name)).map((round) => round.data);
  for (const round of [...sent.filter(Boolean), ...unsent]) {
    applyRound(round);
    for (const word of round.wanted || []) if (!state.savedWords.includes(word)) state.savedWords.push(word);
  }
}

export async function loadMemory() {
  state.isOffline = false;
  state.recentRounds = [];
  await loadWords();
  state.pronunciations = (await readJson('pronunciation.json')) || state.pronunciations;
  await loadPausedRounds();
  state.goal = (await readJson('goal.json')) || state.goal;
  await loadSessions();
  state.pendingAnswers = await readLines('pending.jsonl');
  state.decidedAnswers = await readLines('decided.jsonl');
  state.checkRules = instructionsOf(await readText('instant-check.md'));
  state.sentences = await readLines('sentences.jsonl');
  state.isMaterialHere = false;
  // the first screen does not wait for it, and if something fails, he studies with the rest
  state.bankReady = loadMaterial()
    .catch(noteError)
    .then(() => {
      state.isMaterialHere = true;
      whenLoaded();
    });
  await applyNewRounds();
  if (!state.isOffline) localStore.set('syncedAt', Date.now());
}

// ---------- in the background ----------

/** Who draws the screen says here what to do when the material arrives. */
let whenLoaded = () => {};
export const onBankLoaded = (action) => {
  whenLoaded = action;
};

async function loadBank() {
  const [bank, seen, sounds] = await Promise.all([
    loadLines('bank.jsonl'),
    loadJson('seen.json'),
    loadJson('bank-sounds.json'),
  ]);
  state.bank = {};
  state.guides = {};
  state.bankVersion++;
  for (const entry of bank) addToBank(entry);
  for (const round of state.recentRounds) addRoundToBank(round);
  state.seenExercises = { ...seen, ...state.seenExercises };
  state.pronunciations = { ...sounds, ...state.pronunciations };
}

async function loadExamMaterial() {
  const [readings, listenings, audioIndex, prompts, soundsLab, writings, teacher, exercises] = await Promise.all([
    loadLines('readings.jsonl'),
    loadLines('listenings.jsonl'),
    loadJson('audio.json'),
    loadJson('prompts.json'),
    loadJson('sounds-lab.json'),
    loadLines('writing.jsonl'),
    loadText('teacher-rules.md'),
    loadText('exercise-rules.md'),
  ]);
  Object.assign(state, {
    readings,
    listenings,
    writings,
    audioIndex: audioIndex || {},
    prompts: prompts || state.prompts,
    soundsLab: soundsLab || state.soundsLab,
    teacherRules: sectionsOf(teacher),
    exerciseRules: instructionsOf(exercises),
  });
  for (const round of state.recentRounds) addWritings(round);
}

async function loadCoach() {
  const [text, contract, config, profile, dayPlan, shelves, pushInfo, attempts, weakPoints] = await Promise.all([
    loadText('agent/coach.md'),
    loadJson('agent/contract.json'),
    loadJson('agent/config.json'),
    loadJson('learner.json'),
    loadJson('coach.json'),
    loadJson('shelves.json'),
    loadJson('push.json'),
    loadLines('attempts.jsonl'),
    loadJson('weak-points.json'),
  ]);
  if (contract && !contract.correction) console.warn('contract.json is old');
  Object.assign(state, {
    coachBook: { text, contract, config, profile },
    dayPlan,
    shelves: shelves || [],
    pushInfo,
    attempts,
    tunedModel: weakPoints?.model || null,
    weakMapCache: {},
  });
  for (const round of state.recentRounds) addAttempts(round);
  if (config?.models) gemini.models = [...new Set(Object.values(config.models).flat())];
}

async function loadMaterial() {
  await Promise.all([loadBank(), loadExamMaterial(), loadCoach(), loadStory()]);
}
