// The report at the end of a practice: what is calculated, and what is believed of what the AI writes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { numberedMistakes, readDebrief } from '../../src/agent/debrief.js';
import { debriefFacts, whenWas } from '../../src/core/debrief-facts.js';
import { insideSkill, skillLevel } from '../../src/core/skill-level.js';

const TODAY = '2027-01-01';
const TEN = 'app: Ten questions';
const fix = (wrong, right, kind) => ({ wrong, right, kind, rule: 'r', why: `Because of ${right}.` });
const card = (date, said, fixes, from = 'writing') => ({ id: `${date}${said}`, date, from, said, fixes });
const SAID =
  'On the first hand, old peolple need help and the goverment should carry out a serious plan for all of them soon, in each city.';
const practice = {
  round: 'Ten questions',
  minutes: 19,
  exam: [{ skill: 'writing', band: 4.5 }],
  skills: { writing: { task: 4.5, coherence: 4, vocabulary: 5, grammar: 4.5, 'task 2': 4.5 } },
  feedback: [
    card('', SAID, [
      fix('peolple', 'people', 'spelling'),
      fix('goverment', 'government', 'spelling'),
      fix('On the first hand', 'On the one hand', 'word choice'),
    ]),
  ],
};
const past = {
  sessions: [
    { date: '2026-12-28', skill: 'writing', band: 6.5, topic: TEN, skills: { writing: { coherence: 6 } } },
    { date: '2026-12-31', skill: 'writing', band: 5.5, topic: TEN },
  ],
  cards: [
    card('2026-12-31', 'I want to do an effort this year.', [fix('do an effort', 'make an effort', 'word choice')]),
    card('2026-12-28', 'Yesterday I go there with my brother.', [fix('I go', 'I went', 'verb tense')]),
  ],
  attempts: [],
  reports: [{ id: 'r', date: '2026-12-31', focus: 'word choice', remember: 'make an effort' }],
};
const factsOf = (change = {}) => debriefFacts({ ...practice, ...change }, past, { today: TODAY });

test('the report puts today next to the last time, with its day', () => {
  const { results, criteria } = factsOf();
  assert.deepEqual(results, [
    {
      skill: 'writing',
      result: 'band 4.5',
      last_time: 'band 5.5',
      when: 'yesterday',
      change: -1,
      best: 6.5,
      worst: 5.5,
    },
  ]);
  const coherence = criteria.find((one) => one.name === 'coherence');
  assert.deepEqual(coherence, { skill: 'writing', name: 'coherence', band: 4, last: 6, change: -2 });
  assert.equal(whenWas('2026-12-28', TODAY), '28 December');
  assert.equal(whenWas(TODAY, TODAY), 'earlier today');
});

test('what comes back and breaks the meaning goes before what happens more times', () => {
  const { mistakes, clean, last_advice: advice } = factsOf();
  assert.deepEqual(
    mistakes.map(({ kind, times }) => [kind, times]),
    [
      ['word choice', 1],
      ['spelling', 2],
    ],
  );
  assert.deepEqual(mistakes[0].before, { days: 1, last: 'yesterday', said: 'do an effort' });
  assert.deepEqual(
    clean.map((one) => one.name),
    ['Verb tenses'],
  );
  assert.equal(advice.result, 'it happened again');
});

test('a practice with nothing to judge has no report', () => {
  assert.equal(debriefFacts({ round: 'word saved', answers: [] }, past, { today: TODAY }), null);
});

const CONTRACT = { activities: { better: 'Say it better', desk: 'Writing desk' } };
const answer = {
  opening: 'Rough one today. You lost 300 points.',
  costly: [
    { n: 1, why: 'It is a fixed phrase.' },
    { n: 1, why: 'The same one again.' },
    { n: 40, why: 'It does not exist.' },
  ],
  valuable: [
    { quote: 'carry out a serious plan', why: 'A precise verb.' },
    { quote: 'On the first hand, old', why: 'It has a mistake inside.' },
    { quote: 'he never said it', why: 'Invented.' },
  ],
  aspects: [
    { name: 'writing: coherence', text: 'It fell from 6 to 4.' },
    { name: 'writing: beauty', text: 'x' },
  ],
  compared: 'Yesterday it was band 5.5. Last week it was 8.5.',
  remember: 'On the one hand.',
  plan: [
    { activity: 'better', why: 'Your sentences.' },
    { activity: 'fly', why: 'x' },
  ],
  focus: 'spelling',
};

