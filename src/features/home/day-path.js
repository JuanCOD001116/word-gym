// The path of the day: what to do with the time that he has, weakest first.
import * as Agent from '../../agent/index.js';
import { AREAS_UI, DEALT_QUESTIONS, partName, reasonText, TALK_KIND, weakestPart } from '../../core/areas.js';
import { isStructure } from '../../core/word-state.js';
import { withMissions } from './missions.js';
import { today, weekday } from '../../lib/dates.js';
import { html } from '../../lib/html.js';
import { localStore } from '../../lib/local-store.js';
import { canSpeak } from '../../services/speech.js';
import { examPlan } from '../../store/exam-plan.js';
import { isReadingDone, isSundayExamDone } from '../../store/exam-progress.js';
import { dueWords } from '../../store/selection.js';
import { state } from '../../store/state.js';
import { areaOf, unmeasuredSkills, weakMap, weakTopics } from '../../store/weak-points.js';

const DAY_OPTIONS = [
  [15, '15 min'],
  [60, '1 hour'],
  [120, '2 hours'],
];

const minutesOfDay = () => localStore.get('dayMin', 60);

const A_LOT = 120; // minutes

/**
 * What to do for each area: { m: minutes, go: what the button starts, t: title }. Null if there is nothing to do.
 * times: how many of this area are already in the path. part: its weakest part.
 */
const ACTIVITIES = {
  listening({ name, times, part }) {
    if (!state.listenings.length) return null;
    if (!times) return { m: 7, go: 'best:listening', t: `${name}: ${part || 'one audio'}` };
    if (part === 'dictation') return { m: 7, go: 'hear', t: `${name}: one audio` };
    return { m: 5, go: 'listen', t: `${name}: dictation`, s: 'Write every word that you hear' };
  },
  reading({ name, minutes, part }) {
    if (!state.readings.length) return null;
    const hasLongText = state.readings.some((text) => text.long && !isReadingDone(text));
    if (minutes >= A_LOT && hasLongText) {
      return { m: 20, go: 'best:reading:20', t: `${name}: a text of the real length` };
    }
    return { m: 15, go: 'best:reading', t: `${name}: ${part || 'one text'}` };
  },
  writing({ name, times, minutes, part, canCorrect }) {
    if (!canCorrect || times) return null;
    const isTask1 = part === 'task 1';
    if (minutes >= A_LOT) return { m: 40, go: 'best:writing:40', t: `${name}: ${isTask1 ? 'task 1' : 'a full essay'}` };
    return { m: 12, go: 'best:writing', t: `${name}: ${isTask1 ? 'task 1' : 'one good paragraph'}` };
  },
  speaking({ name, part, canCorrect }) {
    if (!canCorrect) return null;
    return { m: 6, go: part ? `talk-${TALK_KIND[part]}` : 'best:speaking', t: `${name}: ${part || 'part 2'}` };
  },
  sounds({ name, weakest }) {
    if (!canSpeak || !state.soundsLab.pairs.length) return null;
    return { m: 4, go: 'best:sounds', t: `${name}: ${weakest ? partName(weakest) : 'sounds'}` };
  },
  sentences: ({ reason }) => ({ m: 5, go: 'write', t: 'Repair shop', s: `Fix sentences. ${reason}` }),
  words: ({ name }) => ({ m: 6, go: 'best:words', t: `${name}: ${weakTopics('words').weak[0] || 'something new'}` }),
  grammar: ({ name }) => ({
    m: 6,
    go: 'best:grammar',
    t: `${name}: ${weakTopics('grammar').weak[0] || 'something new'}`,
  }),
};

/** One activity for an area, the n-th time in the same day. Null if it has enough or there is nothing to do. */
function activityFor(area, times, minutes, map = weakMap(true)) {
  const most = (minutes >= A_LOT ? 2 : 1) + (['words', 'grammar'].includes(area) ? 1 : 0);
  if (times >= most) return null;
  const measured = areaOf(area, map);
  const weakest = weakestPart(measured, times);
  const reason = reasonText(measured);
  const activity = ACTIVITIES[area]({
    name: AREAS_UI[area][0],
    times,
    minutes,
    weakest,
    part: weakest?.sub,
    reason,
    canCorrect: state.geminiKey || state.isDemo,
  });
  return activity && { s: reason, ...activity };
}

/** Has he done it today? The marks of today say it, so it is the same on every device. */
function isAreaDone(area, count) {
  const done = state.doneByDay[today()] || new Set();
  const skill = area === 'sounds' ? 'pronunciation' : area;
  if (['words', 'grammar'].includes(area)) return [...done].some((name) => name === `Weakest ${area}`);
  if (area === 'sentences') return done.has('Repair shop');
  return (
    state.sessions.filter(
      (mark) =>
        mark.date === today() && mark.skill === skill && !/Ten questions/.test(mark.topic) && (mark.band || mark.total),
    ).length > count
  );
}

/** One step for an area. times: how many of the same area are before it. */
const stepOf = ({ area, go, t: title, s: details, m: time }, times) => ({
  m: go,
  t: title,
  s: `${details}. ${time} min`,
  i: AREAS_UI[area][1],
  done: isAreaDone(area, times),
  minutes: time,
  isWeakest: true,
});

