// The agent without a browser and without Gemini: node --test tests/unit
import test from 'node:test';
import assert from 'node:assert/strict';
import {GeminiClient, GeminiError, nextFreeDay} from '../../src/agent/gemini.mjs';
import {checkArguments, runTurn} from '../../src/agent/loop.mjs';
import {createTools} from '../../src/agent/tools.mjs';
import {readDiagnosis} from '../../src/agent/diagnosis.mjs';
import {knownCause, worthAsking} from '../../src/agent/known.mjs';
import {onlySolved, readText} from '../../src/agent/reader.mjs';
import {schemaOf, instructions, student} from '../../src/agent/prompts.mjs';
import {readCorrection, Team} from '../../src/agent/coach.mjs';

const contract = {causes: {spanish: 'Spanish got in the way', rule: 'The rule', slip: 'A slip', spelling: 'Spelling', new: 'New to you', 'mixed-up': 'Mixed'}, activities: {weak: 'Hard ones', topic: 'A topic'}, diagnosis: {type: 'OBJECT', properties: {cause: {type: 'STRING', enum: 'causes'}}}, reader: {type: 'OBJECT'}};
const memoryStore = (o = {}) => ({get: (k, d) => k in o ? structuredClone(o[k]) : d, set: (k, v) => { o[k] = structuredClone(v); }, o});
const say = (...parts) => ({status: 200, ok: true, json: async () => ({candidates: [{content: {role: 'model', parts}}]})});
const fail = (status, body = '') => ({status, ok: false, text: async () => body});
/** A client with a script: each call takes the next answer. */
function clientWith(answers, more = {}) {
  const calls = [], store = memoryStore();
  const client = new GeminiClient({key: () => 'k', models: ['a', 'b'], base: 'http://x', store, now: () => 1_800_000_000_000, ...more, fetch: async (url, o) => { calls.push({model: url.match(/models\/(.+):/)[1], body: JSON.parse(o.body)}); const x = answers.shift(); if (x instanceof Error) throw x; return x; }});
  return {client, calls, store};
}
const one = {system: 's', input: 'i', schema: {}};

test('a model without quota rests, and the next one answers', async () => {
  const {client, calls} = clientWith([fail(429, 'PerDay quotaValue": "20"'), say({text: '{"ok":1}'}), say({text: '{"ok":2}'})]);
  assert.deepEqual(await client.json(one), {ok: 1});
  assert.deepEqual(await client.json(one), {ok: 2});
  assert.deepEqual(calls.map(c => c.model), ['a', 'b', 'b']); // "a" is not asked again
  assert.equal(client.usage().stops[0][3], 20);
});

test('it never asks in a loop: each model once, and then it says why', async () => {
  const {client, calls} = clientWith([fail(503), fail(503), fail(503)]);
  await assert.rejects(client.json(one), e => e instanceof GeminiError && e.status === 503);
  assert.equal(calls.length, 2);
});

test('a bad key stops everything at once', async () => {
  const {client, calls} = clientWith([fail(403)]);
  await assert.rejects(client.json(one), {status: 403});
  assert.equal(calls.length, 1);
});

test('a slow model rests ten minutes', async () => {
  const slow = Object.assign(new Error('x'), {name: 'TimeoutError'}), {client} = clientWith([slow, say({text: '1'})]);
  assert.equal(await client.json(one), 1); assert.ok(client.resting('a'));
});

test('each agent has its own limit, and there is one for all', async () => {
  const {client, calls} = clientWith([say({text: '1'}), say({text: '1'})], {budget: who => who === 'detective' ? 1 : 2});
  await client.json({...one, who: 'detective'});
  await assert.rejects(client.json({...one, who: 'detective'}), {status: 'budget'});
  await client.json({...one, who: 'coach'});
  await assert.rejects(client.json({...one, who: 'coach'}), {status: 'budget'});
  assert.equal(calls.length, 2); assert.deepEqual(client.usage().who, {detective: 1, coach: 1});
});

test('the free day starts again at midnight in California', () => {
  const t = nextFreeDay(Date.parse('2027-01-10T20:00:00Z')); assert.equal(new Date(t).toISOString(), '2027-01-11T08:00:00.000Z');
});

// ---------- the loop ----------
const memory = (over = {}) => ({words: () => [{item: 'scarce', meaning: 'not enough', topic: 'nature', history: []}], find: i => i === 'scarce' ? {item: 'scarce', meaning: 'not enough', history: []} : null, stateOf: () => 'hard', infoOf: () => ({}), attempts: () => [], writingRules: () => [], exercisesOf: () => [], skill: async n => `# ${n}`, topics: () => ['nature'], today: () => '2027-01-10', ...over});
const tools = () => createTools({memory: memory(), contract, skills: ['word']});
const call = (name, args, signature) => ({functionCall: {name, args}, ...(signature ? {thoughtSignature: signature} : {})});

