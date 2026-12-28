// What arrives from another app: only the words are for him.
import assert from 'node:assert/strict';
import test from 'node:test';
import { pieceOf, readShared } from '../../src/core/shared-text.js';

test('the link and the quotes go away, and the words stay', () => {
  const cases = [
    [{ text: '"I couldn’t care less."\n https://x.example/a#:~:text=I' }, 'I couldn’t care less.'],
    [{ text: '  to  get\nrid of ' }, 'to get rid of'],
    [{ text: 'It’s up to you' }, 'It’s up to you'],
    [{ title: 'to face up to' }, 'to face up to'],
  ];
  for (const [shared, text] of cases) assert.deepEqual(readShared(shared), { text, isOnlyLink: false });
});

test('a link alone has no words', () => {
  for (const shared of [{ text: 'https://youtu.be/a' }, { title: 'A video', url: 'https://youtu.be/a' }]) {
    assert.deepEqual(readShared(shared), { text: '', isOnlyLink: true });
  }
  assert.deepEqual(readShared(), { text: '', isOnlyLink: false });
});

test('a piece has no comma at the ends', () => {
  const words = 'The deal, sadly, fell through (again).'.split(' ');
  assert.equal(pieceOf(words, 1, 1), 'deal');
  assert.equal(pieceOf(words, 3, 4), 'fell through');
});
