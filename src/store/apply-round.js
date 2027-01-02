// What a round changes in the state. GitHub does the same later, with the last word.
import { kilosFor } from '../core/leveling.js';
import { addDays } from '../lib/dates.js';
import { lower, normalize, tidy } from '../lib/text.js';
import { findWord } from './answers.js';
import { addToBank } from './bank.js';
import { addStars } from './favourites.js';
import { addFeedback } from './feedback.js';
import { addReport } from './reports.js';
import { state } from './state.js';

export const addWritings = (round) => {
  for (const entry of round.written || []) {
    if (!state.writings.some((writing) => writing === entry)) {
      state.writings.push(Object.assign(entry, { date: round.date }));
    }
  }
};

export function addRoundToBank(round) {
  for (const entry of round.bank || []) addToBank({ item: entry.item, ex: [entry.ex] });
  for (const entry of round.explain || []) {
    const known = (state.bank[normalize(entry.item)] ??= { ex: [] });
    for (const key of ['form', 'use']) if (entry[key] && !known[key]) known[key] = entry[key];
    const id = (slip) => lower(String(slip.answer || slip[0]));
    for (const key of ['slips', 'near']) {
      if (entry[key]?.length) {
        known[key] = [
          ...(known[key] || []),
          ...entry[key].filter((slip) => !(known[key] || []).some((other) => id(other) === id(slip))),
        ].slice(0, 6);
      }
    }
  }
}

/** The pieces of a round that change the material, and not only the numbers. */
const MATERIAL = ['bank', 'explain', 'attempts', 'diagnoses', 'written', 'feedback', 'trained', 'report'];

/** What he has just seen or got, for the bank, the coach and the list of mistakes. */
function applyMaterial(round) {
  for (const [exercise, result] of Object.entries(round.seen || {})) {
    state.seenExercises[exercise] = [round.date, result[0]];
  }
  if (!MATERIAL.some((field) => round[field])) return;
  state.recentRounds.push(round);
  addRoundToBank(round);
  addAttempts(round);
  addWritings(round);
  addFeedback(round);
  addReport(round);
}

const isSameItem = (one, other) => normalize(one) === normalize(other);

/** A word that was waiting starts today. Returns nothing if it was not waiting. */
function wakeWord(item, date) {
  const i = state.waitingWords.findIndex((word) => isSameItem(word.item, item));
  if (i < 0) return null;
  const [waiting] = state.waitingWords.splice(i, 1);
  const word = { ...waiting, level: 0, next: date, history: [] };
  state.words.push(word);
  return word;
}

/** Other ways to say a word, without repeating the ones that it has. */
function addOtherWays(word, others) {
  const isNew = (other) => !(word.also || []).some((known) => isSameItem(known.answer, other.answer));
  const fresh = others.filter(isNew);
  if (fresh.length) word.also = [...(word.also || []), ...fresh];
}

function applyWords({ date, learned = [], wake = [], explain = [], also = [] }) {
  for (const word of learned) {
    if (!findWord(word.item)) state.words.push({ ...word, project: 'english', level: 0, next: date, history: [] });
  }
  for (const item of wake) wakeWord(item, date);
  for (const explained of explain) {
    const word = findWord(explained.item);
    if (!word) continue;
    addOtherWays(word, explained.also || []);
    for (const field of ['parts', 'collocations', 'watch_out']) {
      if (explained[field]) word[field] ||= explained[field];
    }
  }
  for (const other of also) {
    const word = findWord(other.item);
    if (word) addOtherWays(word, [other.also]);
  }
}

function applyLists({ date, sentences_kept: kept = [], unwanted = [], goal, pending = [] }) {
  for (const sentence of kept) {
    const others = state.sentences.filter((known) => lower(known.text) !== lower(sentence.text));
    state.sentences = [...others, { ...sentence, date }];
  }
  const isUnwanted = (text) => unwanted.some((other) => lower(tidy(other)) === lower(tidy(text)));
  if (unwanted.length) state.savedWords = state.savedWords.filter((text) => !isUnwanted(text));
  if (goal) state.goal = goal;
  const known = new Set([...state.pendingAnswers, ...state.decidedAnswers].map((answer) => answer.id));
  state.pendingAnswers.push(...pending.filter((one) => !known.has(one.id)).map((one) => ({ ...one, date })));
}

const examsOf = (round) => [round.exam || []].flat();
const countRight = (answers) => answers.filter((answer) => answer.result === 'right').length;

