// The agent without a browser and without Gemini: node --test tests/unit
import {existsSync, readFileSync} from 'node:fs';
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
import {deal, evidence, newOfTen, readiness, reasonOf, skillMap, spread, tune} from '../../src/agent/mastery.mjs';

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

// ---------- the weights: what he needs most ----------
const T0 = '2027-01-10', mark = (skill, correct, total, more = {}) => ({date: '2027-01-09', skill, correct, total, topic: 'app: x', ...more});
const mapOf = (d, more) => skillMap(evidence(d), {today: T0, ...more}), area = (m, a) => m.find(x => x.area === a);

test('the weakest skill goes first, and what nobody has measured is not forgotten', () => {
  const m = mapOf({marks: [mark('listening', 12, 40), mark('reading', 33, 40), mark('writing', null, null, {band: 6.5}), mark('speaking', null, null, {band: 6})]});
  const at = a => m.findIndex(x => x.area === a); assert.ok(at('listening') < at('speaking') && at('speaking') < at('reading'), m.map(x => x.area).join());
  assert.equal(reasonOf(area(m, 'grammar')), 'never'); assert.ok(area(mapOf({}), 'listening').priority > area(m, 'reading').priority);
  assert.ok(Math.abs(m.reduce((a, x) => a + x.share, 0) - 1) < 1e-9);
});
test('band 7 is 100%, and the scale never leaves 0 to 1', () => {
  assert.equal(readiness('listening', 30 / 40), 1); assert.equal(readiness('writing', 7 / 9).toFixed(3), '1.000'); assert.equal(readiness('listening', 15 / 40).toFixed(1), '0.5');
  for (const a of ['listening', 'reading', 'writing', 'words']) for (const p of [0, 0.01, 0.5, 0.999, 1]) { const r = readiness(a, p); assert.ok(r >= 0 && r <= 1, `${a} ${p} ${r}`); }
});
test('three lucky answers do not make him an expert, and time brings doubt, not a better mark', () => {
  assert.ok(area(mapOf({marks: [mark('reading', 3, 3)]}), 'reading').mean < 0.8);
  const now = area(mapOf({marks: [mark('listening', 15, 40)]}), 'listening'), old = area(mapOf({marks: [mark('listening', 15, 40, {date: '2026-08-11'})]}), 'listening');
  assert.ok(Math.abs(now.mean - old.mean) < 1e-9); assert.ok(old.doubt > now.doubt); assert.equal(reasonOf(old), 'old');
});
test('inside a skill, the part that fails most goes first', () => {
  const m = area(mapOf({marks: [mark('listening', 14, 24, {skills: {listening: {'part 1': [7, 8], 'part 3': [2, 8], numbers: [5, 8]}}})]}), 'listening');
  assert.deepEqual(m.parts.map(p => p.sub), ['part 3', 'numbers', 'part 1']);
  const s = area(mapOf({marks: [mark('use of English', 3, 6, {topic: 'app: capitals and punctuation', skills: {sentences: {'past perfect': [0, 3], 'past simple': [3, 3]}}})], wrote: [{date: T0, text: 'i went to the park', errors: [{kind: 'capital letter'}]}]}), 'sentences');
  assert.equal(s.parts.find(p => p.sub === 'past perfect').priority > s.parts.find(p => p.sub === 'past simple').priority, true); assert.ok(s.parts.some(p => p.sub === 'capital letter'));
});
test('a hard text is worth more than an easy one', () => {
  const of = band => area(mapOf({marks: [mark('reading', 5, 8, {topic: 'app: IELTS t'})], texts: {t: {band}}}), 'reading').mean; assert.ok(of(8) > of(6.5) && of(6.5) > of(5.5));
});
test('what he trains today rests for a while, so other things come', () => {
  const base = [mark('listening', 12, 40, {date: '2027-01-02'})], m1 = area(mapOf({marks: base}), 'listening'), m2 = area(mapOf({marks: [...base, mark('listening', 3, 8, {date: T0})]}), 'listening'); assert.ok(m2.priority < m1.priority);
});
test('ten questions are dealt by need, and they always add up', () => {
  const m = [{area: 'listening', share: 0.4}, {area: 'speaking', share: 0.3}, {area: 'reading', share: 0.2}, {area: 'writing', share: 0.1}];
  assert.deepEqual(deal(m, 10), {listening: 4, speaking: 3, reading: 2, writing: 1}); assert.deepEqual(deal(m, 8, ['listening', 'reading']), {listening: 5, reading: 3});
  for (const n of [1, 7, 8, 13]) assert.equal(Object.values(deal(m, n)).reduce((a, b) => a + b), n); assert.deepEqual(deal(m, 5, []), {});
});
test('the time of the day is shared by need, and it is never more than he has', () => {
  const m = mapOf({marks: [mark('listening', 10, 40)]}), act = a => ({m: {reading: 15, writing: 12}[a] || 5});
  for (const min of [9, 30, 60, 120]) { const l = spread(m, min, (a, n) => n > 2 ? null : act(a)), sum = l.reduce((a, x) => a + x.m, 0); assert.ok(sum <= min + 1 && l.length, `${min}: ${sum}`); }
  assert.deepEqual(spread(m, 20, () => null), []);
});
test('there is always something new: more when he does well', () => {
  const rows = r => [{history: Array.from({length: 20}, () => ['2027-01-09', r])}]; assert.deepEqual([newOfTen(rows('right'), T0), newOfTen([], T0), newOfTen(rows('wrong'), T0)], [4, 3, 2]);
});

