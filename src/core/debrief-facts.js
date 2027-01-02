// What a practice means next to the ones before it. All the numbers of the report come from here: no AI, no page.
import { HABITS, habitsOf } from '../agent/index.js';
import { changesOf } from './feedback-card.js';
import { costOf, criterionOf } from './mistake-cost.js';
import { CRITERIA, hasCriteria, piecesOfSkill } from './skill-level.js';
import { addDays } from '../lib/dates.js';
import { countWords, lower } from '../lib/text.js';

const MOST = { mistakes: 6, examples: 3, clean: 3, misses: 6, words: 6, text: 900 };
const ENOUGH_WORDS = 25; // with fewer, "you did not repeat it" proves nothing
const ENOUGH_PIECES = 2;
const LONG_AGO = 45; // days: what he did before is another student

/** "earlier today", "yesterday" or "29 December". */
export function whenWas(date, today) {
  if (date === today) return 'earlier today';
  if (date === addDays(today, -1)) return 'yesterday';
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
}

const markText = ({ band, right, total }) => (band ? `band ${band}` : `${right} of ${total}`);
const round1 = (value) => Math.round(value * 10) / 10;

/** Each skill of this practice, next to the last time. */
function resultsOf(exams, sessions, today) {
  return exams.map(({ skill, band, right, total }) => {
    const before = piecesOfSkill(skill, sessions);
    const last = before.at(-1);
    const bands = before.map((piece) => piece.band).filter(Boolean);
    return {
      skill,
      result: markText({ band, right, total }),
      ...(last && { last_time: markText(last), when: whenWas(last.date, today) }),
      ...(band && last?.band && { change: round1(band - last.band) }),
      ...(band && bands.length >= ENOUGH_PIECES && { best: Math.max(...bands), worst: Math.min(...bands) }),
    };
  });
}

/** Each criterion of the examiner, now and the last time. */
function criteriaOf(skills, sessions) {
  return Object.entries(skills)
    .filter(([skill]) => hasCriteria(skill))
    .flatMap(([skill, marks]) =>
      CRITERIA[skill]
        .filter((name) => marks[name])
        .map((name) => {
          const last = sessions.findLast((session) => session.skills?.[skill]?.[name])?.skills[skill][name];
          return { skill, name, band: marks[name], ...(last && { last, change: round1(marks[name] - last) }) };
        }),
    );
}

const examplesOf = (cards, kind) =>
  cards.flatMap((card) =>
    changesOf(card)
      .filter((change) => change.kind === kind)
      .map(({ said, better, why }) => ({ said, better, why, date: card.date })),
  );

/** His mistakes by kind, the most expensive first. before: the days when the same thing happened. */
function mistakesOf(cards, earlier, today) {
  const kinds = [...new Set(cards.flatMap(changesOf).map((change) => change.kind))];
  return kinds
    .map((kind) => {
      const now = examplesOf(cards, kind);
      const old = examplesOf(earlier, kind);
      const days = [...new Set(old.map((example) => example.date))].sort();
      return {
        kind,
        name: HABITS[kind]?.name || kind,
        times: now.length,
        lowers: criterionOf(kind),
        cost: costOf(kind, now.length, days.length > 0),
        examples: now.slice(0, MOST.examples).map(({ said, better, why }) => ({ said, better, why })),
        ...(days.length && {
          before: {
            days: days.length,
            last: whenWas(days.at(-1), today),
            said: old.findLast((example) => example.date === days.at(-1)).said,
          },
        }),
      };
    })
    .sort((a, b) => b.cost - a.cost)
    .slice(0, MOST.mistakes);
}

/** What he usually does wrong and did not do today, if he said enough to prove it. */
function cleanOf(cards, earlier, today) {
  const words = cards.reduce((sum, card) => sum + countWords(card.said), 0);
  if (words < ENOUGH_WORDS) return [];
  const made = new Set(cards.flatMap(changesOf).map((change) => change.kind));
  const isWriting = cards.some((card) => card.from !== 'speaking');
  return habitsOf(earlier)
    .filter((habit) => habit.state !== 'closed' && !made.has(habit.habit))
    .filter((habit) => isWriting || !HABITS[habit.habit].written)
    .slice(0, MOST.clean)
    .map(({ name, last, examples: [example] }) => ({ name, last: whenWas(last, today), he_said: example.said }));
}

/** Questions with one right answer that he failed. again: he had failed the same one before. */
function missesOf(attempts, earlier, today) {
  return attempts.slice(0, MOST.misses).map(({ item, kind, ask, given, want }) => {
    const old = earlier.findLast((one) => one.item === item && lower(one.want || '') === lower(want || ''));
    return { item, exercise: kind, question: ask, given, want, ...(old && { again: whenWas(old.date, today) }) };
  });
}

/** What the last report asked him, and if he did it. */
function adviceOf(report, mistakes, clean, today) {
  if (!report?.focus) return null;
  const isRepeated = mistakes.some((mistake) => mistake.kind === report.focus);
  const isClean = clean.some((habit) => habit.name === HABITS[report.focus]?.name);
  return {
    when: whenWas(report.date, today),
    focus: HABITS[report.focus]?.name || report.focus,
    remember: report.remember,
    result: isRepeated ? 'it happened again' : isClean ? 'done: it did not happen' : 'not seen in this practice',
  };
}

/**
 * @param {object} practice  what the activity saves: round, exam, skills, feedback, attempts, answers, minutes
 * @param {{ sessions, cards, attempts, reports }} past  everything before it
 * @returns the facts of the report, or null if there is nothing to say about it
 */
export function debriefFacts(practice, { sessions, cards, attempts, reports }, { today, goal = 7 }) {
  const isRecent = ({ date }) => date >= addDays(today, -LONG_AGO);
  const earlier = cards.filter(isRecent);
  const now = (practice.feedback || []).map((card) => ({ ...card, date: today }));
  const exams = [practice.exam || []].flat();
  const mistakes = mistakesOf(now, earlier, today);
  const clean = cleanOf(now, earlier, today);
  const misses = missesOf(practice.attempts || [], attempts, today);
  if (!exams.length && !now.length && !misses.length) return null;
  const advice = adviceOf(reports.at(-1), mistakes, clean, today);
  return {
    activity: practice.round,
    goal,
    minutes: practice.minutes,
    results: resultsOf(exams, sessions, today),
    criteria: criteriaOf(practice.skills || {}, sessions),
    mistakes,
    clean,
    misses,
    forgotten_words: (practice.answers || [])
      .filter((answer) => answer.result === 'wrong')
      .slice(0, MOST.words)
      .map((answer) => answer.item),
    texts: now.map(({ from, ask, said }) => ({ from, ask, said: said.slice(0, MOST.text) })),
    ...(advice && { last_advice: advice }),
  };
}
