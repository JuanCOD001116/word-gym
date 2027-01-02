// What comes now: which words, which kind of exercise and how hard.
import { sortByScore } from '../core/areas.js';
import { canBeRepaired, fullSentence, GAP, TEST_KINDS } from '../core/exercises.js';
import { tensesOf } from '../core/verb-tenses.js';
import { CEFR, daysLate, isGrammar, isTypable, STATE_SCORE, stateOf, URGENCY } from '../core/word-state.js';
import { addDays, daysSince, today } from '../lib/dates.js';
import { localStore } from '../lib/local-store.js';
import { shuffle } from '../lib/random.js';
import { countWords, normalize } from '../lib/text.js';
import { abilities } from './abilities.js';
import { isOnHold } from './answers.js';
import { exercisesOf, knownWords, lastSeen } from './bank.js';
import { isFavourite, starOf } from './favourites.js';
import { chanceOfRight } from './learner.js';
import { state } from './state.js';
import { needOf, topicNeed } from './weak-points.js';

export function topicSkill(topic) {
  const entries = state.words
    .filter((word) => (word.topic || 'other') === topic)
    .flatMap((word) => word.history)
    .filter((entry) => entry[0] >= addDays(today(), -21))
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .slice(-12);
  return {
    n: entries.length,
    acc: entries.length ? entries.filter((entry) => entry[1] === 'right').length / entries.length : 0,
  };
}

export function difficultyOf(word) {
  const wordState = stateOf(word);
  const skill = topicSkill(word.topic || 'other');
  let level = { new: 1, 'not clear': 1, struggling: 2, mastered: 4 }[wordState] || (word.level >= 3 ? 3 : 2);
  if (skill.n >= 6) level += skill.acc >= 0.85 ? 1 : skill.acc < 0.5 ? -1 : 0;
  if (state.activity) {
    level +=
      (state.activity.push || 0) +
      (state.activity.heat >= 4 ? 1 : state.activity.heat <= -2 ? -1 : 0) +
      (state.activity.exam ? 1 : 0);
  }
  return Math.max(1, Math.min(4, level));
}

export function topicLevel(topic) {
  const words = state.words.filter((word) => (word.topic || 'other') === topic && word.history.length);
  if (!words.length) return 1;
  const score = words.reduce((total, word) => total + STATE_SCORE[stateOf(word)], 0) / words.length;
  const skill = topicSkill(topic);
  return Math.max(
    1,
    Math.min(4, 1 + (score >= 25) + (score >= 50) + (score >= 75) + (skill.n >= 8 && skill.acc >= 0.9 && score < 75)),
  );
}

/** One of three levels by the length of the sentence. */
const levelByLength = (words, [short, medium], [first, second, third]) => {
  if (words <= short) return first;
  return words <= medium ? second : third;
};

/** What can be asked about a word without any sentence: { kind, l: level }. */
function wordOptions(word) {
  const isConcept = word.type === 'concept';
  const isWord = !isGrammar(word);
  const canType = isWord && isTypable(word);
  return [
    !isConcept && { kind: 'meaning', l: 1 },
    isWord && { kind: 'choose', l: 1 },
    canType && { kind: 'recall', l: 3 },
    canType && abilities.canSpeak && { kind: 'listen', l: 2 },
    !isConcept && abilities.canAskGemini() && { kind: 'use', l: 4 },
  ];
}