/** How many skills to measure in one day: a bit each day, so it is never a whole exam. */
const mostToMeasure = (minutes) => (minutes >= A_LOT ? 3 : minutes >= 60 ? 2 : 1);

/**
 * The skills of the exam that nobody has measured lately go into the path, weakest first. With only 15 minutes, one, and the
 * shortest first.
 */
function measuringActivities(map, minutes) {
  const activities = unmeasuredSkills(map)
    .map((area) => ({ area, ...activityFor(area, 0, minutes, map) }))
    .filter((activity) => activity.go);
  if (minutes < 60) activities.sort((a, b) => a.m - b.m);
  return activities.slice(0, mostToMeasure(minutes)).map((activity) => ({
    ...activity,
    t: `Measure your ${AREAS_UI[activity.area][0].toLowerCase()}`,
    s: 'We do not know your level yet',
  }));
}

/** The exam goes in the path on Sundays, when it is time to do a long thing. */
function sundayStep() {
  const exam = examPlan()?.tasks.find(({ name }) => name === 'full');
  if (exam && exam.done < exam.total) {
    const parts = `${exam.done} of ${exam.total} parts done`;
    return {
      m: 'full',
      t: 'A complete test',
      s: `${parts}. Do as many as you can`,
      i: 'exam',
      done: false,
      minutes: 50,
    };
  }
  return {
    m: 'weekly',
    t: 'Sunday exam',
    s: 'A bit of each skill. One hour, in parts',
    i: 'exam',
    done: isSundayExamDone(),
    minutes: 50,
  };
}

/** The steps that are there every day, whatever is weakest. */
function fixedSteps(map, minutes) {
  const done = state.doneByDay[today()] || new Set();
  const due = dueWords().filter((word) => word.history.length).length;
  const saved = state.savedWords.length;
  const steps = [
    {
      m: 'ten',
      t: 'Ten questions, weakest first',
      s: `${tenSummary(map)}. 10 min`,
      i: 'spark',
      done: done.has('Ten questions'),
      minutes: 8,
    },
    {
      m: 'today',
      t: "Today's round",
      s: `${due ? `${due} due, plus something new` : 'Something new for you'}. 6 min`,
      i: 'sun',
      done: done.has("Today's round"),
      minutes: 6,
    },
  ];
  if (saved || done.has('words explained')) {
    steps.push({
      m: 'learn',
      t: 'Learn what you saved',
      s: `${saved} to explain. 1 min each`,
      i: 'spark',
      done: !saved,
      minutes: minutes > 15 ? 3 : 0,
    });
  }
  if (minutes >= 60 && weekday() === 0) steps.push(sundayStep());
  return steps;
}

/** The path: the three missions, the steps of every day, and the rest of the time dealt by what he needs most. */
export function dayPath() {
  const minutes = minutesOfDay();
  const map = weakMap(true);
  const measuring = measuringActivities(map, minutes);
  const [ten, ...others] = fixedSteps(map, minutes);
  // With 15 minutes there is no time for both, and a real practice says more than two mixed questions.
  const first = minutes < 60 && measuring.length ? [] : [ten];
  const steps = [...first, ...measuring.map((activity) => stepOf(activity, 0)), ...others];
  const times = Object.fromEntries(measuring.map(({ area }) => [area, 1]));
  const left = minutes - steps.reduce((sum, step) => sum + step.minutes, 0);
  const next = (area, count) =>
    activityFor(area, count + (measuring.some((one) => one.area === area) ? 1 : 0), minutes, map);
  for (const activity of Agent.spread(map, left, next)) {
    const before = times[activity.area] || 0;
    times[activity.area] = before + 1;
    steps.push(stepOf(activity, before));
  }
  return withMissions(steps);
}

const tenSummary = (map) =>
  `${Object.entries(Agent.deal(map, DEALT_QUESTIONS, areasToAsk()))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([area, count]) => `${count} ${AREAS_UI[area][0].toLowerCase()}`)
    .join(', ')}, and new things`;

export const dayOptionsView = () =>
  html`<div class="pills day1" role="group" aria-label="How much time do you have today?">
    ${DAY_OPTIONS.map(([minutes, label]) => html`<button data-day="${minutes}" aria-pressed="${minutesOfDay() === minutes}">${label}</button>`).join('')}
  </div>`;

/** Which areas can give a question now. */
export const areasToAsk = () =>
  Object.keys(AREAS_UI).filter(
    (area) =>
      ({
        listening: canSpeak || state.listenings.length > 0,
        reading: state.readings.length > 0,
        speaking: state.geminiKey || state.isDemo,
        writing: (state.geminiKey || state.isDemo) && state.prompts.task2.length > 0,
        sounds: canSpeak && state.soundsLab.pairs.length > 0,
        grammar: state.words.some((word) => isStructure(word) && word.history.length),
        words: state.words.some((word) => !isStructure(word) && word.history.length),
        sentences: true,
      })[area],
  );
