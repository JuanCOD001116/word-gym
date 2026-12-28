import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
import clock, { start, TASKS } from '../../clock/clock.js';

const env = { GITHUB_KEY: 'a-key', REPO: 'someone/notes' };
const realFetch = globalThis.fetch;
let calls = [];

/** GitHub answers with these statuses, one for each call. "null" is a connection that breaks. */
function github(...statuses) {
  calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, ...options });
    const status = statuses[calls.length - 1];
    if (status === null) throw new TypeError('no connection');
    return new Response(null, { status });
  };
}

afterEach(() => (globalThis.fetch = realFetch));

test('each moment starts its own workflow, with the key only in the header', async () => {
  for (const [cron, workflow] of Object.entries(TASKS)) {
    github(204);
    await clock.scheduled({ cron }, env);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, `https://api.github.com/repos/someone/notes/actions/workflows/${workflow}/dispatches`);
    assert.equal(calls[0].headers.authorization, 'Bearer a-key');
    assert.deepEqual(JSON.parse(calls[0].body), { ref: 'main' });
  }
});

test('a problem that passes alone is tried again', async () => {
  github(502, null, 204);
  await start('daily-words.yml', env, 0);
  assert.equal(calls.length, 3);
});

test('it does not try forever', async () => {
  github(500, 500, 500, 204);
  await assert.rejects(start('daily-words.yml', env, 0), /GitHub answered 500/);
  assert.equal(calls.length, 3);
});

test('an old key fails at once, and the message never has the key', async () => {
  github(401);
  await assert.rejects(start('daily-words.yml', env, 0), (error) => {
    assert.match(error.message, /401/);
    assert.ok(!error.message.includes('a-key'));
    return true;
  });
  assert.equal(calls.length, 1);
});

test('without a key or with an unknown moment, it says it', async () => {
  github();
  await assert.rejects(start('daily-words.yml', { REPO: 'x/y' }, 0), /GITHUB_KEY is missing/);
  await assert.rejects(clock.scheduled({ cron: '0 0 * * *' }, env), /Nothing is planned/);
  assert.equal(calls.length, 0);
});

test('Cloudflare wakes it up at the same moments that the code knows', () => {
  const config = readFileSync(new URL('../../clock/wrangler.jsonc', import.meta.url), 'utf8');
  const crons = JSON.parse(config.match(/"crons": (\[.*?\])/)[1]);
  assert.deepEqual(crons, Object.keys(TASKS));
});