/** A sentence can be a gap, a puzzle, a dictation or something to repair. */
function sentenceOptions(exercise) {
  const text = fullSentence(exercise);
  const words = countWords(text);
  const canHear = abilities.canSpeak && words <= 14 && !/[\d":;]/.test(text);
  return [
    GAP.test(exercise.s) && { kind: 'gap', l: Math.max(2, exercise.l) },
    exercise.o && { kind: 'order', l: levelByLength(words, [7, 9], [1, 2, 3]) },
    canHear && { kind: 'dictate', l: levelByLength(words, [7, 10], [2, 3, 4]) },
    canBeRepaired(text) && { kind: 'fix', l: exercise.l >= 3 ? 3 : 2 },
  ];
}

function choiceOptions({ l: level, no, s: sentence }) {
  const hasThreeReasons = new Set(no.map(([, reason]) => reason)).size === 3;
  return [
    { kind: 'pick', l: level },
    hasThreeReasons && !sentence.endsWith('? {}') && { kind: 'why', l: Math.min(4, level + 1) },
  ];
}

/** By the letter of the exercise in the bank. */
const OPTIONS_BY_TYPE = {
  s: sentenceOptions,
  c: choiceOptions,
  r: ({ l: level }) => [{ kind: 'turn', l: level }],
  v: ({ l: level }) => [{ kind: 'verbs', l: level }],
  q: () => [{ kind: 'say', l: 2 }],
};

/** Every question that the app can make about a word: { kind, l: level, x: exercise }. */
function exerciseOptions(word) {
  const withExercise = exercisesOf(word).flatMap((exercise) =>
    OPTIONS_BY_TYPE[exercise.k](exercise).map((option) => option && { ...option, x: exercise }),
  );
  const options = [...wordOptions(word), ...withExercise].filter(Boolean);
  return options.length ? options : [{ kind: 'meaning', l: 1 }];
}

const WITH_SENTENCE = ['gap', 'order', 'fix', 'dictate', 'turn', 'verbs', 'pick', 'why'];

/** A step that already says its question, like in a round of another day. False if that question is not possible now. */
function restoreExercise(step) {
  if (!step.x && WITH_SENTENCE.includes(step.kind)) {
    const options = exerciseOptions(step.r).filter((option) => option.kind === step.kind);
    const option = options.find(({ x: exercise }) => exercise.own) || options[0];
    if (!option) return false;
    step.x = option.x.id;
  }
  step.ex = step.x ? exercisesOf(step.r).find((exercise) => exercise.id === step.x) : null;
  const isThere = !step.x || !!step.ex;
  return isThere && (step.kind !== 'use' || abilities.canAskGemini());
}

/** How hard the question has to be, from 1 to 4. After a mistake, a bit easier. */
function levelFor({ r: word, first, kinds, again }) {
  if (first) return 1;
  const isRepair = kinds?.[0] === 'fix' || (kinds?.includes('verbs') && !word.history?.length);
  const level = isRepair ? Math.round(currentRepairLevel()) : difficultyOf(word);
  return Math.max(1, level - (again ? 1 : 0));
}

/** The kinds that fit now. If there is none, any kind of a test, and in the last place anything. */
function possibleOptions({ r: word, kinds, first }) {
  const isExam = !!state.activity.exam;
  const all = exerciseOptions(word);
  const wanted = kinds || (isExam ? ['pick', 'gap', 'turn', 'verbs', 'why'] : TEST_KINDS);
  const isEasy = ({ kind, l: level }) => level <= 2 && !['use', 'recall', 'listen'].includes(kind);
  const best = all.filter((option) => wanted.includes(option.kind) && (!first || isEasy(option)));
  if (best.length) return best;
  const others = all.filter(({ kind }) => TEST_KINDS.includes(kind) && !(isExam && kind === 'use'));
  return others.length ? others : all;
}

/** The points against an exercise that he remembers: the same question counts more than the same sentence. */
function repetition({ kind, x: exercise }, avoided) {
  if (!exercise) return 0.5;
  const sameQuestion = state.seenExercises[`${exercise.id}:${kind}`]?.[0];
  const sameSentence = lastSeen(exercise.id);
  let points = (exercise.own ? 0.9 : 0) + (exercise.id === avoided ? 5 : 0);
  if (sameQuestion) {
    const days = daysSince(sameQuestion);
    points += 2.5 + levelByLength(days, [6, 20], [2, 1, 0]);
  } else if (sameSentence) points += 0.7 + (daysSince(sameSentence) < 1 ? 2 : 0);
  return points;
}

const BEST_CHANCE = 0.8; // he learns most when he gets four of five right: harder is frustrating, and easier teaches nothing

/** How far the question is from his level: with the model if it works, and if not with the plain rule. */
function distanceFromHisLevel({ kind, l: hardness }, level, word) {
  const chance = state.activity.exam || !word ? null : chanceOfRight(word, { kind, level: hardness });
  return chance === null ? Math.abs(hardness - level) * 1.1 : Math.abs(chance - BEST_CHANCE) * 5;
}

/** The lower, the better: near his level, not seen lately, different from the last ones, and with the tenses that he fails. */
function scoreOf(option, level, { not: avoided, r: word }) {
  const { kind, l: hardness, x: exercise } = option;
  const last = state.activity.kinds;
  let score = distanceFromHisLevel(option, level, word) + repetition(option, avoided) + Math.random() * 0.9;
  if (hardness > level + 1) score += 2;
  if (last.at(-1) === kind) score += 0.8;
  if (last.at(-2) === kind) score += 0.4;
  if (['meaning', 'choose'].includes(kind)) score += 0.9;
  if (kind === 'verbs') score -= tenseNeed(exercise);
  if (kind === 'use' && last.filter((one) => one === 'use').length > 1) score += 9;
  return score;
}

/** Decides the question of a step at the last moment, so it can follow how he is doing. */
export function chooseExercise(step) {
  if (step.kind === 'card') return;
  if (!step.kind || !restoreExercise(step)) {
    const level = levelFor(step);
    const { kind, x: exercise } = sortByScore(possibleOptions(step), (option) => scoreOf(option, level, step))[0];
    Object.assign(step, { kind, l: level, x: exercise?.id, ex: exercise || null });
    if (!exercise) delete step.x;
  }
  state.activity.kinds.push(step.kind);
}

let repairLevel = localStore.get('repair', 2);

const currentRepairLevel = () => Math.max(1, Math.min(4, repairLevel + (state.activity?.push || 0)));

export const adjustRepairLevel = (ok) => {
  repairLevel = Math.max(1, Math.min(4, repairLevel + (ok ? 0.34 : -0.25)));
  localStore.set('repair', repairLevel);
};

/** One slip that people really make: never another word that exists. */
export function makeTypo(text) {
  const words = text.split(' ');
  const candidates = words.map((word, i) => [word, i]).filter(([word]) => /^[a-z]{6,}[.,?]?$/.test(word));
  const out = [];
  for (const [word, i] of shuffle(candidates)) {
    const end = word.match(/[.,?]?$/)[0];
    const stem = word.slice(0, word.length - end.length);
    const typos = [];
    const double = stem.match(/([a-z])\1/);
    if (double) typos.push(stem.replace(double[0], double[1]));
    if (/ie/.test(stem)) typos.push(stem.replace('ie', 'ei'));
    if (/[^c]ei/.test(stem)) typos.push(stem.replace('ei', 'ie'));
    if (/tion$/.test(stem)) typos.push(stem.replace(/tion$/, 'cion'));
    if (/ment$/.test(stem)) typos.push(stem.replace(/ment$/, 'mant'));
    if (/ght/.test(stem)) typos.push(stem.replace('ght', 'gth'));
    if (/ough|augh/.test(stem)) typos.push(stem.replace('ugh', 'gh'));
    if (/ence$|ent$/.test(stem)) typos.push(stem.replace(/en(ce|t)$/, 'an$1'));
    if (/ance$|ant$/.test(stem)) typos.push(stem.replace(/an(ce|t)$/, 'en$1'));
    if (/ea/.test(stem)) typos.push(stem.replace('ea', 'ae'));
    if (/ph/.test(stem)) typos.push(stem.replace('ph', 'f'));
    const place = 1 + ((Math.random() * (stem.length - 3)) | 0);
    if (stem[place] !== stem[place + 1]) {
      typos.push(stem.slice(0, place) + stem[place + 1] + stem[place] + stem.slice(place + 2));
    }
    const ok = typos.filter((typo) => typo !== stem && !knownWords().has(typo));
    if (ok.length) {
      out.push([i, ok[(Math.random() * Math.min(ok.length, 3)) | 0] + end]);
      break;
    }
  }
  return out[0] || null;
}

export const tenseNeed = (exercise) => Math.max(0, ...tensesOf(exercise).map((tense) => needOf('sentences', tense)));

const hardestTenseNeed = (word) =>
  Math.max(
    0,
    ...exercisesOf(word)
      .filter((exercise) => exercise.k === 'v')
      .map(tenseNeed),
  );

const urgencyOf = (word) =>
  URGENCY[stateOf(word)] * 3 +
  daysLate(word) * 0.2 +
  (isInFocus(word) ? 1.2 : 0) +
  (isFavourite(starOf.word(word)) ? 0.8 : 0) +
  topicNeed(word) * 1.5;

export const byUrgency = (words) => [...words].sort((one, other) => urgencyOf(other) - urgencyOf(one));

export const dueWords = () => state.words.filter((word) => word.next <= today() && !isOnHold(word));

// The level of the new words follows his results.
const targetLevel = () => {
  const results = state.words
    .flatMap((word) => word.history)
    .filter((entry) => entry[0] >= addDays(today(), -10))
    .map((entry) => entry[1]);
  const share = results.length < 20 ? 0.7 : results.filter((result) => result === 'right').length / results.length;
  return share >= 0.8 ? 4 : share < 0.5 ? 2 : 3;
};

/** New items: what is already waiting for today, then his own material and new material, near his level. */
export function newWords(count, test = () => true) {
  const target = targetLevel();
  const near = (words) =>
    words
      .map((word) => [
        Math.abs((CEFR.indexOf(word.cefr) + 1 || 4) - target) -
          topicNeed(word) -
          (isFavourite(starOf.word(word)) ? 2 : 0) +
          Math.random() * 1.6,
        word,
      ])
      .sort((a, b) => a[0] - b[0])
      .map((pair) => pair[1]);
  const waiting = [
    near(state.waitingWords.filter((word) => word.source)),
    near(state.waitingWords.filter((word) => !word.source)),
  ];
  const two = waiting[0]
    .concat(waiting[1])
    .map((_, i) => [waiting[0][i], waiting[1][i]])
    .flat()
    .filter(Boolean);
  const candidates = [...state.words.filter((word) => !word.history.length && !isOnHold(word)), ...two].filter(test);
  const out = [];
  const perTopic = {};
  for (const cap of [2, 99]) {
    for (const word of candidates) {
      if (out.length >= count) break;
      if (out.includes(word) || (perTopic[word.type] || 0) >= cap) continue;
      out.push(word);
      perTopic[word.type] = (perTopic[word.type] || 0) + 1;
    }
  }
  return out;
}

// Sentences to repair or to write from the audio. They train his writing and his ear, so any word is good for them.
export function sentenceTasks(count, kind, test = () => true) {
  const has = (word, one) => exerciseOptions(word).some((option) => option.kind === one);
  const known = shuffle(state.words.filter((word) => word.history.length && !isOnHold(word)));
  const know = [...known.filter(test), ...shuffle([...state.words, ...state.waitingWords].filter(test)), ...known];
  const more = shuffle([...state.words, ...state.waitingWords]).slice(0, 120);
  const pool = [...know, ...more];
  const out = [];
  const used = new Set();
  const hard = currentRepairLevel() >= 2.4;
  if (kind !== 'dictate') pool.sort((a, b) => hardestTenseNeed(b) - hardestTenseNeed(a)); // first, the tenses that he fails
  for (let i = 0; out.length < count && i < pool.length * 2; i++) {
    const word = pool[i % pool.length];
    const chosen = kind || (hard ? (out.length % 3 === 2 ? 'fix' : 'verbs') : out.length % 3 === 2 ? 'verbs' : 'fix');
    if (used.has(word) || !has(word, chosen)) continue;
    used.add(word);
    out.push({ r: word, kinds: [chosen] });
  }
  return out;
}

// What was decided since the last time he looked, with the reason: that is where he learns.
export const unreadDecisions = () => {
  const seen = localStore.get('read', []);
  return state.decidedAnswers.filter((answer) => !seen.includes(answer.id) && addDays(answer.decided, 7) >= today());
};

/** What he has failed twice or more on other days and does not dominate yet. The answers of today do not change it. */
export const failedBefore = () =>
  state.words.filter((word) => {
    const before = word.history.filter((entry) => entry[0] < today());
    const wrong = before.filter((entry) => entry[1] === 'wrong').length;
    return wrong > 1 && word.type !== 'concept' && !isOnHold(word) && before.at(-1)[1] !== 'right';
  });

export const hardWords = (count) =>
  shuffle(
    byUrgency(
      state.words.filter(
        (word) => word.history.length && !isOnHold(word) && isTypable(word) && countWords(word.item) < 5,
      ),
    ).slice(0, 14),
  ).slice(0, count);

const isInFocus = (word) =>
  state.dayPlan?.date === today() && state.dayPlan.focus.some((item) => normalize(item) === normalize(word.item));
