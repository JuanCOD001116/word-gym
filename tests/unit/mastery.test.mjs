// The weights: what he needs most.
import assert from 'node:assert/strict';
import test from 'node:test';
import { deal, evidence, newOfTen, readiness, reasonOf, skillMap, spread, tune } from '../../src/agent/mastery.js';

const T0 = '2027-01-10';
const mark = (skill, correct, total, more = {}) => ({
  date: '2027-01-09',
  skill,
  correct,
  total,
  topic: 'app: x',
  ...more,
});
const mapOf = (d, more) => skillMap(evidence(d), { today: T0, ...more });
const area = (m, a) => m.find((x) => x.area === a);

test('the weakest skill goes first, and what nobody has measured is not forgotten', () => {
  const m = mapOf({
    marks: [
      mark('listening', 12, 40),
      mark('reading', 33, 40),
      mark('writing', null, null, { band: 6.5 }),
      mark('speaking', null, null, { band: 6 }),
    ],
  });
  const at = (a) => m.findIndex((x) => x.area === a);
  assert.ok(at('listening') < at('speaking') && at('speaking') < at('reading'), m.map((x) => x.area).join());
  assert.equal(reasonOf(area(m, 'grammar')), 'never');
  assert.ok(area(mapOf({}), 'listening').priority > area(m, 'reading').priority);
  assert.ok(Math.abs(m.reduce((a, x) => a + x.share, 0) - 1) < 1e-9);
});
test('band 7 is 100%, and the scale never leaves 0 to 1', () => {
  assert.equal(readiness('listening', 30 / 40), 1);
  assert.equal(readiness('writing', 7 / 9).toFixed(3), '1.000');
  assert.equal(readiness('listening', 15 / 40).toFixed(1), '0.5');
  for (const a of ['listening', 'reading', 'writing', 'words']) {
    for (const p of [0, 0.01, 0.5, 0.999, 1]) {
      const r = readiness(a, p);
      assert.ok(r >= 0 && r <= 1, `${a} ${p} ${r}`);
    }
  }
});
test('three lucky answers do not make him an expert, and time brings doubt, not a better mark', () => {
  assert.ok(area(mapOf({ marks: [mark('reading', 3, 3)] }), 'reading').mean < 0.8);
  const now = area(mapOf({ marks: [mark('listening', 15, 40)] }), 'listening');
  const old = area(mapOf({ marks: [mark('listening', 15, 40, { date: '2026-08-11' })] }), 'listening');
  assert.ok(Math.abs(now.mean - old.mean) < 1e-9);
  assert.ok(old.doubt > now.doubt);
  assert.equal(reasonOf(old), 'old');
});
test('inside a skill, the part that fails most goes first', () => {
  const m = area(
    mapOf({
      marks: [
        mark('listening', 14, 24, { skills: { listening: { 'part 1': [7, 8], 'part 3': [2, 8], numbers: [5, 8] } } }),
      ],
    }),
    'listening',
  );
  assert.deepEqual(
    m.parts.map((p) => p.sub),
    ['part 3', 'numbers', 'part 1'],
  );
  const s = area(
    mapOf({
      marks: [
        mark('use of English', 3, 6, {
          topic: 'app: capitals and punctuation',
          skills: { sentences: { 'past perfect': [0, 3], 'past simple': [3, 3] } },
        }),
      ],
      wrote: [{ date: T0, text: 'i went to the park', errors: [{ kind: 'capital letter' }] }],
    }),
    'sentences',
  );
  assert.equal(
    s.parts.find((p) => p.sub === 'past perfect').priority > s.parts.find((p) => p.sub === 'past simple').priority,
    true,
  );
  assert.ok(s.parts.some((p) => p.sub === 'capital letter'));
});
test('a hard text is worth more than an easy one', () => {
  const of = (band) =>
    area(mapOf({ marks: [mark('reading', 5, 8, { topic: 'app: IELTS t' })], texts: { t: { band } } }), 'reading').mean;
  assert.ok(of(8) > of(6.5) && of(6.5) > of(5.5));
});
test('what he trains today rests for a while, so other things come', () => {
  const base = [mark('listening', 12, 40, { date: '2027-01-02' })];
  const m1 = area(mapOf({ marks: base }), 'listening');
  const m2 = area(mapOf({ marks: [...base, mark('listening', 3, 8, { date: T0 })] }), 'listening');
  assert.ok(m2.priority < m1.priority);
});
test('ten questions are dealt by need, and they always add up', () => {
  const m = [
    { area: 'listening', share: 0.4 },
    { area: 'speaking', share: 0.3 },
    { area: 'reading', share: 0.2 },
    { area: 'writing', share: 0.1 },
  ];
  assert.deepEqual(deal(m, 10), { listening: 4, speaking: 3, reading: 2, writing: 1 });
  assert.deepEqual(deal(m, 8, ['listening', 'reading']), { listening: 5, reading: 3 });
  for (const n of [1, 7, 8, 13]) {
    assert.equal(
      Object.values(deal(m, n)).reduce((a, b) => a + b),
      n,
    );
  }
  assert.deepEqual(deal(m, 5, []), {});
});
test('the time of the day is shared by need, and it is never more than he has', () => {
  const m = mapOf({ marks: [mark('listening', 10, 40)] });
  const act = (a) => ({ m: { reading: 15, writing: 12 }[a] || 5 });
  for (const min of [9, 30, 60, 120]) {
    const l = spread(m, min, (a, n) => (n > 2 ? null : act(a)));
    const sum = l.reduce((a, x) => a + x.m, 0);
    assert.ok(sum <= min + 1 && l.length, `${min}: ${sum}`);
  }
  assert.deepEqual(
    spread(m, 20, () => null),
    [],
  );
});
test('there is always something new: more when he does well', () => {
  const rows = (r) => [{ history: Array.from({ length: 20 }, () => ['2027-01-09', r]) }];
  assert.deepEqual([newOfTen(rows('right'), T0), newOfTen([], T0), newOfTen(rows('wrong'), T0)], [4, 3, 2]);
});

test('the model learns only with enough answers, and only if it guesses better', () => {
  const day = (n) => new Date(Date.UTC(2027, 0, 1 + n)).toISOString().slice(0, 10);
  const few = [
    { area: 'words', sub: 'x', date: day(0), share: 1, n: 1 },
    { area: 'words', sub: 'x', date: day(1), share: 1, n: 1 },
  ];
  assert.deepEqual([tune(few).learnt, tune(few).halfLife, tune([]).answers], [false, 45, 0]);
  const quick = Array.from({ length: 60 }, (_, i) => ({
    area: 'words',
    sub: 'x',
    date: day(i),
    share: i < 40 ? 0 : 1,
    n: 6,
  }));
  const m = tune(quick); // he learnt it suddenly: a short memory guesses better
  assert.ok(m.learnt && m.halfLife < 45 && m.error < m.usual, JSON.stringify(m));
  const still = Array.from({ length: 60 }, (_, i) => ({ area: 'words', sub: 'x', date: day(i), share: 0.7, n: 6 }));
  assert.ok(tune(still).halfLife >= 45);
});
