// What an error says when it is saved: enough to repair it, and nothing about him.
import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanMessage, isMistakeOfTheApp, placeOf } from '../../src/core/error-text.js';
import { build } from '../../tools/build.mjs';
import { findError } from '../../tools/find-error.mjs';

test('names of the program stay, his texts and his keys do not', () => {
  const clean = (text) => cleanMessage(new Error(text));
  assert.equal(
    clean("Cannot read properties of undefined (reading 'length')"),
    "Cannot read properties of undefined (reading 'length')",
  );
  assert.equal(
    clean('Unexpected token \'Y\', "Yesterday I w"... is not valid JSON'),
    'Unexpected token \'…\', "…"... is not valid JSON',
  );
  assert.equal(clean('bad key github_pat_abc123 in https://x.com/a?key=1#z'), 'bad key (key) in https://x.com/a');
  assert.equal(clean('sent to ana@mail.com'), 'sent to (address)');
  assert.ok(clean('x '.repeat(500)).length <= 160);
  assert.equal(cleanMessage(undefined), 'unknown error');
});

test('a bad connection or a full free plan are not mistakes of the app', () => {
  assert.equal(isMistakeOfTheApp(new TypeError('Failed to fetch')), false);
  assert.equal(isMistakeOfTheApp(Object.assign(new Error('x'), { status: 429 })), false);
  assert.equal(isMistakeOfTheApp(new TypeError('x is not a function')), true);
});

test('the place of an error leads to its line of code', () => {
  assert.equal(
    placeOf({ stack: 'TypeError: x\n    at go (https://a.io/word-gym/:412:8023)\n    at b (x:1:2)' }),
    '412:8023',
  );
  assert.equal(placeOf('no stack'), '');
  const page = build();
  const at = page.indexOf('GitHub does not accept this key');
  const before = page.slice(0, at).split('\n');
  assert.match(findError(`${before.length}:${before.at(-1).length + 1}`, page), /^src\/services\/github\.js:\d+:\d+$/);
});
