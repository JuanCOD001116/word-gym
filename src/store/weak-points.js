// What he needs most, from the numbers of agent/mastery.js.
import * as Agent from '../agent/index.js';
import { PARTS_OF_AREA, sortByScore } from '../core/areas.js';
import { QUESTION_NAMES, questionGroup } from '../core/ielts-questions.js';
import { isStructure } from '../core/word-state.js';
import { addDays, today } from '../lib/dates.js';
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

const aboutTexts = () =>
  Object.fromEntries(
    [...state.listenings, ...state.readings].map((text) => [text.id, { part: text.part, band: text.band }]),
  );

/** Changes when he answers something or when new material arrives. */
const versionOfData = () =>
  [
    today(),
    state.goal?.band,
    state.sessions.length,
    state.writings.length,
    state.listenings.length,
    state.readings.length,
    state.words.reduce((total, word) => total + word.history.length, state.words.length),
  ].join();

/** What has already been calculated with the same data. */
function remember(name, calculate) {
  const version = versionOfData();
  if (state.weakMapCache.version !== version) state.weakMapCache = { version };
  return (state.weakMapCache[name] ??= calculate());
}

/** Every answer, as evidence for the calculation. */
export const evidence = () =>
  remember('evidence', () =>
    Agent.evidence({ rows: state.words, marks: state.sessions, wrote: state.writings, texts: aboutTexts() }),
  );

/** Every part that can be measured. Of listening, only the ones that have audios. */
function knownParts() {
  const hasAudio = (name) =>
    !/^part/.test(name) ||
    !state.listenings.length ||
    state.listenings.some((listening) => `part ${listening.part}` === name);
  return { ...PARTS_OF_AREA, listening: PARTS_OF_AREA.listening.filter(hasAudio) };
}

/** What was known when that day started. */
export const mapBefore = (day) =>
  remember(day, () =>
    Agent.skillMap(
      evidence().filter((answer) => answer.date < day),
      {
        today: day < today() ? day : today(),
        goal: state.goal?.band || 7,
        known: knownParts(),
        model: state.tunedModel || undefined,
      },
    ),
  );

/** "morning": without the answers of today, so the path of the day does not move while he trains. */
export const weakMap = (morning) => mapBefore(morning ? today() : addDays(today(), 1));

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

const FEWEST_ANSWERS = 5;
const TOO_OLD = 60; // days

/** The skills of the exam without a measure that says something: never, almost never or months ago. The first one, the weakest. */
export const unmeasuredSkills = (map = weakMap(true)) =>
  map
    .filter(({ area }) => ['listening', 'reading', 'writing', 'speaking'].includes(area))
    .filter(({ asked, ago }) => asked < FEWEST_ANSWERS || ago > TOO_OLD)
    .map(({ area }) => area);
