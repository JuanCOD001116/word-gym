// The shields and what is in the boxes: the same on every device, and the same in the vault.
import assert from 'node:assert/strict';
import test from 'node:test';
import { chanceOf, drawFind } from '../../src/core/draw.js';
import { runOfDays } from '../../src/core/shields.js';
import { addDays } from '../../src/lib/dates.js';

const FROM = '2027-01-01';

// Each letter is a day: x counts, . does not. The last one is today. Then: days in a row and shields.
// The vault has this table too, in tests/test_story.py. If it changes here, it changes there.
const RUNS = [
  ['x', 1, 0],
  ['xx.', 2, 0],
  ['xx.x', 1, 0],
  ['xxxxx', 5, 1],
  ['xxxxx.x', 6, 0],
  ['xxxxx..x', 1, 0],
  ['xxxxxxxxxxxxxxx', 15, 2],
  ['xxxxxxxxxx..x', 11, 0],
  ['xxxxx.', 5, 1],
  ['xxx.xx', 2, 1],
];

test('five days win a shield, and it covers a day without study', () => {
  for (const [days, inARow, shields] of RUNS) {
    const done = new Set([...days].map((letter, i) => letter === 'x' && addDays(FROM, i)));
    const run = runOfDays((day) => done.has(day), FROM, addDays(FROM, days.length - 1));
    assert.deepEqual([run.days, run.shields], [inARow, shields], days);
  }
  const covered = runOfDays((day) => day !== '2027-01-06', FROM, '2027-01-07').covered;
  assert.deepEqual(covered, ['2027-01-06']);
});

test('without a shield the streak ends, and he can know how long it was', () => {
  const run = runOfDays((day) => day <= '2027-01-04' || day >= '2027-01-08', FROM, '2027-01-09');
  assert.deepEqual([run.days, run.covered, run.lost], [2, [], { day: '2027-01-05', days: 4 }]);
});

const finds = Array.from({ length: 64 }, (_, i) => ({ id: `f${i}`, r: i < 40 ? 1 : i < 56 ? 2 : 3 }));

test('the box of a day has always the same, and never something that he has', () => {
  const owned = new Set();
  for (let i = 0; i < finds.length; i++) {
    const day = addDays(FROM, i);
    const find = drawFind(finds, owned, day);
    assert.equal(drawFind(finds, owned, day), find);
    assert.ok(!owned.has(find.id));
    owned.add(find.id);
  }
  assert.equal(drawFind(finds, owned, 'after the last one'), null);
});

test('the rare things are rare, and the chests are better than the boxes', () => {
  const share = (kind, rarity) => {
    const all = Array.from({ length: 2000 }, (_, i) => drawFind(finds, new Set(), `day ${i}`, kind).r);
    return all.filter((one) => one === rarity).length / all.length;
  };
  assert.ok(Math.abs(share('box', 1) - 0.68) < 0.05, `${share('box', 1)}`);
  assert.ok(Math.abs(share('box', 3) - 0.1) < 0.04);
  assert.equal(share('chest', 1), 0);
  assert.ok(share('chest', 3) > 0.5);
  assert.ok(chanceOf('a') >= 0 && chanceOf('a') < 1);
});
