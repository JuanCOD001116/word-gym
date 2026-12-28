// What he needs most, from the numbers of agent/mastery.js.
import * as Agent from '../agent/index.js';
import { PARTS_OF_AREA, sortByScore } from '../core/areas.js';
import { QUESTION_NAMES, questionGroup } from '../core/ielts-questions.js';
import { isStructure } from '../core/word-state.js';
import { today } from '../lib/dates.js';
import { shuffle } from '../lib/random.js';
import { isOnHold } from './answers.js';
import { isListeningDone, isReadingDone } from './exam-progress.js';
import { state } from './state.js';

const listeningLevel = () => {
  const marks = state.sessions
    .filter((mark) => mark.skill === 'listening' && mark.total && /^app: (Listening|Sunday)/.test(mark.topic))
    .slice(-4);
  if (!marks.length) return 6;
  const share =
    marks.reduce((total, mark) => total + mark.correct, 0) / marks.reduce((total, mark) => total + mark.total, 0);
  return share > 0.85 ? 7.5 : share > 0.65 ? 7 : share > 0.45 ? 6.5 : 6;
};

// Near his level, and with the part and the questions that he needs most.
export const nextListening = (test = () => true) => {
  const lv = listeningLevel();
  return sortByScore(
    state.listenings.filter((listening) => !isListeningDone(listening) && test(listening)),
    (listening) =>
      Math.abs(listening.band - lv) * 0.6 +
      (state.audioIndex[listening.id] ? 0 : 0.3) -
      needOf('listening', `part ${listening.part}`) * 1.5 -
      questionKindsNeed('listening', listening) * 0.5,
  )[0];
};

/** "morning": without the answers of today, so the path of the day does not move while he trains. */
export function weakMap(morning) {
  const key = [
    today(),
    morning ? 1 : 0,
    state.goal?.band,
    state.sessions.length,
    state.writings.length,
    state.listenings.length,
    state.readings.length,
    state.words.reduce((total, word) => total + word.history.length, state.words.length),
  ].join();
  if (state.weakMapCache[morning ? 1 : 0]?.key === key) return state.weakMapCache[morning ? 1 : 0].map;
  const about = Object.fromEntries(
    [...state.listenings, ...state.readings].map((text) => [text.id, { part: text.part, band: text.band }]),
  );
  const all = Agent.evidence({ rows: state.words, marks: state.sessions, wrote: state.writings, texts: about });
  const known = {
    ...PARTS_OF_AREA,
    listening: PARTS_OF_AREA.listening.filter(
      (name) =>
        !/^part/.test(name) ||
        !state.listenings.length ||
        state.listenings.some((listening) => `part ${listening.part}` === name),
    ),
  };
  const map = Agent.skillMap(morning ? all.filter((answer) => answer.date < today()) : all, {
    today: today(),
    goal: state.goal?.band || 7,
    known,
    model: state.tunedModel || undefined,
  });
  state.weakMapCache[morning ? 1 : 0] = { key, map };
  return map;
}

export const areaOf = (name, map = weakMap()) => map.find((area) => area.area === name);

export const needOf = (area, sub) => areaOf(area).parts.find((part) => part.sub === sub)?.priority ?? 0.5;

export const topicNeed = (word) => needOf(isStructure(word) ? 'grammar' : 'words', word.topic || 'other');

const questionKindsNeed = (area, text) => {
  const needs = [...new Set(text.q.map((question) => QUESTION_NAMES[questionGroup(question)]))].map((name) =>
    needOf(area, name),
  );
  return needs.reduce((a, b) => a + b, 0) / needs.length;
};

export const readingLevel = () => {
  const reading = areaOf('reading');
  return reading.asked ? Math.max(5.5, Math.min(8, Agent.bandOf('reading', reading.mean) + 0.5)) : 6.5;
};

export const nextReading = ({ long = false, f: test = () => true } = {}) => {
  const lv = readingLevel();
  const texts = state.readings.filter((text) => !text.mine && !isReadingDone(text) && test(text));
  return (
    sortByScore(
      texts.filter((text) => !!text.long === long),
      (text) => Math.abs(text.band - lv) * 0.6 - questionKindsNeed('reading', text),
    )[0] || texts[0]
  );
};

/** Up to three weak topics, and one that he has not seen, so there is always something new. */
export function weakTopics(area) {
  const has = new Set(
    [...state.words, ...state.waitingWords]
      .filter((word) => !isOnHold(word) && isStructure(word) === (area === 'grammar') && word.type !== 'concept')
      .map((word) => word.topic || 'other'),
  );
  const parts = areaOf(area)
    .parts.map((part) => part.sub)
    .filter((part) => has.has(part));
  return { weak: parts.slice(0, 3), fresh: shuffle([...has].filter((part) => !parts.includes(part)))[0] || null };
}

export const unmeasuredSkills = (map = weakMap(true)) =>
  ['listening', 'reading', 'writing', 'speaking'].filter((area) => !areaOf(area, map).asked);
