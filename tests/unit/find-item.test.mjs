// His words inside the story: with other endings, and without confusing them with words that only look similar.
import assert from 'node:assert/strict';
import test from 'node:test';
import { findItem } from '../../src/core/find-item.js';

const found = (item, text, type = 'word') => {
  const place = findItem({ item, type }, text);
  return place && text.slice(place.start, place.end);
};

test('other forms of the same word', () => {
  assert.equal(found('to turn down', 'I turned her down.', 'phrasal'), 'turned her down');
  assert.equal(found('to come across', "You haven't come across it.", 'phrasal'), 'come across');
  assert.equal(found('to deny', 'He denied it.'), 'denied');
  assert.equal(found('to drop', 'She dropped it.'), 'dropped');
  assert.equal(found('to get on your nerves', 'It got on my nerves.'), 'got on my nerves');
  assert.equal(found('to blame someone', 'They blamed the captain.'), 'blamed');
  assert.equal(found('a burglar', 'It was a burglar.'), 'a burglar');
});

test('words that only look similar', () => {
  assert.equal(found('to stare', 'It started to rain.'), null);
  assert.equal(found('a fine', 'She is fine.'), null);
  assert.equal(found('to record', 'I had my recorder.'), null);
  assert.equal(found('hence', 'Whence he came.'), null);
});
