// Models, limits and errors of Gemini.
import assert from 'node:assert/strict';
import test from 'node:test';
import { GeminiError, nextFreeDay } from '../../src/agent/gemini.js';
import { clientWith, fail, one, say } from '../support/fake-model.mjs';

test('a model without quota rests, and the next one answers', async () => {
  const { client, calls } = clientWith([
    fail(429, 'PerDay quotaValue": "20"'),
    say({ text: '{"ok":1}' }),
    say({ text: '{"ok":2}' }),
  ]);
  assert.deepEqual(await client.json(one), { ok: 1 });
  assert.deepEqual(await client.json(one), { ok: 2 });
  assert.deepEqual(
    calls.map((c) => c.model),
    ['a', 'b', 'b'],
  ); // "a" is not asked again
  assert.equal(client.usage().stops[0][3], 20);
});

test('it never asks in a loop: each model once, and then it says why', async () => {
  const { client, calls } = clientWith([fail(503), fail(503), fail(503)]);
  await assert.rejects(client.json(one), (e) => e instanceof GeminiError && e.status === 503);
  assert.equal(calls.length, 2);
});

test('a bad key stops everything at once', async () => {
  const { client, calls } = clientWith([fail(403)]);
  await assert.rejects(client.json(one), { status: 403 });
  assert.equal(calls.length, 1);
});

test('a slow model rests ten minutes', async () => {
  const slow = Object.assign(new Error('x'), { name: 'TimeoutError' });
  const { client } = clientWith([slow, say({ text: '1' })]);
  assert.equal(await client.json(one), 1);
  assert.ok(client.resting('a'));
});

test('each agent has its own limit, and there is one for all', async () => {
  const { client, calls } = clientWith([say({ text: '1' }), say({ text: '1' })], {
    budget: (who) => (who === 'detective' ? 1 : 2),
  });
  await client.json({ ...one, who: 'detective' });
  await assert.rejects(client.json({ ...one, who: 'detective' }), { status: 'budget' });
  await client.json({ ...one, who: 'coach' });
  await assert.rejects(client.json({ ...one, who: 'coach' }), { status: 'budget' });
  assert.equal(calls.length, 2);
  assert.deepEqual(client.usage().who, { detective: 1, coach: 1 });
});

test('the free day starts again at midnight in California', () => {
  const t = nextFreeDay(Date.parse('2027-01-10T20:00:00Z'));
  assert.equal(new Date(t).toISOString(), '2027-01-11T08:00:00.000Z');
});
