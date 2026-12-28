// The plan of the weeks until the exam, with what he has done and how he is going.
// Everything comes from what is saved, so it is the same on every device. The practices of a week are decided with what was
// known on its Monday, so they do not move while he trains.
import * as Agent from '../agent/index.js';
import {
  FOUR_SKILLS,
  MINUTES_FOR_FULL_TEST,
  PHASES,
  phaseOf,
  practicesOf,
  statusOf,
  STUDY_DAYS,
  targetBand,
  weeksUntil,
} from '../core/week-plan.js';
import { addDays, mondayOf, today } from '../lib/dates.js';
import { SUNDAY_PARTS, sundayExamOf } from './exam-progress.js';
import { FULL_PARTS } from './flow.js';
import { state } from './state.js';
import { dayCounts } from './streak.js';
import { areaOf, evidence, mapBefore } from './weak-points.js';

const FEWEST_ANSWERS = 5; // with less, a band says nothing
const RECENT_DAYS = 14; // what he did just before the plan started is good too
const MINUTES_A_DAY = 60;

const minutesADay = () => state.goal.minutes || MINUTES_A_DAY;

/** Has he answered enough of this skill between these two days? The second one does not count. */
function isMeasured(skill, from, before) {
  const answers = evidence().filter(
    ({ area, sub, date }) => area === skill && !sub && date >= addDays(from, -RECENT_DAYS) && date < before,
  );
  return answers.reduce((total, answer) => total + answer.n, 0) >= FEWEST_ANSWERS;
}

const bandBefore = (skill, day) => Agent.bandOfArea(skill, areaOf(skill, mapBefore(day)).mean);

/** now: his band today. needed: at the start of this week. target: at the end of it. Without a measure, only the skill. */
function progressOf(skill, weeks, i) {
  const tomorrow = addDays(today(), 1);
  const endOf = (week) => (week < i ? weeks[week + 1] : tomorrow);
  const since = weeks.findIndex((_, week) => week <= i && isMeasured(skill, weeks[0], endOf(week)));
  if (since < 0) return { skill, status: 'not measured' };
  const line = { base: bandBefore(skill, endOf(since)), goal: state.goal.band || 7, since, count: weeks.length };
  const now = bandBefore(skill, tomorrow);
  const needed = targetBand({ ...line, i: Math.max(since, i - 1) });
  return { skill, now, needed, target: targetBand({ ...line, i }), status: statusOf(now, needed) };
}

const isIn = (week, date) => date >= week && date < addDays(week, 7);

/** The practices of a skill in one week. The exams have their own line, and ten mixed questions are not a practice. */
const countPractices = (skill, week) =>
  state.sessions.filter(
    (mark) =>
      isIn(week, mark.date) &&
      mark.skill === skill &&
      (mark.band || mark.total) &&
      !/^app: (Full|Sunday|Ten questions)/.test(mark.topic || ''),
  ).length;

function examTask(phase, week) {
  if (PHASES[phase].full && minutesADay() >= MINUTES_FOR_FULL_TEST) {
    const done = state.sessions.filter((mark) => isIn(week, mark.date) && /^app: Full /.test(mark.topic || '')).length;
    return { name: 'full', done: Math.min(done, FULL_PARTS.length), total: FULL_PARTS.length };
  }
  if (phase === 'final') return null;
  const parts = sundayExamOf(week);
  return { name: 'weekly', done: SUNDAY_PARTS.filter(([part]) => parts[part]).length, total: SUNDAY_PARTS.length };
}

/** What to do in one week: { name, done, total }. */
function tasksOf(phase, week) {
  const map = mapBefore(week);
  const shares = Object.fromEntries(FOUR_SKILLS.map((skill) => [skill, areaOf(skill, map).share]));
  const practices = Object.entries(practicesOf(phase, minutesADay(), shares))
    .sort((a, b) => shares[b[0]] - shares[a[0]])
    .map(([name, total]) => ({ name, total, done: Math.min(total, countPractices(name, week)) }));
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i)).filter(dayCounts).length;
  const study = { name: 'days', done: Math.min(days, STUDY_DAYS), total: STUDY_DAYS };
  return [examTask(phase, week), ...practices, study].filter(Boolean);
}

/** The plan, or null without a day for the exam. i: the week of today. */
export function examPlan() {
  const { exam, from } = state.goal || {};
  if (!exam || exam < today()) return null;
  const weeks = weeksUntil(from && from <= today() ? from : today(), exam);
  const i = weeks.indexOf(mondayOf(today()));
  const phases = weeks.map((_, week) => phaseOf(week, weeks.length));
  return {
    weeks: weeks.map((monday, week) => ({ monday, phase: phases[week] })),
    i,
    phase: phases[i],
    skills: FOUR_SKILLS.map((skill) => progressOf(skill, weeks, i)),
    tasks: tasksOf(phases[i], weeks[i]),
  };
}