test('the agent uses a tool, sees the result and answers', async () => {
  const {client, calls} = clientWith([say(call('word_details', {item: 'scarce'}, 'sig')), say({text: 'It means not enough.'})]);
  const o = await runTurn({client, system: 's', history: [{role: 'user', text: 'scarce?'}], tools: tools()});
  assert.equal(o.text, 'It means not enough.'); assert.deepEqual(o.used, ['word_details']);
  const [, asked, result] = calls[1].body.contents;
  assert.equal(asked.parts[0].thoughtSignature, 'sig'); // the thoughts go back exactly as they came
  assert.equal(result.parts[0].functionResponse.response.result.meaning, 'not enough');
});

test('what changes is only written down, and nothing is repeated if a model fails in the middle', async () => {
  const {client} = clientWith([say(call('save_word', {text: 'deed'})), fail(503), say(call('save_word', {text: 'deed'})), say({text: 'Done.'})]);
  const o = await runTurn({client, system: 's', history: [{role: 'user', text: 'save deed'}], tools: tools()});
  assert.deepEqual(o.effects, [{type: 'word', text: 'deed'}]);
});

test('a wrong use of a tool goes back to the model as an error, not to the student', async () => {
  const {client, calls} = clientWith([say(call('record_answer', {item: 'nothing', result: 'right'}), call('dance', {}), call('record_answer', {item: 'scarce', result: 'perfect'})), say({text: 'Sorry.'})]);
  const o = await runTurn({client, system: 's', history: [{role: 'user', text: 'x'}], tools: tools()});
  assert.deepEqual(o.effects, []);
  const errors = calls[1].body.contents[2].parts.map(p => p.functionResponse.response.error); assert.equal(errors.filter(Boolean).length, 3);
});

test('it stops thinking at the last step', async () => {
  const again = () => say(call('find_words', {text: 'a'})), {client, calls} = clientWith([again(), again(), say({text: 'Enough.'})]);
  await runTurn({client, system: 's', history: [{role: 'user', text: 'x'}], tools: tools(), maxSteps: 3});
  assert.deepEqual(calls.map(c => c.body.toolConfig.functionCallingConfig.mode), ['AUTO', 'AUTO', 'NONE']);
});

test('the arguments of a model are never trusted', () => {
  const rule = {properties: {n: {type: 'INTEGER'}, l: {type: 'ARRAY'}, s: {type: 'STRING', enum: ['a']}}, required: ['n']};
  assert.deepEqual(checkArguments(rule, {n: '3', extra: 1}), {n: 3});
  assert.throws(() => checkArguments(rule, {}), /missing/); assert.throws(() => checkArguments(rule, {n: 1, s: 'b'}), /one of/); assert.throws(() => checkArguments(rule, {n: 1, l: 'x'}), /list/);
});

test('the corrector only keeps mistakes that are really in his message', () => {
  const o = readCorrection({english: true, better: 'I agree with you.', errors: [{wrong: 'I am agree', right: 'I agree', rule: 'agree is a verb', kind: 'verb form'}, {wrong: 'never said', right: 'x', rule: 'y', kind: 'article'}, {wrong: 'you', right: 'you', rule: 'z', kind: 'article'}, {wrong: 'with you', right: 'with you.', rule: 'full stop', kind: 'invented'}]}, 'I am agree with you', ['verb form', 'article']);
  assert.deepEqual(o.errors.map(e => [e.right, e.kind]), [['I agree', 'verb form'], ['with you.', 'word choice']]); assert.equal(o.better, 'I agree with you.');
  assert.deepEqual(readCorrection(null, 'x', []).errors, []);
  const comma = readCorrection({better: 'I study at night because I work.', errors: [{wrong: ', because', right: 'because', rule: 'no comma', kind: 'punctuation'}]}, 'I study at night, because I work.', ['punctuation']); assert.deepEqual([comma.errors, comma.better], [[], '']); // style, not a mistake
});
test('counting is arithmetic, not an opinion', async () => {
  let asked; const t = createTools({memory: memory({countMistakes: o => (asked = o, {mistakes: 5})}), contract, skills: []}).find(x => x.name === 'count_mistakes');
  assert.deepEqual(t.run({days: 0, exercise: 'Dictation'}), {mistakes: 5}); assert.deepEqual(asked, {days: 1, exercise: 'Dictation', kind: ''});
});

