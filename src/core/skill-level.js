// The level of each skill, calculated from everything that he has done: a whole exam part or one short answer.
// Arithmetic only. What is newer weighs more, and what is longer weighs more, so one bad day moves it and does not sink it.
import { bandFromMarks, roundToHalf } from './ielts-bands.js';

const TEN = /Ten questions/;
const NOT_OF_THE_EXAM = /Numbers and names|capitals/;
const WHOLE = 3; // a whole task weighs as three short answers
const MEMORY = 0.75; // each piece weighs 75% of the one after it
const LAST_QUESTIONS = 40; // as many as the exam has
const FEWEST_QUESTIONS = 5; // before that there is no band
const SURE = { pieces: [4, 10], questions: [15, 40] }; // with fewer than the first number it is only a first idea

export const CRITERIA = {
  speaking: ['fluency', 'vocabulary', 'grammar', 'pronunciation'],
  writing: ['task', 'coherence', 'vocabulary', 'grammar'],
};
export const hasCriteria = (skill) => skill in CRITERIA;

const byDate = (one, other) => (one.date < other.date ? -1 : one.date > other.date ? 1 : 0);

/** In the ten questions, only the questions of the exam count: a dictation or a phone number is another thing. */
function examMarks(skill, parts = {}) {
  const isOfTheExam = ([name]) => (skill === 'listening' ? name.startsWith('part ') : true);
  return Object.entries(parts)
    .filter(([, marks]) => Array.isArray(marks))
    .filter(isOfTheExam)
    .reduce(([right, total], [, marks]) => [right + marks[0], total + marks[1]], [0, 0]);
}

/** What each session says about a skill: { date, topic, band, weight } or { date, topic, right, total }. */
export function piecesOfSkill(skill, sessions) {
  const pieces = sessions.flatMap(({ date, skill: about, topic = '', band, correct, total, skills }) => {
    if (TEN.test(topic) && !hasCriteria(skill)) {
      const [right, asked] = examMarks(skill, skills?.[skill]);
      return asked ? [{ date, topic, right, total: asked }] : [];
    }
    if (about !== skill || NOT_OF_THE_EXAM.test(topic)) return [];
    if (band) return [{ date, topic, band, weight: TEN.test(topic) ? 1 : WHOLE }];
    return !hasCriteria(skill) && total ? [{ date, topic, right: correct, total }] : [];
  });
  return pieces.sort(byDate);
}

/** Of numbers with a weight, from the oldest to the newest. */
function fading(list) {
  let [sum, weights] = [0, 0];
  list.toReversed().forEach(({ value, weight }, i) => {
    const now = weight * MEMORY ** i;
    sum += value * now;
    weights += now;
  });
  return sum / weights;
}

function levelFromMarks(skill, pieces) {
  let [right, total] = [0, 0];
  for (const piece of pieces.toReversed()) {
    const room = Math.min(piece.total, LAST_QUESTIONS - total);
    right += (piece.right / piece.total) * room;
    total += room;
    if (total >= LAST_QUESTIONS) break;
  }
  return total < FEWEST_QUESTIONS ? null : bandFromMarks(skill, right, total);
}

function levelOf(skill, pieces) {
  const graded = pieces.filter((piece) => piece.band);
  if (graded.length) return fading(graded.map(({ band, weight }) => ({ value: band, weight })));
  return levelFromMarks(skill, pieces);
}

const sureness = (count, [first, enough]) => (count < first ? 'first idea' : count < enough ? 'early' : 'steady');

/**
 * @returns {{ level, last, before, points, pieces, questions, sure }}
 *   level: his band now, or null. points: one for each day with work, { date, level }. last: the newest piece
 *   before: the level before the last day. sure: "first idea", "early" or "steady"
 */
export function skillLevel(skill, sessions) {
  const pieces = piecesOfSkill(skill, sessions);
  const days = [...new Set(pieces.map((piece) => piece.date))];
  const points = days
    .map((date) => ({
      date,
      level: levelOf(
        skill,
        pieces.filter((piece) => piece.date <= date),
      ),
    }))
    .filter((point) => point.level);
  const questions = pieces.reduce((sum, piece) => sum + (piece.total || 0), 0);
  const weight = pieces.reduce((sum, piece) => sum + (piece.weight || 0), 0);
  return {
    level: points.at(-1)?.level ?? null,
    before: points.at(-2)?.level ?? null,
    last: pieces.at(-1) || null,
    ...{ points, pieces, questions },
    sure: hasCriteria(skill) ? sureness(weight, SURE.pieces) : sureness(questions, SURE.questions),
    missing: Math.max(0, FEWEST_QUESTIONS - questions),
  };
}

/** What is inside a skill. With criteria: { name, band, before }. With questions: { name, right, total, lastOk }. */
export function insideSkill(skill, sessions) {
  const rows = sessions.filter((session) => session.skills?.[skill]).sort(byDate);
  if (hasCriteria(skill)) {
    return CRITERIA[skill]
      .map((name) => {
        const values = rows
          .filter((row) => row.skills[skill][name])
          .map((row) => ({ value: row.skills[skill][name], weight: TEN.test(row.topic) ? 1 : WHOLE }));
        if (!values.length) return null;
        return {
          name,
          band: roundToHalf(fading(values)),
          before: values.length > 1 ? roundToHalf(fading(values.slice(0, -1))) : null,
          last: values.at(-1).value,
        };
      })
      .filter(Boolean);
  }
  const parts = {};
  for (const row of rows) {
    for (const [name, marks] of Object.entries(row.skills[skill])) {
      if (!Array.isArray(marks)) continue;
      const part = (parts[name] ??= { name, right: 0, total: 0 });
      part.right += marks[0];
      part.total += marks[1];
    }
  }
  return Object.values(parts).sort((a, b) => a.right / a.total - b.right / b.total || b.total - a.total);
}
