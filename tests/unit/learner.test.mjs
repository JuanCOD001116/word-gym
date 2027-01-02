// The model that learns from his answers: it has to find what is there, and never work before it has earned it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { guess, judge, plainGuess, replay, signalsOf, train } from '../../src/agent/learner.js';

const WORDS = [
  {
    item: 'scarce',
    topic: 'nature',
    cefr: 'B2',
    history: [
      ['2027-01-02', 'right', 'app', 'recall'],
      ['2027-01-05', 'wrong', 'app', 'gap'],
    ],
  },
  { item: 'drought', topic: 'nature', cefr: 'C1', history: [['2027-01-03', 'right', 'app', 'recall']] },
  { item: 'although', topic: 'links', history: [['2027-01-04', 'wrong', 'app', 'taught']] },
];

test('the signals are what was known one second before the answer', () => {
  assert.deepEqual(signalsOf(WORDS[0], { mode: 'recall', level: 3 }, WORDS, '2027-01-08'), {
    ...{ right: 1, wrong: 1, last: 0, days: 3, cefr: 3, hard: 3, alone: 1 },
    ...{ topic: [1, 1], all: [1, 2] },
  });
  assert.equal(signalsOf({ item: 'new' }, { mode: 'recognise' }, WORDS, '2027-01-08').last, null);
});

test('the old answers are asked again without looking at the future, and the lessons do not count', () => {
  const rows = replay(WORDS);
  assert.deepEqual(rows.map((row) => row.date).sort(), ['2027-01-02', '2027-01-03', '2027-01-05']);
  const first = rows.find((row) => row.date === '2027-01-02').was;
  assert.deepEqual([first.last, first.topic, first.all], [null, [0, 0], [0, 0]]);
  assert.equal(replay(WORDS, '2027-01-03').length, 1); // from that day, the diary knows more
});

/** A student who only fails the questions without options. Always the same one, so the test never changes. */
function student(count, hiddenRule) {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, (_, i) => {
    const alone = random() < 0.5 ? 1 : 0;
    const was = { right: 2, wrong: 2, last: 1, days: 2, cefr: 3, hard: 2, alone, topic: [6, 12], all: [10, 20] };
    const isRight = random() < (hiddenRule ? (alone ? 0.15 : 0.9) : 0.5);
    return {
      date: `2027-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`,
      result: isRight ? 'right' : 'wrong',
      was,
    };
  });
}

test('it finds what makes him fail', () => {
  const weights = train(student(200, true));
  const was = student(1, true)[0].was;
  assert.ok(guess(weights, { ...was, alone: 0 }) > 0.75);
  assert.ok(guess(weights, { ...was, alone: 1 }) < 0.35);
  assert.equal(plainGuess({ ...was, alone: 0 }), plainGuess({ ...was, alone: 1 })); // the plain rule cannot see it
});

test('it only works when it has enough answers and guesses better than the plain rule', () => {
  const ready = judge(student(330, true));
  assert.equal(ready.live, true);
  assert.ok(ready.error < ready.plain);
  assert.equal(judge(student(200, true)).live, false); // good, but with few answers
  assert.equal(judge(student(330, false)).live, false); // nothing to find
  assert.deepEqual([judge([]).live, judge([]).weights], [false, null]);
});
