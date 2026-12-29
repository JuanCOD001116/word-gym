// The rules that decide if an answer is right.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bandFromMarks } from '../../src/core/ielts-bands.js';
import { exerciseId } from '../../src/core/exercises.js';
import { normalizeHeard } from '../../src/core/listening-answers.js';
import { NUMBER_SETS } from '../../src/core/number-drills.js';
import { closestVersion } from '../../src/core/sentence-check.js';
import { pickOne } from '../../src/lib/random.js';
import { nextNumber } from '../../src/store/number-level.js';
import { state } from '../../src/store/state.js';

const SAME = [
  ['£27.50', '27.50 pounds'],
  ['9.45', '9:45 am'],
  ['March 30', 'the 30th of March'],
  ['M14 5GQ', 'm145gq'],
  ['1,050', '1050'],
  ['07700 911463', '07700911463'],
  ['The library', 'library'],
];
const DIFFERENT = [
  ['13', '30'],
  ['9:45', '9:54'],
  ['3 March', '13 March'],
  ['Brathwaite', 'Brathwait'],
  ['27.50', '275'],
];

test('the same number or date, written in different ways', () => {
  for (const [a, b] of SAME) assert.equal(normalizeHeard(a), normalizeHeard(b), `${a} = ${b}`);
  for (const [a, b] of DIFFERENT) assert.notEqual(normalizeHeard(a), normalizeHeard(b), `${a} is not ${b}`);
});

test('every question of the numbers drill has an answer that the app accepts, and a natural sentence', () => {
  state.isDemo = true;
  for (let i = 0; i < 4000; i++) {
    const level = 1 + (i % 4);
    const kind = pickOne(NUMBER_SETS[level - 1]);
    const { say, a: answers } = nextNumber({ level, only: kind });
    assert.ok(answers.length && answers.every(normalizeHeard), `${kind}: ${say}`);
    assert.doesNotMatch(say, /undefined|NaN| {2}| \./, kind);
    assert.match(say, /[.]$/, kind);
  }
});

test('strict writing: a capital, a comma and a spelling mistake are all found', () => {
  const { er: errors } = closestVersion(
    'although it was late we kept walkin.',
    ['Although it was late, we kept walking.'],
    'x',
  );
  assert.deepEqual(errors.map((error) => error.kind).sort(), ['capital letter', 'punctuation', 'spelling']);
});

test('the id of an exercise is the same as in Python', () => {
  // The same three are in test_memory.py, in the private repository
  const exercises = [
    { k: 's', s: 'We {ran out of} milk.' },
    { k: 'c', s: '{} it rained, we left.', a: 'Although' },
    { k: 'r', from: 'He is rich.', s: '{Although he is rich}, he is sad.' },
  ];
  assert.deepEqual(exercises.map(exerciseId), ['plofjz', 'es5pu1', 'dwiolq']);
});

test('bands: 30 of 40 is a 7 in listening and in reading', () => {
  assert.equal(bandFromMarks('listening', 30, 40), 7);
  assert.equal(bandFromMarks('reading', 30, 40), 7);
  assert.equal(bandFromMarks('listening', 15, 40), 4.5);
  assert.equal(bandFromMarks('reading', 40, 40), 9);
});
