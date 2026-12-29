// The clock in the cloud, with a pretend GitHub and a pretend phone.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import clock, { WORK } from '../../clock/clock.js';
import { firstFileOf } from '../../clock/unzip.js';

const PHONE = 'https://push.example/phone';
const FILE = 'https://files.example/messages.zip';
const env = { GITHUB_KEY: 'a-key', REPO: 'someone/notes', PAUSE_MS: 0 };
const realFetch = globalThis.fetch;
const realLog = console.log;
afterEach(() => {
  globalThis.fetch = realFetch;
  console.log = realLog;
});

/** A zip with one file, as GitHub makes it: the size is not at the start, only in the index. */
function zipOf(text, method = 8) {
  const name = Buffer.from('messages.json');
  const data = method ? deflateRawSync(text) : Buffer.from(text);
  const start = Buffer.alloc(30);
  start.writeUInt32LE(0x04034b50, 0);
  start.writeUInt16LE(method, 8);
  start.writeUInt16LE(name.length, 26);
  const row = Buffer.alloc(46);
  row.writeUInt32LE(0x02014b50, 0);
  row.writeUInt16LE(method, 10);
  row.writeUInt32LE(data.length, 20);
  row.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt32LE(start.length + name.length + data.length, 16);
  return new Uint8Array(Buffer.concat([start, name, data, row, name, end])).buffer;
}

const envelope = (at, to = PHONE) => ({
  at,
  to,
  headers: { ttl: '60' },
  body: Buffer.from('closed').toString('base64'),
});

/** answers: what each address says, or a list to say one thing each time. */
function pretend(messages, answers = {}) {
  const calls = [];
  const artifact = (id, created_at, expired = false) => ({ id, created_at, expired });
  const usual = {
    'actions/artifacts?': () =>
      Response.json({ artifacts: [artifact(1, '2026-12-28T10:00:00Z'), artifact(2, '2026-12-29T10:00:00Z')] }),
    'artifacts/2/zip': () => new Response(null, { status: 302, headers: { location: FILE } }),
    [FILE]: () => new Response(zipOf(JSON.stringify(messages))),
    dispatches: () => new Response(null, { status: 204 }),
    [PHONE]: () => new Response(null, { status: 201 }),
  };
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url, ...options });
    const [name] = Object.keys(usual).filter((part) => url.includes(part));
    const own = answers[name]?.shift();
    if (own === null) throw new TypeError('no connection');
    return own ? new Response(null, { status: own }) : usual[name]();
  };
  console.log = () => {};
  return { calls, to: (part) => calls.filter(({ url }) => url.includes(part)) };
}

const tick = (time) => clock.scheduled({ scheduledTime: Date.parse(time) }, env);

test('it posts the messages of this moment, and only those', async () => {
  const world = pretend([envelope('2026-12-29T14:00Z'), envelope('2026-12-29T17:00Z')]);
  await tick('2026-12-29T14:00:24Z');
  assert.equal(world.to(PHONE).length, 1);
  assert.equal(Buffer.from(world.to(PHONE)[0].body).toString(), 'closed');
  assert.equal(world.to('dispatches').length, 0);
});

test('the key only goes to GitHub', async () => {
  const world = pretend([envelope('2026-12-29T14:00Z')]);
  await tick('2026-12-29T14:00:00Z');
  for (const { url, headers } of world.calls) {
    assert.equal(!!headers?.authorization, url.startsWith('https://api.github.com/repos/someone/notes/'), url);
  }
});

test('each work starts at its hour', async () => {
  for (const [hour, workflow] of Object.entries(WORK)) {
    const world = pretend([]);
    await tick(`2026-12-29T${hour}:09Z`);
    assert.equal(world.to('dispatches').length, 1);
    assert.ok(world.to(`workflows/${workflow}/`).length, workflow);
    assert.match(hour, /^\d\d:\d0$/); // it wakes up every ten minutes
  }
});

test('a problem that passes alone is tried again', async () => {
  const world = pretend([envelope('2026-12-29T14:00Z')], { 'actions/artifacts?': [502, null] });
  await tick('2026-12-29T14:00:00Z');
  assert.equal(world.to('actions/artifacts?').length, 3);
  assert.equal(world.to(PHONE).length, 1);
});

test('without the messages, the work of the day still starts, and the moment is in red', async () => {
  const world = pretend([], { 'actions/artifacts?': [404] });
  await assert.rejects(tick('2026-12-29T13:30:00Z'), (error) => {
    assert.match(error.message, /GitHub answered 404/);
    assert.ok(!error.message.includes('a-key'));
    return true;
  });
  assert.equal(world.to('actions/artifacts?').length, 1);
  assert.equal(world.to('dispatches').length, 1);
});

test('a phone that turned them off is not a problem, and a message that fails is', async () => {
  pretend([envelope('2026-12-29T14:00Z')], { [PHONE]: [410] });
  await tick('2026-12-29T14:00:00Z');
  pretend([envelope('2026-12-29T14:00Z')], { [PHONE]: [403] });
  await assert.rejects(tick('2026-12-29T14:00:00Z'), /1 of 1 messages did not go out: 403/);
});

const counts = (total_count, headers = {}) => Response.json({ total_count, workflow_runs: [] }, { headers });

/** The messages that go out at 10:20, with these answers of GitHub. */
async function alarms({ done = 1, runs = [], end = '2027-12-28 21:05:33 UTC' }) {
  const at = '2026-12-29T15:20Z';
  const world = pretend(['late', 'failed', 'key'].map((when) => ({ ...envelope(at, `${PHONE}/${when}`), when })));
  const usual = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (url.includes('daily-words.yml/runs')) return counts(done);
    if (url.includes('branch=main&status=completed')) return Response.json({ workflow_runs: runs });
    if (url.includes('actions/runs?per_page=1')) return counts(9, { 'github-authentication-token-expiration': end });
    return usual(url, options);
  };
  await tick('2026-12-29T15:20:00Z');
  return world.to(PHONE).map(({ url }) => url.split('/').pop());
}

test('the watchman says nothing if all is well, and only what is wrong if it is not', async () => {
  assert.deepEqual(await alarms({}), []);
  assert.deepEqual(await alarms({ done: 0 }), ['late']);
  const run = (workflow_id, hour, conclusion) => ({ workflow_id, conclusion, created_at: `2026-12-29T${hour}:00:00Z` });
  assert.deepEqual(await alarms({ runs: [run(1, '09', 'failure'), run(2, '10', 'success')] }), ['failed']);
  assert.deepEqual(await alarms({ runs: [run(1, '10', 'success'), run(1, '09', 'failure')] }), []); // it is solved
  assert.deepEqual(await alarms({ runs: [run(1, '10', 'cancelled'), run(1, '09', 'timed_out')] }), ['failed']);
  assert.deepEqual(await alarms({ end: '2027-01-08 21:05:33 -0500' }), ['key']);
  assert.deepEqual(await alarms({ end: '' }), []);
});

test('it opens both kinds of zip, and nothing else', async () => {
  assert.equal(await firstFileOf(zipOf('Ñandú')), 'Ñandú');
  assert.equal(await firstFileOf(zipOf('Ñandú', 0)), 'Ñandú');
  await assert.rejects(firstFileOf(new ArrayBuffer(200)), /not a zip/);
});
