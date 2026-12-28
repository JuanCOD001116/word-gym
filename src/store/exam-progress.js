// What he has done of the exam: texts, listenings, Sundays and the bands of each week.
import { bandFromMarks } from '../core/ielts-bands.js';
import { mondayOf, today } from '../lib/dates.js';
import { state } from './state.js';

export const isReadingDone = (text) =>
  Object.values(state.doneByDay).some(
    (done) =>
      done.has(`IELTS ${text.id}`) ||
      done.has(`Sunday reading ${text.id}`) ||
      [...done].some((name) => /^Full \S+ r\d /.test(name) && name.endsWith(` ${text.id}`)),
  );

export const isListeningDone = (text) =>
  Object.values(state.doneByDay).some(
    (done) =>
      ['Listening ', 'Sunday listening ', 'Sunday talk '].some((kind) => done.has(kind + text.id)) ||
      [...done].some((name) => /^Full \S+ l\d /.test(name) && name.endsWith(` ${text.id}`)),
  );

export const SUNDAY_PARTS = [
  ['listening', 'ear', 'Listening: a phone call', '4 min', /^app: Sunday listening /],
  ['talk', 'ear', 'Listening: a talk', '4 min', /^app: Sunday talk /],
  ['reading', 'book', 'Reading: one text', '15 min', /^app: Sunday reading /],
  ['language', 'bell', 'Language: 12 questions', '6 min', /^app: Sunday language/],
  ['writing', 'pen', 'Writing: two paragraphs', '18 min', /^app: Sunday writing/],
  ['speaking', 'chat', 'Speaking: five questions', '8 min', /^app: Sunday speaking/],
];

export const sundayExamOf = (week = mondayOf(today())) =>
  Object.fromEntries(
    SUNDAY_PARTS.map(([key, , , , re]) => [
      key,
      state.sessions
        .filter(
          (mark) =>
            mondayOf(mark.date) === week &&
            re.test(mark.topic) &&
            mark.skill === ({ talk: 'listening', language: 'vocabulary' }[key] || key),
        )
        .at(-1),
    ]),
  );

export function isSundayExamDone() {
  const parts = sundayExamOf();
  return SUNDAY_PARTS.every(([key]) => parts[key]);
}

/** One point for each week: the marks of the exam zone, or the band that somebody gave. */
export function weeklyBands(skill) {
  const weeks = {};
  for (const mark of state.sessions) {
    if (mark.skill !== skill || /Numbers and names|capitals|Ten questions/.test(mark.topic || '')) continue;
    const sum = (weeks[mondayOf(mark.date)] ??= { r: 0, t: 0, b: [] });
    if (mark.band) sum.b.push(mark.band);
    else if (mark.total >= 5) {
      sum.r += mark.correct;
      sum.t += mark.total;
    }
  }
  return Object.entries(weeks)
    .map(([week, marks]) => ({
      w: week,
      v: marks.b.length
        ? marks.b.reduce((a, b) => a + b) / marks.b.length
        : marks.t
          ? bandFromMarks(skill, marks.r, marks.t)
          : null,
      n: marks.b.length
        ? `${marks.b.length} ${marks.b.length === 1 ? 'piece' : 'pieces'}`
        : `${marks.r} of ${marks.t} right`,
    }))
    .filter((point) => point.v)
    .sort((a, b) => (a.w < b.w ? -1 : 1));
}

export const daysToExam = () =>
  state.goal?.exam ? Math.round((new Date(state.goal.exam) - new Date(today())) / 864e5) : null;
