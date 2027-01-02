// An invented vault for the tests: words, material, prompts and rules. Nothing here is about a real person.
import { createECDH } from 'node:crypto';
import { readFileSync } from 'node:fs';

const PUSH_KEY = (() => {
  const k = createECDH('prime256v1');
  k.generateKeys();
  return k.getPublicKey('base64url');
})();

const day = (n) => {
  const d = new Date(Date.now() - 5 * 36e5);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const word = (item, type, meaning, example, topic, extra = {}) => ({
  project: 'english',
  item,
  type,
  meaning,
  example,
  topic,
  cefr: 'B2',
  level: 1,
  next: day(0),
  history: [
    [day(-3), 'right', 'app', 'recall'],
    [day(-1), 'wrong', 'app', 'recall'],
  ],
  ...extra,
});
const PROGRESS = [
  word('scarce', 'word', 'in very short supply', 'Clean water is becoming scarce.', 'environment', {
    also: [{ answer: 'limited', cefr: 'B1', gap: 'limited', note: 'Softer.' }],
  }),
  word('to come up with', 'phrasal', 'to think of an idea', 'She came up with a better plan.', 'phrasal verbs'),
  word('although', 'connector', 'despite the fact that', 'Although it was late, we kept walking.', 'connectors'),
  word('to run out of', 'phrasal', 'to have no more left', 'We ran out of petrol.', 'phrasal verbs'),
  word('out of the blue', 'expression', 'suddenly and without warning', 'She called me out of the blue.', 'everyday'),
  word('commuter', 'word', 'a person who travels to work every day', 'The commuter waited for the train.', 'travel'),
  word(
    'to pose a threat',
    'collocation',
    'to create a serious danger',
    'Rising seas pose a threat to cities.',
    'environment',
  ),
  word('therefore', 'connector', 'for that reason', 'It rained; therefore, we stayed at home.', 'connectors'),
];
const QUEUE = [
  word('to call it a day', 'expression', 'to stop working for today', "I'm tired. Let's call it a day.", 'everyday'),
].map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !['level', 'next', 'history'].includes(k))));
const BANK = PROGRESS.map((r, i) => ({
  item: r.item,
  ex: [{ k: 's', l: 2, s: `In sentence number ${i + 1}, my aunt wrote {${r.item.replace(/^to /, '')}} on the wall.` }],
}));
const talk = (id, part, lines, q) => ({
  id,
  part,
  title: `Test ${id}`,
  band: 6,
  head: 'A form',
  voices: part === 1 ? { A: 'a', B: 'b' } : { A: 'a' },
  who: { A: 'Agent', B: 'Caller' },
  lines,
  q,
});
const LISTEN = [
  talk(
    'one',
    1,
    [
      ['A', 'Good morning.'],
      ['B', "It's Brathwaite, at a quarter to ten."],
      ['A', "That's twenty-seven pounds fifty."],
    ],
    [
      { t: 'gap', s: 'Name: {Brathwaite}', line: 1 },
      { t: 'gap', s: 'Time: {9:45/quarter to ten}', line: 1 },
      { t: 'gap', s: 'Price: £{27.50}', line: 2, why: 'He says fifty at the end.' },
    ],
  ),
  talk(
    'two',
    2,
    [
      ['A', 'Welcome.'],
      ['A', 'The wall was built because of the wind.'],
    ],
    [{ t: 'mc', s: 'Why was the wall built?', a: 'The wind', no: ['Thieves', 'Deer'], line: 1 }],
  ),
];
const READ = [
  {
    id: 'glass',
    title: 'Glass',
    band: 7,
    minutes: 10,
    text: ['Glass is made of sand.'],
    q: [
      { t: 'tfn', s: 'Glass is made of sand.', a: 'True', why: 'It says it.' },
      { t: 'gap', s: 'Glass is made of {sand}.', max: 2, why: 'It says it.' },
    ],
  },
];
READ.push(
  {
    id: 'kinds',
    title: 'All the kinds',
    band: 8,
    minutes: 10,
    lists: {
      headings: [
        { k: 'i', t: 'First idea' },
        { k: 'ii', t: 'Second idea' },
        { k: 'iii', t: 'Extra' },
      ],
    },
    text: ['One.', 'Two.'],
    q: [
      { t: 'opt', from: 'headings', s: 'Paragraph A', a: 'i', why: 'x' },
      { t: 'opt', from: 'headings', s: 'Paragraph B', a: 'ii', why: 'x' },
      { t: 'tfn', yn: 1, s: 'He likes it.', a: 'Not given', why: 'x' },
    ],
  },
  {
    id: 'box',
    title: 'A box',
    band: 8,
    minutes: 10,
    lists: { words: [{ k: 'sun' }, { k: 'moon' }] },
    text: ['The sun.'],
    q: [{ t: 'opt', from: 'words', s: 'The ____ is hot.', a: 'sun', why: 'x' }],
  },
);
LISTEN.push({
  ...talk(
    'plan',
    2,
    [
      ['A', 'The café is on the left.'],
      ['A', 'Ann is against it.'],
    ],
    [
      { t: 'opt', from: 'map', s: 'Café', a: 'A', line: 0 },
      { t: 'opt', from: 'people', s: 'Against it', a: 'B', line: 1 },
    ],
  ),
  map: {
    w: 100,
    h: 60,
    parts: [
      { r: [0, 0, 40, 40], k: 'A' },
      { r: [50, 0, 40, 40], k: 'B' },
    ],
  },
  lists: {
    map: [{ k: 'A' }, { k: 'B' }],
    people: [
      { k: 'A', t: 'Tom' },
      { k: 'B', t: 'Ann' },
    ],
  },
});
const PROMPTS = {
  part1: [
    { t: 'Home', q: ['Where do you live?', 'Do you like it?', 'What would you change?', 'Will you stay there?'] },
  ],
  cards: [
    {
      t: 'a place you like',
      say: ['where it is', 'why you like it'],
      part3: ['Why do people travel?', 'Is it good?', 'Will it change?'],
    },
  ],
  explain: ['how a lift works'],
  task2: [{ id: 't2-1', q: 'Should museums be free?', type: 'opinion' }],
  task1: [
    {
      id: 'c1',
      title: 'Water used by two sectors',
      kind: 'line',
      unit: 'litres',
      x: ['2000', '2010', '2020'],
      y: { Farming: [60, 65, 50], Homes: [10, 20, 30] },
    },
  ],
};
const RULES =
  '# x\n\n---\n\n## explain\n\nEXPLAIN\n\n## explain-check\n\nCHECK\n\n## listen\n\nLISTEN\n\n## speaking\n\nSPEAKING\n\n## writing\n\nWRITING\n\n## plan\n\nPLAN\n';
