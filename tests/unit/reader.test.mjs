// The writer of texts and its second reader.
import assert from 'node:assert/strict';
import test from 'node:test';
import { onlySolved, readText } from '../../src/agent/reader.js';

const text = {
  title: 'T',
  text: ['The tower was built by a merchant in the old town many years ago. '.repeat(5), 'It still works. '.repeat(20)],
  used: ['x'],
  questions: [
    {
      type: 'tfn',
      question: 'A merchant built it.',
      answer: 'True',
      wrong: [],
      quote: 'built by a merchant',
      why: 'Yes.',
    },
    {
      type: 'gap',
      question: 'It was made by a ____.',
      answer: 'merchant',
      wrong: [],
      quote: 'a merchant',
      why: 'Yes.',
    },
    { type: 'tfn', question: 'He had two sons.', answer: 'Not given', wrong: [], quote: '', why: 'Nothing.' },
    { type: 'tfn', question: 'Invented.', answer: 'True', wrong: [], quote: 'this is not in the text', why: 'No.' },
  ],
};
test('a text only keeps the questions that it can prove, and that a second reader solves', () => {
  const t = readText(text, { level: 7, id: 'm' });
  assert.equal(t.q.length, 3);
  assert.equal(
    onlySolved(t, [
      { n: 1, answer: 'true', good: true },
      { n: 2, answer: 'Merchant', good: true },
      { n: 3, answer: 'Not Given', good: true },
    ]).q.length,
    3,
  );
  assert.throws(() => onlySolved(t, [{ n: 1, answer: 'False', good: true }]));
});
