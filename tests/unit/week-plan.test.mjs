// The weeks until the exam: only arithmetic, so every case can be checked.
import assert from 'node:assert/strict';
import test from 'node:test';
import { phaseOf, practicesOf, statusOf, targetBand, weeksUntil } from '../../src/core/week-plan.js';

const phases = (count) => Array.from({ length: count }, (_, i) => phaseOf(i, count));
const equal = { listening: 0.25, reading: 0.25, writing: 0.25, speaking: 0.25 };

test('from the Monday of today to the week of the exam', () => {
  const weeks = weeksUntil('2026-12-28', '2027-02-20');
  assert.equal(weeks.length, 8);
  assert.equal(weeks.at(-1), '2027-02-15');
  assert.deepEqual(weeksUntil('2027-02-18', '2027-02-20'), ['2027-02-15']);
});

test('each week has its purpose, also with very little time', () => {
  assert.deepEqual(phases(8), ['start', 'build', 'build', 'check', 'build', 'build', 'rehearsal', 'final']);
  assert.deepEqual(phases(3), ['start', 'rehearsal', 'final']);
  assert.deepEqual(phases(2), ['start', 'final']);
  assert.deepEqual(phases(1), ['final']);
});

test('the band of each week goes in a straight line to the goal, one week before the exam', () => {
  const line = { base: 5, goal: 7, since: 0, count: 8 };
  assert.equal(targetBand({ ...line, i: 0 }), 5);
  assert.equal(targetBand({ ...line, i: 3 }), 6);
  assert.equal(targetBand({ ...line, i: 6 }), 7);
  assert.equal(targetBand({ ...line, i: 7 }), 7);
  assert.equal(targetBand({ ...line, base: 8, i: 2 }), 7); // he is already there
  assert.equal(targetBand({ ...line, since: 7, i: 7 }), 5); // measured for the first time in the last week
});

test('half of half a band is not a difference', () => {
  assert.equal(statusOf(6, 6.2), 'on track');
  assert.equal(statusOf(5.7, 6), 'behind');
  assert.equal(statusOf(6.3, 6), 'ahead');
});

test('the practices follow what he needs, fit in his time and never leave a skill out', () => {
  const build = practicesOf('build', 60, equal);
  assert.deepEqual(build, { listening: 5, reading: 2, writing: 2, speaking: 5 });
  const weak = practicesOf('build', 60, { ...equal, writing: 0.75 });
  assert.ok(weak.writing > build.writing && weak.speaking < build.speaking);
  assert.ok(Object.values(practicesOf('final', 15, equal)).every((count) => count === 1));
  assert.ok(practicesOf('build', 120, { ...equal, listening: 9 }).listening <= 7);
});