// ---------- the detective ----------
const exam = {causes: {...contract.causes, ear: 'Your ear', reading: 'Too fast'}};
const attempt = o => ({id: 'x', item: 'scarce', kind: 'gap', given: 'rare', want: 'scarce', slips: [], ...o});
test('the code explains alone what it can know', () => {
  assert.equal(knownCause(attempt({given: 'no idea'}), [], contract).cause, 'new');
  assert.equal(knownCause(attempt({given: 'scarse'}), [], contract).cause, 'spelling');
  assert.equal(knownCause(attempt({given: 'i went', slips: [{kind: 'capital letter', rule: 'capital I', wrong: 'i', right: 'I'}]}), [], contract).rule_name, 'capital I');
  assert.match(knownCause(attempt({given: 'despite', reason: 'it needs a noun after it'}), [], contract).why, /needs a noun/);
  assert.match(knownCause(attempt({}), [{id: 'y', item: 'scarce', given: 'Rare', cause: 'mixed-up', why: 'They look the same.'}], contract).why, /same answer as last time/);
  assert.match(knownCause(attempt({kind: 'reading-tfn', given: 'True', want: 'Not given'}), [], exam).why, /never says it/);
  assert.match(knownCause(attempt({kind: 'listening', given: '50', want: '15'}), [], exam).rule, /fifTEEN/);
  assert.match(knownCause(attempt({kind: 'choose', mixed: {item: 'rare', meaning: 'not common'}}), [], contract).why, /"rare", and that is "not common"/);
  assert.equal(knownCause(attempt({}), [], contract), null); // here somebody has to think
});
test('it asks for help only when it teaches something', () => {
  assert.equal(worthAsking([attempt({})], []), false);
  assert.equal(worthAsking([attempt({}), attempt({id: 'z'})], []), true);
  assert.equal(worthAsking([attempt({})], [{item: 'Scarce'}]), true);
});
test('a diagnosis only keeps what is complete and belongs to an attempt', () => {
  const x = {n: 1, cause: 'mixed-up', confidence: 'high', why: 'Because.', rule: 'r', rule_name: 'Rare', trick: 't', check: {sentence: 'It is ____.', answer: 'scarce', wrong: ['rare', 'Scarce'], because: 'b'}};
  const o = readDiagnosis({items: [x, {...x, n: 9}, {...x, n: 2, cause: 'magic'}], pattern: {name: 'p', evidence: '', advice: ''}, next: {activity: 'dance'}}, [attempt({}), attempt({id: 'z'})], contract);
  assert.equal(o.items.length, 1); assert.deepEqual(o.items[0].check.wrong, ['rare']); assert.equal(o.pattern, null); assert.equal(o.next, null);
  assert.throws(() => readDiagnosis({items: []}, [], contract));
});
test('the team looks first and only then asks', () => {
  const team = new Team({client: {}, memory: memory(), book: () => ({text: '## identity\nA\n## diagnose\nB', contract, config: {team: {}}}), kinds: []});
  const o = team.look([attempt({given: 'scarse'}), attempt({id: 'z'})]); assert.deepEqual([o.items.length, o.unknown.length, o.ask], [1, 1, false]);
});

// ---------- the reader ----------
const text = {title: 'T', text: ['The tower was built by a merchant in the old town many years ago. '.repeat(5), 'It still works. '.repeat(20)], used: ['x'], questions: [
  {type: 'tfn', question: 'A merchant built it.', answer: 'True', wrong: [], quote: 'built by a merchant', why: 'Yes.'}, {type: 'gap', question: 'It was made by a ____.', answer: 'merchant', wrong: [], quote: 'a merchant', why: 'Yes.'},
  {type: 'tfn', question: 'He had two sons.', answer: 'Not given', wrong: [], quote: '', why: 'Nothing.'}, {type: 'tfn', question: 'Invented.', answer: 'True', wrong: [], quote: 'this is not in the text', why: 'No.'}]};
test('a text only keeps the questions that it can prove, and that a second reader solves', () => {
  const t = readText(text, {level: 7, id: 'm'}); assert.equal(t.q.length, 3);
  assert.equal(onlySolved(t, [{n: 1, answer: 'true', good: true}, {n: 2, answer: 'Merchant', good: true}, {n: 3, answer: 'Not Given', good: true}]).q.length, 3);
  assert.throws(() => onlySolved(t, [{n: 1, answer: 'False', good: true}]));
});

test('the contract and the instructions are read from the vault', () => {
  assert.deepEqual(schemaOf(contract, 'diagnosis').properties.cause.enum, Object.keys(contract.causes));
  assert.throws(() => instructions('## identity\nA', 'chat'), /sections/);
  assert.equal(student({a: 1, last_attempts: [{item: 'old'}]}, [{item: 'new', given: 'x'}]).last_attempts.length, 2);
});
