// The weeks until the exam: what each one is for, what band he needs at the end of it and how much to practise.
// Arithmetic only. The numbers are estimates, and they change with his results.
import { addDays, mondayOf } from '../lib/dates.js';

export const FOUR_SKILLS = ['listening', 'reading', 'writing', 'speaking'];

/** What each kind of week is for. full: with a complete test. practice: the part of the time for the four skills. */
export const PHASES = {
  start: { title: 'Find your starting point', full: true, practice: 0.3 },
  build: { title: 'Build what is weakest', full: false, practice: 0.6 },
  check: { title: 'Halfway: measure yourself again', full: true, practice: 0.3 },
  rehearsal: { title: 'Rehearse the real exam', full: true, practice: 0.3 },
  final: { title: 'Light work, good sleep', full: false, practice: 0.3 },
};

export const STUDY_DAYS = 5; // of the seven: rest is training too
const FEWEST_WEEKS_FOR_A_CHECK = 6;
export const MINUTES_FOR_FULL_TEST = 60; // a day. With less, the short exam of Sunday is enough
const TOLERANCE = 0.25; // half of the smallest step between two bands

/** One practice with its correction, in minutes, and the most that is useful in a week. */
const PRACTICE = {
  listening: { minutes: 10, most: 7 },
  reading: { minutes: 20, most: 5 },
  writing: { minutes: 20, most: 4 },
  speaking: { minutes: 10, most: 7 },
};

/** The Mondays from the first week to the week of the exam. */
export function weeksUntil(from, exam) {
  const weeks = [];
  for (let monday = mondayOf(from); monday <= exam; monday = addDays(monday, 7)) weeks.push(monday);
  return weeks;
}

export function phaseOf(i, count) {
  if (i === count - 1) return 'final';
  if (i === 0) return 'start';
  if (i === count - 2) return 'rehearsal';
  return count >= FEWEST_WEEKS_FOR_A_CHECK && i === Math.floor((count - 1) / 2) ? 'check' : 'build';
}

/** The band that he needs at the end of week i: a straight line from his first measure to the goal, one week before the exam. */
export function targetBand({ base, goal, since, i, count }) {
  if (base >= goal) return goal;
  const last = Math.max(count - 2, since + 1);
  const share = Math.min(1, Math.max(0, (i - since) / (last - since)));
  return base + (goal - base) * share;
}

/** now: his band. needed: what he needed when this week started. */
export function statusOf(now, needed) {
  if (now >= needed + TOLERANCE) return 'ahead';
  return now >= needed - TOLERANCE ? 'on track' : 'behind';
}

/** How many practices of each skill this week. shares: { listening: 0.3… }, how much he needs each one. */
export function practicesOf(phase, minutesADay, shares) {
  const budget = minutesADay * STUDY_DAYS * PHASES[phase].practice;
  const sum = FOUR_SKILLS.reduce((total, skill) => total + shares[skill], 0) || 1;
  return Object.fromEntries(
    FOUR_SKILLS.map((skill) => {
      const { minutes, most } = PRACTICE[skill];
      const count = Math.round((budget * shares[skill]) / sum / minutes);
      return [skill, Math.min(most, Math.max(1, count))];
    }),
  );
}
