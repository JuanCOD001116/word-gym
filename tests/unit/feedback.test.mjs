// The memory of feedback: the cards, what repeats, when a card comes back and what he says the second time.
import assert from 'node:assert/strict';
import test from 'node:test';
import { habitsOf, paceOf } from '../../src/agent/habits.js';
import { afterReview, isDue } from '../../src/core/card-review.js';
import { cardsOfPractice, feedbackCard, piecesOf, validNatural } from '../../src/core/feedback-card.js';
import { checkRewrite } from '../../src/core/rewrite-check.js';

const DAY = '2027-01-10';
const fix = (wrong, right, kind) => ({ wrong, right, kind, rule: 'a rule', why: 'Because.' });
const natural = (said, better, kind = 'word partners') => ({ said, better, kind, why: 'It is how people say it.' });
const SAID = 'Yes, it depends of the place and I do many photos.';
const ANSWER = {
  from: 'speaking',
  ask: 'Do you like museums?',
  text: SAID,
  better: 'Yes, it depends on the place, and I take a lot of photos.',
  errors: [fix('depends of', 'depends on', 'preposition'), fix('he never said it', 'x', 'article')],
  natural: [
    natural('do many photos', 'take a lot of photos'),
    natural('depends of', 'is up to'),
    natural('the place', 'The place'),
    natural('Yes', 'Sure', 'a kind that does not exist'),
  ],
};

test('a card only has what he really said, and the same words are never explained twice', () => {
  const card = feedbackCard(ANSWER);
  assert.deepEqual(
    card.fixes.map((one) => one.wrong),
    ['depends of'],
  );
  assert.deepEqual(
    card.natural.map((one) => [one.said, one.kind]),
    [
      ['do many photos', 'word partners'],
      ['Yes', 'word partners'],
    ],
  );
  assert.equal(feedbackCard({ ...ANSWER, text: '  ' }), null);
  assert.equal(feedbackCard({ ...ANSWER, better: SAID }).better, undefined); // the same sentence teaches nothing
});

test('a strange piece that the mistakes explain already is not told again', () => {
  // the same examples are in the tests of the vault
  const said = 'It is great fully when you paid, and that you visited will help to contribute.';
  const errors = ['great fully', 'paid', 'visited'].map((wrong) => fix(wrong, 'x', 'word choice'));
  const pieces = ['great fully when you paid', 'that you visited will help to contribute'];
  const kept = validNatural(
    pieces.map((piece) => natural(piece, 'another way')),
    said,
    errors,
  );
  assert.deepEqual(
    kept.map((one) => one.said),
    ['that you visited will help to contribute'],
  );
});

test('the advice about a practice goes only with its first answer', () => {
  const cards = cardsOfPractice('speaking', [{ text: '' }, ANSWER, ANSWER], { next: 'Slow down.', band: 6.5 });
  assert.deepEqual(
    cards.map((card) => [card.next, card.band]),
    [
      ['Slow down.', 6.5],
      [undefined, undefined],
    ],
  );
});

test('each change is drawn where it happens', () => {
  const pieces = piecesOf(feedbackCard(ANSWER)).map((piece) => (piece.said ? `[${piece.better}]` : piece));
  assert.equal(pieces.join(''), '[Sure], it [depends on] the place and I [take a lot of photos].');
});

// The same table is in the tests of the vault (test_feedback.py): the two reviews cannot be different.
test('when a card comes back', () => {
  const table = [
    [['right'], 1, '2027-01-13'],
    [['right', 'right'], 2, '2027-01-17'],
    [['right', 'right', 'unsure'], 2, '2027-01-17'],
    [['right', 'right', 'wrong'], 0, '2027-01-11'],
    [Array(5).fill('right'), 5, '2027-02-14'],
  ];
  for (const [results, level, next] of table) {
    const card = { ...feedbackCard(ANSWER), date: '2027-01-08' };
    results.forEach((result, i) => {
      card.review = afterReview(card, { result, at: `moment ${i}` }, DAY);
    });
    assert.deepEqual([card.review.level, card.review.next], [level, next], results.join());
  }
  const card = { ...feedbackCard(ANSWER), date: DAY };
  assert.equal(isDue(card, DAY), false); // not on the same day: he still remembers it
  assert.equal(isDue(card, '2027-01-11'), true);
  const once = { ...card, review: afterReview(card, { result: 'right', at: 'now' }, DAY) };
  assert.equal(afterReview(once, { result: 'right', at: 'now' }, DAY).level, 1);
});

const card = (date, from, kinds, said = 'These are seven words of his own') => ({
  ...{ id: `${date}-${Math.random()}`, date, from, said },
  fixes: kinds.map((kind) => fix('words', 'x', kind)),
});
const days = (count, from, kinds, start = 1) =>
  Array.from({ length: count }, (_, i) => card(`2027-01-${String(start + i).padStart(2, '0')}`, from, kinds));

test('a habit closes with clean texts on different days, and not with time', () => {
  const stateAfter = (cards) => habitsOf([...days(2, 'writing', ['article']), ...cards])[0].state;
  assert.equal(stateAfter([]), 'open');
  assert.equal(stateAfter(days(3, 'writing', [], 3)), 'improving');
  assert.equal(stateAfter(days(8, 'writing', [], 3)), 'closed');
  assert.equal(stateAfter(Array.from({ length: 9 }, () => card('2027-01-09', 'writing', []))), 'improving'); // one day
  assert.equal(stateAfter(days(9, 'chat', [], 3).map((one) => ({ ...one, said: 'ok thanks' }))), 'open'); // proves nothing
  assert.equal(habitsOf(days(1, 'writing', ['article']))[0].state, 'new');
});

test('speaking proves nothing about capitals, and it does prove something about articles', () => {
  const [capitals] = habitsOf([...days(2, 'writing', ['capital letter']), ...days(9, 'speaking', [], 3)]);
  assert.deepEqual([capitals.state, capitals.clean], ['open', 0]);
  const [articles] = habitsOf([...days(2, 'writing', ['article']), ...days(9, 'speaking', [], 3)]);
  assert.equal(articles.state, 'closed');
});

test('mistakes for every 100 words, only when there are enough words', () => {
  const cards = [...days(9, 'writing', ['article']), ...days(9, 'writing', [], 15)];
  assert.deepEqual(paceOf(cards, '2027-01-14'), { before: 14.3, now: 0 });
  assert.deepEqual(paceOf(cards.slice(0, 2), '2027-01-14'), { before: null, now: null });
});

test('the second time: an old mistake is wrong, what he learnt is right, and other words are fine', () => {
  const his = feedbackCard({ ...ANSWER, natural: ANSWER.natural.slice(0, 1) });
  const say = (text) => checkRewrite(his, text).result;
  assert.equal(say('It depends of the weather, to be honest.'), 'wrong');
  assert.equal(say('It depends on the day, and I take a lot of photos!'), 'right');
  assert.equal(say('I love them, but only small ones.'), 'unsure');
  const extra = feedbackCard({
    from: 'writing',
    text: 'All of this it is new.',
    errors: [fix('it is', 'is', 'extra word')],
  });
  assert.equal(checkRewrite(extra, 'All of this is new.').result, 'right');
});
