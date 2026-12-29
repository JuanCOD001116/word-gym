// One rule to know if he has a word already, and one way to name what he has seen. The vault does the same in Python.
import assert from 'node:assert/strict';
import test from 'node:test';
import { kindOfEnding, kindOfText, pairGroups } from '../../src/core/lesson-kinds.js';
import { isSameWord } from '../../src/core/same-word.js';
import { findWord } from '../../src/store/answers.js';
import { nextUnasked } from '../../src/store/prompts.js';
import { nextSounds } from '../../src/store/sounds.js';
import { state } from '../../src/store/state.js';

// obsidian-estudio has these tables too, in tests/test_growth.py. If they change here, they change there.
const SAME = [
  ['to switch on', 'switched on'],
  ['To Deal With', 'deal with'],
  ['to run out of', 'ran out of'],
  ['to turn down', 'to turn something down'],
  ['to keep your chin up', "keep one's chin up"],
  ['to be under the weather', 'under the weather'],
  ['down-to-earth', 'down to earth'],
  ['a rule of thumb', 'rule of thumb'],
  ['to put off', 'putting off'],
  ['to try on', 'tried on'],
  ['to make up', 'making up'],
  ['consumer (consume)', 'consumer'],
  ['to turn yourself in', 'turned himself in'],
  ['scarce', 'Scarce.'],
];
const DIFFERENT = [
  ['to run out', 'to run in'],
  ['to run', 'to run out'],
  ['to run out', 'to run out of'],
  ['custom', 'customs'],
  ['to bore', 'boring'],
  ['to look after', 'to look up'],
  ['to break down', 'to break it down'],
  ['to put on', 'to put up'],
  ['to suspect someone (of)', 'a suspect'],
];

test('two ways to write the same word, and two that are different', () => {
  for (const [one, other] of SAME) assert.ok(isSameWord(one, other), `${one} / ${other}`);
  for (const [one, other] of DIFFERENT) assert.ok(!isSameWord(one, other), `${one} / ${other}`);
});

test('the exact word wins', () => {
  state.words = [{ item: 'to run out of' }, { item: 'to switch on' }];
  state.waitingWords = [{ item: 'switched on' }];
  assert.equal(findWord('switched on').item, 'switched on');
  assert.equal(findWord('switching on').item, 'to switch on');
  assert.equal(findWord('to run out'), undefined);
});

// [what he sees, its name in seen.json], calculated by the vault
const PROMPTS = [
  [{ t: 'Home', q: ['x'] }, 'n0mxf2'],
  ['how a lift works', 'cv2kp'],
  [{ id: 't2-1', q: 'Should museums be free?', type: 'opinion' }, '17fakgb'],
  [{ title: 'Water, in £', kind: 'line', x: [] }, 'hlzoc6'],
];
const SOUNDS = [
  [{ a: 'ship', b: 'sheep' }, '1rlkjhs'],
  [{ w: 'worked', e: '/t/' }, '19g7lnl'],
  [{ pair: ['one month', 'four months'] }, '122w9rm'],
  [{ s: ['pho', 'to', 'graph'], i: 0 }, '1xt1ylt'],
  [{ p: 'turn it off', how: 'x' }, '1wrkyou'],
  [{ s: 'The three brothers thought.', focus: 'th' }, 'y0mmhk'],
];

test('the app and the vault give the same name to what he has seen, and it does not come first again', () => {
  state.isDemo = true;
  state.seenExercises = {};
  for (const [prompt, id] of PROMPTS) {
    nextUnasked('part1', [prompt]);
    assert.ok(state.seenExercises[`${id}:talk`], id);
  }
  const names = ['a', 'b', 'c'].map((t) => ({ t }));
  const asked = Array.from({ length: 3 }, () => nextUnasked('cards', names).t);
  assert.deepEqual(asked.sort(), ['a', 'b', 'c']);

  state.seenExercises = Object.fromEntries(
    SOUNDS.map(([, id], i) => [`${id}:pairs`, [`2027-01-0${i + 1}`, i === 4 ? 'w' : 'r']]),
  );
  state.soundsLab.pairs = [...SOUNDS.map(([sound]) => sound), { a: 'new', b: 'knew' }];
  const order = nextSounds('pairs', 9);
  assert.equal(order[0].a, 'new'); // the one that he has not heard
  assert.equal(order[1].p, 'turn it off'); // the one that he failed
  assert.equal(order[2].a, 'ship'); // and then the oldest
});

test('each thing belongs to one lesson, with the same name as in the vault', () => {
  const text = (more, question = {}) => kindOfText({ q: [{ t: 'tfn', ...question }], ...more });
  assert.equal(text({ long: true, lists: { headings: [] } }), 'long');
  assert.equal(text({ lists: { headings: [] } }), 'headings');
  assert.equal(text({ lists: { words: [] } }, { yn: 1 }), 'summary');
  assert.equal(text({}, { yn: 1 }), 'opinions');
  assert.equal(text({}), 'short');
  assert.deepEqual([{ e: '/ɪd/' }, { pair: ['a', 'b'] }].map(kindOfEnding), ['id', 'sentences']);
  const pairs = [
    { a: 'ship', b: 'sheep', tip: '1' },
    { a: 'year', b: 'jeer', tip: '2' },
    { a: 'live', b: 'leave', tip: '1' },
  ];
  assert.deepEqual(Object.keys(pairGroups(pairs)), ['ship-sheep', 'year-jeer']);
  assert.equal(pairGroups(pairs)['ship-sheep'].length, 2);
});
