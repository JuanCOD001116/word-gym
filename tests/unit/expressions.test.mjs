// The whole expression when he touches one of its words, together or with something in the middle.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { finderRequest, readFound } from '../../src/agent/finder.js';
import { expressionAt, pickFrom, pickWords, placesOf, sentenceAt } from '../../src/core/expressions.js';

const TEXT = 'She looked at it. “You will not switch it on. Bear it in mind.” Then she switched on the light.';
const EXPRESSIONS = [
  { in: 'switch (it) on', item: 'to switch on' },
  { in: 'Bear (it) in mind', item: 'to bear in mind' },
  { in: 'in mind', item: 'in mind' },
  { in: 'switched on', item: 'to switch on' },
];
const touch = (word) => TEXT.indexOf(word) + 1;
const itemAt = (offset) => expressionAt(TEXT, offset, EXPRESSIONS)?.expression.item;

test('any piece of the expression gives the whole one', () => {
  assert.equal(itemAt(touch('switch it')), 'to switch on');
  assert.equal(itemAt(touch('on. Bear')), 'to switch on');
  assert.equal(itemAt(touch('switched')), 'to switch on');
  assert.equal(itemAt(touch('mind')), 'to bear in mind'); // the longest one
});

test('the word in the middle and the words outside are only words', () => {
  assert.equal(itemAt(touch('it on')), undefined);
  assert.equal(itemAt(touch('looked')), undefined);
  assert.deepEqual(placesOf('a season', 'on'), []);
});

test('the sentence of a place', () => {
  const at = (text, offset) => text.slice(sentenceAt(text, offset).start, sentenceAt(text, offset).end);
  assert.equal(at(TEXT, touch('switch it')), 'You will not switch it on.');
  assert.equal(at(TEXT, touch('mind')), 'Bear it in mind.');
  assert.equal(at('No end', 6), 'No end');
  const hard = 'Dr. Muir paid 3.5 per cent. “Really?” she said. It was over.';
  assert.equal(at(hard, 6), 'Dr. Muir paid 3.5 per cent.');
  assert.equal(at(hard, 40), 'Really?” she said.');
});

test('one touch is a word, and a selection is all the words that it has a part of', () => {
  const one = pickFrom(TEXT, touch('switch it'));
  assert.deepEqual([one.text, one.sentence, one.from, one.to], ['switch', 'You will not switch it on.', 3, 3]);
  assert.equal(one.sentence.slice(one.start, one.end), 'switch');
  const some = pickFrom(TEXT, TEXT.indexOf('itch it on'), TEXT.indexOf('on. Bear') + 2);
  assert.equal(some.text, 'switch it on');
  const two = pickFrom(TEXT, TEXT.indexOf('on. Bear'), TEXT.indexOf('mind') + 4);
  assert.equal(two.text, 'on. Bear it in mind');
  assert.equal(two.sentence, 'You will not switch it on. Bear it in mind.');
  assert.equal(pickFrom('a  —  b', 3), null);
  assert.equal(pickFrom('  \n  The end', 7).text, 'The');
  assert.equal(pickWords('to be, or not', 1, 1).text, 'be');
});

const SENTENCE = 'The team carried the study out in 2019, and it went out.';
const pick = (text) => {
  const start = SENTENCE.indexOf(text);
  return { sentence: SENTENCE, start, end: start + text.length };
};
const RAW = { pieces: ['carried', 'out'], item: 'to carry out', type: 'phrasal', cefr: 'B2', meaning: 'to do' };

test('the AI receives the sentence with his marks', () => {
  const book = { coachText: '## finder\nRULES', contract: { finder: { type: 'OBJECT' } } };
  const { system, input } = finderRequest({ ...book, picked: pick('study') });
  assert.equal(system, 'RULES');
  assert.match(input, /carried the «study» out/);
  assert.throws(() => finderRequest({ ...book, contract: {}, picked: pick('study') }));
});

test('what the AI says has to be in the sentence, and around what he touched', () => {
  const found = readFound(RAW, pick('carried the study'));
  assert.deepEqual(
    found.pieces.map(({ start, end }) => SENTENCE.slice(start, end)),
    ['carried', 'out'],
  );
  assert.equal(found.item, 'to carry out');
  assert.ok(readFound(RAW, pick('study')));
  assert.throws(() => readFound(RAW, pick('went')), /did not touch/);
  assert.throws(() => readFound({ ...RAW, pieces: ['carry', 'on'] }, pick('carried')));
  assert.throws(() => readFound({ ...RAW, pieces: ['tea'] }, pick('team'))); // only whole words
  assert.throws(() => readFound({ ...RAW, meaning: '' }, pick('carried')));
  assert.throws(() => readFound({ ...RAW, item: 'to carry out a very long study in a year' }, pick('carried')));
});

test('each expression of the first part is in its chapter, and a touch finds it', () => {
  const { part } = JSON.parse(readFileSync(new URL('../../src/demo/data/story.json', import.meta.url)));
  for (const { n, text, expressions } of part) {
    for (const expression of expressions) {
      const paragraph = text.map((one) => one.replaceAll('*', '')).find((one) => placesOf(one, expression.in).length);
      assert.ok(paragraph, `${n}: ${expression.in}`);
      const [{ pieces }] = placesOf(paragraph, expression.in);
      const picked = pickFrom(paragraph, pieces[0].start + 1);
      const again = expressionAt(picked.sentence, picked.start, expressions);
      assert.ok(again, `${n}: ${expression.in} | ${picked.sentence}`);
    }
  }
});