test('the model learns only with enough answers, and only if it guesses better', () => {
  const day = n => new Date(Date.UTC(2027, 0, 1 + n)).toISOString().slice(0, 10), few = [{area: 'words', sub: 'x', date: day(0), share: 1, n: 1}, {area: 'words', sub: 'x', date: day(1), share: 1, n: 1}];
  assert.deepEqual([tune(few).learnt, tune(few).halfLife, tune([]).answers], [false, 45, 0]);
  const quick = Array.from({length: 60}, (_, i) => ({area: 'words', sub: 'x', date: day(i), share: i < 40 ? 0 : 1, n: 6})), m = tune(quick); // he learnt it suddenly: a short memory guesses better
  assert.ok(m.learnt && m.halfLife < 45 && m.error < m.usual, JSON.stringify(m));
  const still = Array.from({length: 60}, (_, i) => ({area: 'words', sub: 'x', date: day(i), share: 0.7, n: 6})); assert.ok(tune(still).halfLife >= 45);
});
test('the explanation that comes next to a button is not lost, and a button alone is not an answer', async () => {
  const long = 'Your weakest point is part 3 of listening, at 22%. Two people talk, they change their minds, and you write the first idea.', go = () => call('suggest_activity', {activity: 'hear', why: 'x'}), one = l => clientWith(l);
  const all = createTools({memory: memory(), contract: {...contract, activities: {hear: 'x'}}, skills: []}), turn = client => runTurn({client, system: 's', history: [{role: 'user', text: 'teach me'}], tools: all});
  assert.equal((await turn(one([say({text: long}, go()), say({text: 'Press the button.'})]).client)).text, long);
  const {client, calls} = one([say(go()), say({text: 'Press the button.'}), say({text: long})]), o = await turn(client); assert.equal(o.text, long); assert.equal(o.effects.length, 1); assert.equal(calls.length, 3);
});
test('each number of the weights travels with its name', async () => {
  const t = createTools({memory: memory({weakPoints: () => [{area: 'listening', ready: 41, answers: 64, days_ago: 1, share_of_time: 34, parts: [{part: 'part 3', ready: 22, answers: 16}]}, {area: 'speaking', ready: null, answers: 0, days_ago: null, share_of_time: 24, parts: []}]}), contract, skills: ['word']}).find(x => x.name === 'weak_points');
  const [a, b] = t.run({}).most_urgent_first; assert.equal(a.weakest_parts_first[0], 'listening, only part 3: 22% of the way to his goal, from 16 answers'); assert.match(b.all_of_it, /never measured/); assert.equal(t.run({area: 'speaking'}).most_urgent_first.length, 1);
});

// ---------- the guide ----------
test('every file that the guide names is really there', () => {
  const guide = new URL('../../docs/ARQUITECTURA.md', import.meta.url), links = [...readFileSync(guide, 'utf8').matchAll(/\]\((\.\.\/[^)#]+)\)/g)].map(m => m[1]);
  assert.ok(links.length > 30); for (const l of new Set(links)) assert.ok(existsSync(new URL(l, guide)), l);
});