/** The lines that GitHub will write in sessions.jsonl. */
function applySessions(round) {
  const { date, sentences, answers = [], skills, trained = [] } = round;
  const topic = `app: ${round.round}`;
  const sessions = [];
  if (sentences?.total) {
    sessions.push({
      date,
      skill: 'use of English',
      correct: sentences.right,
      total: sentences.total,
      topic: 'app: capitals and punctuation',
    });
  }
  for (const { skill = 'reading', right, total, band } of examsOf(round)) {
    sessions.push({ date, skill, correct: right, total, band, topic });
  }
  if (answers.length) {
    sessions.push({ date, skill: 'vocabulary', correct: countRight(answers), total: answers.length, topic });
  }
  if (trained.length) {
    sessions.push({ date, skill: 'use of English', correct: countRight(trained), total: trained.length, topic });
  }
  if (round.reward && !sessions.length) sessions.push({ date, skill: '', topic }); // a chapter or a box
  // how each part of a skill went: with the first line, so nothing is counted twice
  if (skills && !sessions.length) sessions.push({ date, skill: '', topic });
  if (skills) sessions[0].skills = skills;
  state.sessions.push(...sessions);
}

/** What a round changes, before GitHub adds it: only to show the right thing in the meantime. */
export function applyRound(round) {
  addStars(round.stars);
  applyMaterial(round);
  applyWords(round);
  applyLists(round);
  applySessions(round);
  for (const answer of round.answers || []) applyAnswer(answer, round.date);
  addWork(round);
  const { answers, sentences, pending, exam, explain, chat, reward, trained } = round;
  const countsAsDone =
    answers?.length || trained?.length || sentences || pending?.length || exam || explain?.length || chat || reward;
  if (round.round && countsAsDone) markDone(round.date, round.round);
}

const MAX_LEVEL = 7;
const DAYS_BY_LEVEL = [1, 1, 3, 7, 14, 30, 60, 90];
const MAX_HISTORY = 20;

/** When a word comes back. The same rules as in the vault (srs.py): GitHub has the last word. */
function applyAnswer({ item, result, mode }, date) {
  const word = state.words.find((known) => isSameItem(known.item, item)) || wakeWord(item, date);
  if (!word) return;
  const isDue = word.next <= date;
  const comeBackIn = (days) => {
    word.next = addDays(date, days);
  };
  if (result === 'wrong') {
    word.level = Math.max(word.level - 2, 0);
    comeBackIn(1);
  } else if (result === 'unsure') {
    word.level = Math.max(word.level - 1, 0);
    comeBackIn(2);
  } else if (isDue) {
    word.level = Math.min(word.level + 1, MAX_LEVEL);
    comeBackIn(DAYS_BY_LEVEL[word.level]);
  }
  word.history = [...word.history, [date, result, 'app', mode]].slice(-MAX_HISTORY);
}

const markDone = (date, name) => (state.doneByDay[date] ??= new Set()).add(name);

const KILOS_A_MINUTE = 10; // speaking and writing have no right and wrong answers: the minutes count

function addToDay(date, { answers, minutes = 0, kilos, finished }) {
  const day = (state.workByDay[date] ??= { answers: 0, minutes: 0, kilos: 0, finished: 0 });
  day.finished = (day.finished || 0) + (finished ? 1 : 0);
  day.answers += answers;
  day.minutes += minutes;
  day.kilos += kilos;
}

function addWork(round) {
  const {
    date,
    answers = [],
    pending = [],
    trained = [],
    sentences,
    explain,
    chat,
    reward,
    finished,
    minutes = 0,
  } = round;
  const exams = examsOf(round);
  const sum = (field) => exams.reduce((total, exam) => total + (exam[field] || 0), 0);
  const asked = answers.length + pending.length + trained.length + (sentences?.total || 0) + sum('total');
  if (!asked && !exams.length && !explain && !chat && !reward) return;
  const right = countRight(answers) + countRight(trained) + (sentences?.right || 0) + sum('right');
  const countsMinutes = exams.some((exam) => !exam.total) || chat || reward || (explain && !asked);
  const kilos = kilosFor(right, asked - right) + (countsMinutes ? minutes * KILOS_A_MINUTE : 0);
  addToDay(date, { answers: asked, minutes, kilos, finished });
}

/** A line of sessions.jsonl: what he did in the app or with his tutor, any day. */
export function addSavedSession(session) {
  const {
    project,
    date,
    skill,
    correct = 0,
    total,
    pending,
    minutes = 0,
    band,
    topic = '',
    skills,
    finished,
  } = session;
  if (project === 'english') {
    state.sessions.push({ date, skill, correct: session.correct, total, band, topic: topic || '', skills });
  }
  const asked = (total || 0) + (pending || 0);
  const right = correct || 0;
  const kilos = kilosFor(right, asked - right) + (total ? 0 : (minutes || 0) * KILOS_A_MINUTE);
  addToDay(date, { answers: asked, minutes: minutes || 0, kilos, finished });
  markDone(date, topic?.startsWith('app: ') ? topic.slice('app: '.length) : 'tutor');
}

/** What a round says about his wrong answers, before GitHub adds it. */
export function addAttempts(round) {
  for (const entry of round.attempts || []) {
    if (!state.attempts.some((saved) => saved.id === entry.id)) state.attempts.push({ ...entry, date: round.date });
  }
  for (const entry of round.diagnoses || []) {
    const attempt = state.attempts.find((one) => one.id === entry.id);
    if (attempt) Object.assign(attempt, entry);
  }
}
