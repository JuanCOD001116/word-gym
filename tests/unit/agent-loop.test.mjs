// The loop of the coach: tools, steps and what is saved.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readCorrection } from '../../src/agent/coach.js';
import { checkArguments, runTurn } from '../../src/agent/loop.js';
import { createTools } from '../../src/agent/tools.js';
import { clientWith, contract, fail, memory, say } from '../support/fake-model.mjs';

const tools = () => createTools({ memory: memory(), contract, skills: ['word'] });
const call = (name, args, signature) => ({
  functionCall: { name, args },
  ...(signature ? { thoughtSignature: signature } : {}),
});

test('the agent uses a tool, sees the result and answers', async () => {
  const { client, calls } = clientWith([
    say(call('word_details', { item: 'scarce' }, 'sig')),
    say({ text: 'It means not enough.' }),
  ]);
  const o = await runTurn({ client, system: 's', history: [{ role: 'user', text: 'scarce?' }], tools: tools() });
  assert.equal(o.text, 'It means not enough.');
  assert.deepEqual(o.used, ['word_details']);
  const [, asked, result] = calls[1].body.contents;
  assert.equal(asked.parts[0].thoughtSignature, 'sig'); // the thoughts go back exactly as they came
  assert.equal(result.parts[0].functionResponse.response.result.meaning, 'not enough');
});

test('what changes is only written down, and nothing is repeated if a model fails in the middle', async () => {
  const { client } = clientWith([
    say(call('save_word', { text: 'deed' })),
    fail(503),
    say(call('save_word', { text: 'deed' })),
    say({ text: 'Done.' }),
  ]);
  const o = await runTurn({ client, system: 's', history: [{ role: 'user', text: 'save deed' }], tools: tools() });
  assert.deepEqual(o.effects, [{ type: 'word', text: 'deed' }]);
});

test('a wrong use of a tool goes back to the model as an error, not to the student', async () => {
  const { client, calls } = clientWith([
    say(
      call('record_answer', { item: 'nothing', result: 'right' }),
      call('dance', {}),
      call('record_answer', { item: 'scarce', result: 'perfect' }),
    ),
    say({ text: 'Sorry.' }),
  ]);
  const o = await runTurn({ client, system: 's', history: [{ role: 'user', text: 'x' }], tools: tools() });
  assert.deepEqual(o.effects, []);
  const errors = calls[1].body.contents[2].parts.map((p) => p.functionResponse.response.error);
  assert.equal(errors.filter(Boolean).length, 3);
});

test('it stops thinking at the last step', async () => {
  const again = () => say(call('find_words', { text: 'a' }));
  const { client, calls } = clientWith([again(), again(), say({ text: 'Enough.' })]);
  await runTurn({ client, system: 's', history: [{ role: 'user', text: 'x' }], tools: tools(), maxSteps: 3 });
  assert.deepEqual(
    calls.map((c) => c.body.toolConfig.functionCallingConfig.mode),
    ['AUTO', 'AUTO', 'NONE'],
  );
});

test('the arguments of a model are never trusted', () => {
  const rule = {
    properties: { n: { type: 'INTEGER' }, l: { type: 'ARRAY' }, s: { type: 'STRING', enum: ['a'] } },
    required: ['n'],
  };
  assert.deepEqual(checkArguments(rule, { n: '3', extra: 1 }), { n: 3 });
  assert.throws(() => checkArguments(rule, {}), /missing/);
  assert.throws(() => checkArguments(rule, { n: 1, s: 'b' }), /one of/);
  assert.throws(() => checkArguments(rule, { n: 1, l: 'x' }), /list/);
});

test('the corrector only keeps mistakes that are really in his message', () => {
  const o = readCorrection(
    {
      english: true,
      better: 'I agree with you.',
      errors: [
        { wrong: 'I am agree', right: 'I agree', rule: 'agree is a verb', kind: 'verb form' },
        { wrong: 'never said', right: 'x', rule: 'y', kind: 'article' },
        { wrong: 'you', right: 'you', rule: 'z', kind: 'article' },
        { wrong: 'with you', right: 'with you.', rule: 'full stop', kind: 'invented' },
      ],
    },
    'I am agree with you',
    ['verb form', 'article'],
  );
  assert.deepEqual(
    o.errors.map((e) => [e.right, e.kind]),
    [
      ['I agree', 'verb form'],
      ['with you.', 'word choice'],
    ],
  );
  assert.equal(o.better, 'I agree with you.');
  assert.deepEqual(readCorrection(null, 'x', []).errors, []);
  const comma = readCorrection(
    {
      better: 'I study at night because I work.',
      errors: [{ wrong: ', because', right: 'because', rule: 'no comma', kind: 'punctuation' }],
    },
    'I study at night, because I work.',
    ['punctuation'],
  );
  assert.deepEqual([comma.errors, comma.better], [[], '']); // style, not a mistake
});
test('counting is arithmetic, not an opinion', async () => {
  let asked;
  const t = createTools({
    memory: memory({ countMistakes: (o) => ((asked = o), { mistakes: 5 }) }),
    contract,
    skills: [],
  }).find((x) => x.name === 'count_mistakes');
  assert.deepEqual(t.run({ days: 0, exercise: 'Dictation' }), { mistakes: 5 });
  assert.deepEqual(asked, { days: 1, exercise: 'Dictation', kind: '' });
});

test('the explanation that comes next to a button is not lost, and a button alone is not an answer', async () => {
  const long =
    'Your weakest point is part 3 of listening, at 22%. Two people talk, they change their minds, and you write the first idea.';
  const go = () => call('suggest_activity', { activity: 'hear', why: 'x' });
  const one = (l) => clientWith(l);
  const all = createTools({ memory: memory(), contract: { ...contract, activities: { hear: 'x' } }, skills: [] });
  const turn = (client) => runTurn({ client, system: 's', history: [{ role: 'user', text: 'teach me' }], tools: all });
  assert.equal((await turn(one([say({ text: long }, go()), say({ text: 'Press the button.' })]).client)).text, long);
  const { client, calls } = one([say(go()), say({ text: 'Press the button.' }), say({ text: long })]);
  const o = await turn(client);
  assert.equal(o.text, long);
  assert.equal(o.effects.length, 1);
  assert.equal(calls.length, 3);
});

test('each number of the weights travels with its name', async () => {
  const t = createTools({
    memory: memory({
      weakPoints: () => [
        {
          area: 'listening',
          ready: 41,
          answers: 64,
          days_ago: 1,
          share_of_time: 34,
          parts: [{ part: 'part 3', ready: 22, answers: 16 }],
        },
        { area: 'speaking', ready: null, answers: 0, days_ago: null, share_of_time: 24, parts: [] },
      ],
    }),
    contract,
    skills: ['word'],
  }).find((x) => x.name === 'weak_points');
  const [a, b] = t.run({}).most_urgent_first;
  assert.equal(a.weakest_parts_first[0], 'listening, only part 3: 22% of the way to his goal, from 16 answers');
  assert.match(b.all_of_it, /never measured/);
  assert.equal(t.run({ area: 'speaking' }).most_urgent_first.length, 1);
});