test('of the report of the AI only stays what can be proved', () => {
  const report = readDebrief(answer, factsOf(), CONTRACT);
  assert.equal(report.opening, 'Rough one today.');
  assert.deepEqual(report.costly, [
    {
      ...{ said: 'On the first hand', better: 'On the one hand', name: 'The right word', kind: 'word choice' },
      ...{ why: 'It is a fixed phrase.', again: 'yesterday' },
    },
  ]);
  assert.deepEqual(
    report.valuable.map((one) => one.quote),
    ['carry out a serious plan'],
  );
  assert.deepEqual(report.aspects, [{ name: 'writing: coherence', text: 'It fell from 6 to 4.' }]);
  assert.equal(report.compared, 'Yesterday it was band 5.5.');
  assert.deepEqual(
    report.plan.map((one) => one.activity),
    ['better'],
  );
  assert.equal(report.focus, 'spelling');
  assert.throws(() => readDebrief({ ...answer, opening: 'You made 999 mistakes.' }, factsOf(), CONTRACT));
});

test('the questions that he failed have a number too', () => {
  const misses = [{ id: '1', item: 'The pencil', kind: 'listening', ask: 'their ____', given: 'ship', want: 'sheep' }];
  const list = numberedMistakes(factsOf({ attempts: misses }));
  assert.equal(list.at(-1).better, 'sheep');
});

// ---------- the level of each skill ----------

const session = (date, skill, more, topic = TEN) => ({ date, skill, topic, ...more });

test('the ten questions move the level of the day, and the newest weighs more', () => {
  const sessions = [
    session('2026-12-28', 'writing', { band: 6.5 }),
    session('2026-12-29', 'writing', { band: 5.5 }),
    session('2027-01-01', 'writing', { band: 4.5 }),
  ];
  const { points, before, last, sure } = skillLevel('writing', sessions);
  assert.equal(points.length, 3);
  assert.ok(points[2].level < before && points[2].level > 4.5);
  assert.equal(last.band, 4.5);
  assert.equal(sure, 'first idea');
  const whole = skillLevel('writing', [...sessions, session('2027-01-01', 'writing', { band: 7 }, 'app: Essay')]);
  assert.ok(whole.level > 6, 'a whole essay weighs more than a few sentences');
});

test('listening and reading need five questions of the exam, and a dictation is not one of them', () => {
  const few = [
    session('2027-01-01', 'listening', {
      correct: 0,
      total: 2,
      skills: { listening: { 'part 4': [1, 1], gaps: [1, 1], dictation: [0, 1] } },
    }),
  ];
  const now = skillLevel('listening', few);
  assert.deepEqual([now.level, now.questions, now.missing], [null, 1, 4]);
  const mock = session('2026-08-11', 'listening', { correct: 15, total: 40 }, 'Mock test 1');
  const both = skillLevel('listening', [...few, mock]);
  assert.deepEqual(
    both.points.map((point) => point.date),
    ['2026-08-11', '2027-01-01'],
  );
  assert.equal(both.level, 4.5);
});

test('inside a skill: its criteria, or its parts with the weakest first', () => {
  const rows = [
    session('2027-01-01', 'writing', {
      skills: { writing: { coherence: 4, 'task 2': 4.5 }, reading: { gaps: [1, 2], headings: [3, 3] } },
    }),
  ];
  assert.deepEqual(insideSkill('writing', rows), [{ name: 'coherence', band: 4, before: null, last: 4 }]);
  assert.deepEqual(
    insideSkill('reading', rows).map((part) => part.name),
    ['gaps', 'headings'],
  );
});