const CONTRACT = {
  causes: {
    spanish: 'Spanish got in the way',
    rule: 'The rule is not clear yet',
    'mixed-up': 'You mixed two words',
    form: 'Right idea, wrong form',
    spelling: 'Spelling',
    ear: 'Your ear missed it',
    reading: 'You read too fast',
    slip: 'A slip: you know this',
    new: 'New to you',
    'not-sure': 'I am not sure why',
  },
  activities: { weak: 'Hard ones', lab: 'Grammar lab', topic: 'A topic', listen: 'Listen and write' },
  diagnosis: { type: 'OBJECT', properties: {} },
  correction: { type: 'OBJECT', properties: {} },
  reader: { type: 'OBJECT', properties: {} },
  finder: { type: 'OBJECT', properties: {} },
  debrief: { type: 'OBJECT', properties: {} },
};
const CONFIG = {
  models: { fast: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'] },
  team: {
    corrector: { job: 'Decides', models: 'fast', per_day: 80 },
    detective: { job: 'Finds why', models: 'fast', per_day: 60 },
    coach: { job: 'Talks', models: 'fast', per_day: 60 },
  },
  questions_per_day: 300,
  analysis: 'smart',
  skills: ['word'],
};
const shelf = (id, title, group, topics) => ({
  id,
  title,
  level: 'B2',
  group,
  topics,
  sources: [],
  note: `10-English-IELTS/Notes/${id}.md`,
  section: 'Verbs',
});
const SHELVES = [
  shelf('phrasal', 'Phrasal verbs', 'C1 notebook', ['phrasal verbs']),
  shelf('green', 'The environment', 'B2 notebook', ['environment']),
];
/** One section has just grown, and the new batch of another one is on its way. */
const GROWTH = {
  'notes green': {
    title: 'The environment',
    total: 10,
    done: 6,
    last: { date: day(-1), new: ['to dry up', 'a drought'], similar: ['scarce'] },
  },
  'numbers name': { title: 'Names and spelling', total: 5, done: 4, order: { since: day(0), new: 1, similar: 1 } },
  'numbers time': { title: 'Times', total: 4, done: 0 },
  'listening 1': { title: 'Part 1', total: 5, done: 1 },
  'pairs ship-sheep': { title: 'ship / sheep', total: 1, done: 0 },
  'essay opinion': { title: 'Essays: opinion', total: 1, done: 0 },
};
/** The first part of the story, as in the demo, and a second one with only one chapter. */
const STORY = JSON.parse(readFileSync(new URL('../../src/demo/data/story.json', import.meta.url)));
const LAST = { ...STORY.part[0], n: 6, title: 'The notebook' };
const STORY_INDEX = {
  ...STORY.index,
  from: day(0),
  parts: [...STORY.index.parts, { ...STORY.index.parts[0], part: 2, title: 'Two', chapters: [LAST] }],
};
/** Two days of feedback, in two months: one card comes back today, and the chat is only for the coach. */
const fixed = (wrong, right, kind) => ({ wrong, right, kind, rule: 'a rule', why: `Because of ${right}.` });
const CARDS = [
  {
    ...{ id: 'c1', date: day(-40), from: 'writing', ask: 'Should museums be free?' },
    ...{
      said: 'The culture depends of the people.',
      better: 'Culture depends on people.',
      next: 'Look at every "the".',
    },
    fixes: [fixed('The culture', 'Culture', 'article'), fixed('depends of', 'depends on', 'preposition')],
    review: { level: 1, next: day(0), history: [[day(-3), 'right', 'x']] },
  },
  {
    ...{ id: 'c2', date: day(0), from: 'speaking', ask: 'What do you do at weekends?' },
    ...{ said: 'It depends of the weather, I think.', better: 'It depends on the weather, I think.' },
    fixes: [fixed('depends of', 'depends on', 'preposition')],
  },
  {
    ...{ id: 'c3', date: day(0), from: 'chat', said: 'Can you explain me this word please?' },
    better: 'Can you explain it?',
  },
];
const monthOf = (card) => card.date.slice(0, 7);
const PORTRAIT = {
  ...{ date: day(0), cards: 5, voice: 'You are clear <b>always</b>.', next: 'Look at the preposition.' },
  strengths: [{ text: 'You answer first.', quote: 'It depends' }],
  habits: [{ name: 'of for on', what: 'You translate.', instead: 'Think on.', quotes: ['depends of'] }],
};
const DRILL = {
  habit: 'preposition',
  ex: [
    {
      k: 'c',
      l: 2,
      s: 'The price depends {} the day.',
      a: 'on',
      no: [
        ['of', 'It is Spanish'],
        ['in', 'No'],
        ['at', 'No'],
      ],
    },
  ],
};
const FEEDBACK = Object.fromEntries(
  [...new Set(CARDS.map(monthOf))].map((month) => [
    `00-System/feedback/${month}.jsonl`,
    `${CARDS.filter((card) => monthOf(card) === month)
      .map((card) => JSON.stringify(card))
      .join('\n')}\n`,
  ]),
);

const jsonl = (l) => `${l.map((x) => JSON.stringify(x)).join('\n')}\n`;
/** The files of the vault as they are before each test: { path: text } */
export const newVault = () => ({
  ...FEEDBACK,
  '00-System/feedback/index.json': JSON.stringify({ months: [...new Set(CARDS.map(monthOf))].sort() }),
  '00-System/favourites.json': JSON.stringify({
    'word:scarce': [`${day(-1)}T10:00`, 1],
    'card:c1': [`${day(-1)}T10:00`, 0],
  }),
  '00-System/agent/portrait.json': JSON.stringify(PORTRAIT),
  '00-System/habit-drills.jsonl': jsonl([DRILL]),
  '00-System/progress.jsonl': jsonl(PROGRESS),
  '00-System/queue.jsonl': jsonl(QUEUE),
  '00-System/bank.jsonl': jsonl(BANK),
  '00-System/listenings.jsonl': jsonl(LISTEN),
  '00-System/readings.jsonl': jsonl(READ),
  '00-System/prompts.json': JSON.stringify(PROMPTS),
  '00-System/teacher-rules.md': RULES,
  '00-System/goal.json': JSON.stringify({ exam: day(50), sure: false, band: 7 }),
  '00-System/exercise-rules.md': '# x\n---\nWRITE',
  '00-System/sessions.jsonl': jsonl([
    {
      date: day(-1),
      project: 'english',
      skill: 'vocabulary',
      minutes: 9,
      correct: 8,
      total: 10,
      band: null,
      topic: "app: Today's round",
    },
  ]),
  '00-System/agent/coach.md':
    '# x\n\n## identity\nWHO\n\n## diagnose\nDIAGNOSE\n\n## chat\nCHAT\n\n## correct\nCORRECTOR\n\n## talk\nTALKER\n\n## reader\nREADER\n\n## finder\nFINDER\n\n## debrief\nDEBRIEFER\n',
  '00-System/agent/contract.json': JSON.stringify(CONTRACT),
  '00-System/agent/config.json': JSON.stringify(CONFIG),
  '00-System/shelves.json': JSON.stringify(SHELVES),
  '00-System/growth.json': JSON.stringify({ sections: GROWTH }),
  '10-English-IELTS/New-lessons/green.md':
    '---\ntype: new-lessons\n---\n\n# The environment: new lessons\n\n## 2027-01-01\n\n### to dry up\n\n**When.** A river.\n',
  '00-System/coach.json': JSON.stringify({
    date: day(0),
    headline: 'Today: scarce',
    message: 'You failed it twice.',
    focus: ['scarce'],
    pick: { activity: 'weak', topic: '', why: 'Five minutes.' },
    push: 'x',
  }),
  '00-System/sounds-lab.json': JSON.stringify({
    pairs: [{ a: 'ship', b: 'sheep', tip: 'Long.' }],
    endings: [
      { w: 'worked', e: '/t/' },
      { pair: ['I walk.', 'I walked.'], tip: 'Small.' },
    ],
    stress: [{ s: ['pho', 'to', 'graph'], i: 0 }],
    links: [{ p: 'an apple', how: 'Join them.' }],
    aloud: [{ s: 'The three brothers.', focus: 'th' }],
  }),
  '00-System/writing.jsonl': jsonl([
    {
      date: day(0),
      where: 'app',
      exercise: 'Fix the sentence',
      text: 'although it rained, i left',
      errors: [
        { rule: 'capital at the start of a sentence', kind: 'capital letter', wrong: 'although', right: 'Although' },
        { rule: 'capital I', kind: 'capital letter', wrong: 'i', right: 'I' },
      ],
    },
    {
      date: day(-20),
      where: 'app',
      text: 'old',
      errors: [{ rule: 'spelling: x', kind: 'spelling', wrong: 'old', right: 'x' }],
    },
  ]),
  '00-System/story/index.json': JSON.stringify(STORY_INDEX),
  '00-System/story/finds.json': JSON.stringify(STORY.finds),
  '00-System/story/part-1.json': JSON.stringify(STORY.part),
  '00-System/story/part-2.json': JSON.stringify([LAST]),
  '00-System/push.json': JSON.stringify({ key: PUSH_KEY, devices: [], sent: {} }),
  '10-English-IELTS/Notes/phrasal.md':
    '# Mine\n\n## Nouns\n\nNOT THIS\n\n## Verbs\n\n| Verb | Means |\n| -- | -- |\n| **run out of** | [[x|to have no more]] |\n\n## After\n\nNOT THIS\n',
  '01-Inbox/Words-to-learn.md': '# Words\n\n- You gotta face up\n- Deeds\n',
});
