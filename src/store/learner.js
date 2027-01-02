// The diary of his answers, and the model that learns from it (agent/learner.js).
// Each answer is saved with what was known one second before. GitHub trains the model with that, and the app asks it for help
// only when it has shown that it guesses better than the plain rules.
import * as Agent from '../agent/index.js';
import { ANSWER_MODE } from '../core/exercises.js';
import { today } from '../lib/dates.js';
import { localStore } from '../lib/local-store.js';
import { state } from './state.js';

const LONGEST = 600; // seconds: more than that, he was doing something else
const MOST_WAITING = 400;

/** The same question is asked many times while the app chooses, so what does not change is remembered. */
let remembered = { version: '', chances: new Map() };

function memory() {
  const version = `${today()} ${state.words.reduce((total, word) => total + word.history.length, state.words.length)}`;
  if (remembered.version !== version) remembered = { version, chances: new Map() };
  return remembered.chances;
}

const isLive = () => !!(state.learnerModel?.live && state.learnerModel.weights);

/** How probable it is that he gets this question right, from 0 to 1. null: the model does not work yet. */
export function chanceOfRight(word, { kind, level }) {
  if (!isLive()) return null;
  const mode = ANSWER_MODE[kind];
  const key = `${word.item}|${mode}|${level}`;
  const chances = memory();
  if (!chances.has(key)) {
    const signals = Agent.signalsOf(word, { mode, level }, state.words, today());
    chances.set(key, Agent.guess(state.learnerModel.weights, signals));
  }
  return chances.get(key);
}

/** One answer for the diary. Only the first try of each question: after seeing the answer, it proves nothing. */
export function noteAnswer(word, { kind, level = 2, exercise, result, seconds }) {
  const mode = ANSWER_MODE[kind];
  if (!mode || state.isDemo || !['right', 'unsure', 'wrong'].includes(result)) return;
  const was = Agent.signalsOf(word, { mode, level }, state.words, today());
  const chance = chanceOfRight(word, { kind, level });
  state.answersUnsaved.push({
    ...{ at: new Date().toISOString(), date: today(), item: word.item, topic: word.topic || '', kind, level, result },
    ...(exercise && { exercise }),
    ...(seconds > 0 && seconds < LONGEST && { seconds: Math.round(seconds) }),
    ...(chance !== null && { guessed: Math.round(chance * 100) / 100 }),
    was,
  });
  state.answersUnsaved = state.answersUnsaved.slice(-MOST_WAITING);
  localStore.set('logOut', state.answersUnsaved);
}

/** The ones that go with the next round. */
export function takeAnswers() {
  const answers = state.answersUnsaved;
  state.answersUnsaved = [];
  localStore.del('logOut');
  return answers;
}
