// The backup of Gemini: the translation, who can enter, and what it says when it cannot answer.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import worker from '../../backup/backup.js';
import { fromChat, toChat } from '../../backup/gemini-language.js';
import { isValidPass } from '../../backup/pass.js';

const APP_ORIGIN = 'https://app.example';
const base64url = (data) => Buffer.from(data).toString('base64url');
const curve = { name: 'ECDSA', namedCurve: 'P-256' };
const keys = await crypto.subtle.generateKey(curve, true, ['sign', 'verify']);
const PUBLIC_KEY = base64url(await crypto.subtle.exportKey('raw', keys.publicKey));

async function pass(claims = {}, key = keys.privateKey) {
  const usual = { aud: 'https://word-gym-backup', exp: Date.now() / 1000 + 60 };
  const signed = [{ alg: 'ES256' }, { ...usual, ...claims }].map((part) => base64url(JSON.stringify(part))).join('.');
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, Buffer.from(signed));
  return `${signed}.${base64url(signature)}`;
}

const FORM = { type: 'OBJECT', properties: { ok: { type: 'BOOLEAN' } }, required: ['ok'] };
const question = {
  systemInstruction: { parts: [{ text: 'You are strict.' }] },
  contents: [{ role: 'user', parts: [{ text: 'Is it right?' }] }],
  generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: FORM },
};

const realLog = [console.log, console.error];
beforeEach(() => (console.log = console.error = () => {}));
afterEach(() => ([console.log, console.error] = realLog));

async function ask(run, { body = question, token, path = '/v1beta/models/backup:generateContent', ...options } = {}) {
  const text = JSON.stringify(body);
  const request = new Request(`https://backup.example${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token ?? (await pass())}`, 'content-length': text.length, origin: APP_ORIGIN },
    body: text,
    ...options,
  });
  return worker.fetch(request, { AI: { run }, PUBLIC_KEY, APP_ORIGIN });
}

const says = (message) => async () => ({ choices: [{ message }], usage: { neurons: 5 } });

test('it answers in the way of Gemini, with the same instructions and the same form', async () => {
  let asked;
  const response = await ask(async (model, chat) => {
    asked = chat;
    return says({ content: '```json\n{"ok": true}\n```' })();
  });
  assert.deepEqual((await response.json()).candidates[0].content.parts, [{ text: '{"ok":true}' }]);
  assert.match(asked.messages[0].content, /^You are strict\.[\s\S]*"type":"object"[\s\S]*"boolean"/);
  assert.equal(asked.messages[1].content, 'Is it right?');
  assert.equal(response.headers.get('access-control-allow-origin'), APP_ORIGIN);
});

test('a list travels inside an object, and it comes back as a list', async () => {
  const body = { ...question, generationConfig: { responseSchema: { type: 'ARRAY', items: FORM } } };
  const response = await ask(says({ content: '{"list":[{"ok":true}]}' }), { body });
  assert.equal((await response.json()).candidates[0].content.parts[0].text, '[{"ok":true}]');
});

test('one model corrects and another one talks', async () => {
  const asked = [];
  const run = async (model) => (asked.push(model), says({ content: '{}' })());
  await ask(run);
  await ask(run, { body: { contents: question.contents } });
  assert.equal(new Set(asked).size, 2);
});

test('nobody enters without a good pass', async () => {
  const other = await crypto.subtle.generateKey(curve, true, ['sign', 'verify']);
  const bad = {
    empty: '',
    old: await pass({ exp: Date.now() / 1000 - 1 }),
    'of a notification': await pass({ aud: 'https://fcm.googleapis.com' }),
    'of somebody else': await pass({}, other.privateKey),
    changed: (await pass()).replace(/^[^.]+\.[^.]+/, (await pass({ exp: 9e9 })).split('.').slice(0, 2).join('.')),
  };
  assert.ok(await isValidPass(await pass(), PUBLIC_KEY));
  for (const [name, token] of Object.entries(bad)) {
    const response = await ask(() => assert.fail(`it asked with a pass that is ${name}`), { token });
    assert.equal(response.status, 401, name);
  }
});

test('when the free questions end it says so, and it never waits for a payment', async () => {
  const fails = (message) => async () => {
    throw new Error(message);
  };
  const ended = await ask(fails('4006: you have used up your daily free allocation of 10,000 neurons'));
  assert.equal(ended.status, 429);
  assert.match(await ended.text(), /per day/);
  assert.equal((await ask(fails('3040: Capacity temporarily exceeded'))).status, 503);
  assert.equal((await ask(says({ content: 'Sure! It is right.' }))).status, 503);
});

test('it does not hear, and it only knows its own addresses', async () => {
  const voice = { ...question, contents: [{ role: 'user', parts: [{ inlineData: { data: 'x' } }] }] };
  const never = () => assert.fail('it asked');
  assert.equal((await ask(never, { body: voice })).status, 415);
  assert.equal((await ask(never, { path: '/v1beta/models/other:generateContent' })).status, 404);
  assert.equal((await ask(never, { body: 'x'.repeat(200_001) })).status, 413);
});

test('the tools go and come back', () => {
  const call = { functionCall: { id: 'c1', name: 'find_word', args: { word: 'scarce' } } };
  const chat = toChat({
    systemInstruction: { parts: [{ text: 'Coach' }] },
    contents: [
      { role: 'user', parts: [{ text: 'Why?' }] },
      { role: 'model', parts: [{ text: 'I look.' }, call] },
      { role: 'user', parts: [{ functionResponse: { id: 'c1', name: 'find_word', response: { result: 3 } } }] },
    ],
    generationConfig: { temperature: 0.4 },
    tools: [{ functionDeclarations: [{ name: 'find_word', description: 'Finds', parameters: { type: 'OBJECT' } }] }],
  });
  assert.deepEqual(
    chat.messages.map(({ role }) => role),
    ['system', 'user', 'assistant', 'tool'],
  );
  assert.equal(chat.messages[2].tool_calls[0].id, chat.messages[3].tool_call_id);
  assert.deepEqual(chat.tools[0].function.parameters, { type: 'object' });
  const [message] = [{ content: null, tool_calls: [{ id: 'c1', function: { name: 'x', arguments: '{"a":1}' } }] }];
  const { parts } = fromChat({ choices: [{ message }] }, undefined).candidates[0].content;
  assert.deepEqual(parts, [{ functionCall: { id: 'c1', name: 'x', args: { a: 1 } } }]);
});
