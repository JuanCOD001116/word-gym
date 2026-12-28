// Which day an activity counts for. The hours are the ones of Colombia.
import assert from 'node:assert/strict';
import test from 'node:test';
import { studyDay } from '../../src/core/study-day.js';
import { dayOf, minuteOfDay } from '../../src/lib/dates.js';

const at = (moment) => Date.parse(`${moment}:00-05:00`);

const CASES = [
  ['2026-12-29T23:58', '2026-12-30T00:20', '2026-12-29', 'he started before midnight'],
  ['2026-12-29T23:58', '2026-12-30T00:59', '2026-12-29', 'the longest activity is one hour'],
  ['2026-12-29T23:58', '2026-12-30T01:00', '2026-12-30', 'he left it open'],
  ['2026-12-30T00:01', '2026-12-30T00:20', '2026-12-30', 'he started after midnight'],
  ['2026-12-29T18:00', '2026-12-29T18:30', '2026-12-29', 'a normal day'],
  ['2026-12-28T23:58', '2026-12-30T00:20', '2026-12-30', 'open since two days ago'],
  ['2026-12-31T23:59', '2027-01-01T00:05', '2026-12-31', 'the last minute of the year'],
];

test('what he starts before midnight counts for that day, and only for that one', () => {
  for (const [start, end, day, why] of CASES) assert.equal(studyDay(at(start), at(end)), day, why);
});

test('the day and the minutes are the ones of Colombia, wherever the computer is', () => {
  assert.equal(dayOf(at('2026-12-29T23:59')), '2026-12-29');
  assert.equal(minuteOfDay(at('2026-12-30T00:00')), 0);
  assert.equal(minuteOfDay(at('2026-12-29T22:46')), 22 * 60 + 46);
});
