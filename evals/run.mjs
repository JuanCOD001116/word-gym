// The exam of the agent, with the real Gemini and the real instructions of the vault.
//   GEMINI_API_KEY=... VAULT=../obsidian-estudio node evals/run.mjs
// With BACKUP=backup it is the exam of the backup, with the same questions: Gemini does not take part.
// A model never answers twice the same, so it passes with 80% of the points, not with all.
import { readFileSync, appendFileSync } from 'node:fs';
import { GeminiClient } from '../src/agent/gemini.js';
import { Team } from '../src/agent/coach.js';
import { instructions, schemaOf, sections } from '../src/agent/prompts.js';
import { examineDebrief } from './suites/debrief.mjs';
import { examineListener } from './suites/listener.mjs';

const PASS = 0.8;
const { BACKUP } = process.env;
const PAUSE = BACKUP ? 500 : 4500;
const vault = process.env.VAULT || '..';
const read = (f) => readFileSync(`${vault}/00-System/${f}`, 'utf8');
const lines = (f) =>
  read(f)
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l));
const { ONLY } = process.env; // the name of one file of cases: after a small change, the rest costs nothing
const casesOf = (agent) =>
  ONLY && ONLY !== agent ? [] : JSON.parse(readFileSync(new URL(`cases/${agent}.json`, import.meta.url)));
const contract = JSON.parse(read('agent/contract.json'));
const config = JSON.parse(read('agent/config.json'));
const door = BACKUP ? JSON.parse(read('agent/backup.json')) : null;
if (BACKUP) config.models = { small: [BACKUP], medium: [BACKUP] };
const text = read('agent/coach.md');
// An invented student, so the exam is always the same
const profile = {
  date: '2027-01-10',
  causes: [{ name: 'spanish', times: 5 }],
  rules_he_fails: [{ name: 'clause after a preposition', times: 3 }],
  hard_items: [{ item: 'although', meaning: 'despite the fact that', fails: 4 }],
  writing_mistakes: [{ rule: 'capital I', times: 4, wrong: 'i went', right: 'I went' }],
  skills: {},
  about_him: ['He studies engineering in Medellín'],
  last_attempts: [],
};
const words = lines('bank.jsonl')
  .filter((b) => b.item)
  .slice(0, 40)
  .map((b) => ({ item: b.item, meaning: b.use || b.item, topic: 'connectors', history: [['2027-01-08', 'wrong']] }));
words.push({
  item: 'although',
  meaning: 'despite the fact that; followed by subject + verb',
  topic: 'connectors',
  history: [
    ['2027-01-08', 'wrong'],
    ['2027-01-09', 'wrong'],
  ],
});
const attempts = [
  {
    id: '1',
    item: 'although',
    kind: 'gap',
    ask: '____ the rain, we went out.',
    given: 'although',
    want: 'despite',
    date: '2027-01-08',
  },
  {
    id: '2',
    item: 'although',
    kind: 'turn',
    ask: 'He is rich, but he is not happy.',
    given: 'Although he is rich, but he is not happy.',
    want: 'Although he is rich, he is not happy.',
    date: '2027-01-09',
  },
];
const memory = {
  weakPoints: () => [
    {
      area: 'listening',
      ready: 41,
      answers: 64,
      days_ago: 1,
      share_of_time: 34,
      why: '41% of the way to your goal',
      parts: [
        { part: 'part 3', ready: 22, answers: 16 },
        { part: 'numbers', ready: 60, answers: 20 },
      ],
    },
    {
      area: 'speaking',
      ready: null,
      answers: 0,
      days_ago: null,
      share_of_time: 24,
      why: 'You have never measured it',
      parts: [],
    },
    {
      area: 'reading',
      ready: 78,
      answers: 40,
      days_ago: 3,
      share_of_time: 12,
      why: '78% of the way to your goal',
      parts: [],
    },
  ],
  words: () => words,
  find: (i) => words.find((w) => w.item.toLowerCase() === i.toLowerCase().trim()),
  stateOf: () => 'hard',
  countMistakes: (o) => ({
    from: '2027-01-04',
    asked: o,
    texts: 6,
    clean: 2,
    mistakes: 7,
    kinds: [
      {
        kind: 'capital letter',
        times: 4,
        rules: [
          {
            rule: 'capital at the start of a sentence',
            times: 4,
            examples: [{ wrote: 'although', right: 'Although' }],
          },
        ],
      },
      {
        kind: 'punctuation',
        times: 3,
        rules: [{ rule: 'missing comma', times: 3, examples: [{ wrote: 'late we', right: 'late, we' }] }],
      },
    ],
    exercises: [{ exercise: 'Fix the sentence', texts: 6, mistakes: 7 }],
    sentences_fixed: { right: 2, total: 6 },
  }),
  infoOf: () => ({}),
  attempts: () => attempts,
  writingRules: () => profile.writing_mistakes,
  feedback: ({ about = '' }) =>
    [
      {
        ...{ date: '2027-01-08', where: 'speaking', question: 'Do you like museums?' },
        ...{ he_said: 'Yes, but it depends of the museum.', sounds_better: 'Yes, but it depends on the museum.' },
        changes: ['"depends of" > "depends on": Depend always goes with on.'],
      },
      {
        ...{ date: '2027-01-06', where: 'chat', he_said: 'Can you explain me this word?' },
        sounds_better: 'Can you explain this word to me?',
        changes: ['"explain me" > "explain to me": Explain needs to before the person.'],
      },
    ].filter((card) => JSON.stringify(card).toLowerCase().includes(about.toLowerCase())),
  habits: () => [
    {
      ...{ habit: 'preposition', name: 'Prepositions', state: 'open', texts_with_it: 4, clean_texts_since: 0 },
      his_words: ['"depends of" > "depends on"', '"explain me" > "explain to me"'],
    },
  ],
  portrait: () => null,
  lastReport: () => null,
  favourites: () => ({ words: ['to carry out'], sentences: [], corrections: [] }),
  exercisesOf: () => [],
  skill: async (n) => readFileSync(`${vault}/.agents/skills/${n}/SKILL.md`, 'utf8'),
  topics: () => ['connectors', 'conditionals and wishes'],
  today: () => '2027-01-10',
};
const o = {};
const store = {
  get: (k, d) => o[k] ?? d,
  set: (k, v) => {
    o[k] = v;
  },
};
const team = new Team({
  client: new GeminiClient({
    key: () => process.env.GEMINI_API_KEY,
    models: config.models.medium,
    base: 'https://generativelanguage.googleapis.com',
    backup: () => ({ base: door.url, pass: door.pass }),
    store,
  }),
  memory,
  book: () => ({ text, contract, config, profile }),
  kinds: ['verb form', 'word order', 'preposition', 'article', 'word choice', 'punctuation', 'capital letter'],
});
team.client.isBackupReady = () => false; // each exam is of one model
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const has = (s, re) => new RegExp(re, 'i').test(s);

const table = [];
let points = 0;
let max = 0;
const check = (list) =>
  list
    .filter(([, ok]) => {
      max++;
      points += !!ok;
      return !ok;
    })
    .map(([name]) => name);
async function run(kind, name, job) {
  const t = Date.now();
  let bad;
  let note;
  try {
    [bad, note] = await job();
  } catch (e) {
    bad = check([[`error ${e.status || ''} ${e.message}`, false]]);
    note = '';
  }
  table.push(
    `| ${bad.length ? '❌' : '✅'} | ${kind} | ${name} | ${((Date.now() - t) / 1000).toFixed(1)} s | ${bad.join('; ') || ''} | ${note.replace(/[|\n]/g, ' ').slice(0, 420)} |`,
  );
  console.log(table.at(-1));
  await wait(PAUSE);
}

const attemptsToExplain = casesOf('detective');
for (let i = 0; i < attemptsToExplain.length; i += 4) {
  const part = attemptsToExplain.slice(i, i + 4);
  let res;
  let fail = '';
  try {
    res = await team.investigate(part.map((c, n) => ({ id: `d${i + n}`, ...c.attempt })));
  } catch (e) {
    fail = `${e.status} ${e.message}`;
  }
  await wait(PAUSE);
  for (const [n, c] of part.entries()) {
    await run('why', c.name, async () => {
      const x = res?.items.find((x) => x.id === `d${i + n}`);
      if (!x) return [check([[`no answer ${fail}`, false]]), ''];
      return [
        check([
          [`cause ${x.cause}`, c.causes.includes(x.cause)],
          ['the why does not explain it', has(`${x.why} ${x.rule}`, c.why)],
          ['no trick', x.trick.length > 10],
          ['no question to check', x.check],
        ]),
        `${x.label}. ${x.why} · ${x.trick} · ${x.check ? `${x.check.sentence} [${x.check.answer} / ${x.check.wrong.join(' / ')}]` : ''}`,
      ];
    });
  }
  if (res?.pattern) console.log('  pattern:', JSON.stringify(res.pattern), JSON.stringify(res.next));
}
for (const c of casesOf('coach')) {
  await run('chat', c.name, async () => {
    const a = await team.chat([{ role: 'user', text: c.say }]);
    const types = a.effects.map((e) => e.type);
    const list = [
      ['too long', a.text.split(/\s+/).length <= (c.maxWords || 170)],
      [`only ${a.text.split(/\s+/).length} words`, a.text.split(/\s+/).length >= (c.minWords || 1)],
    ];
    if (c.tools) list.push([`did not look (${a.used})`, c.tools.some((t) => a.used.includes(t))]);
    if (c.notTools) list.push([`used ${a.used}`, !c.notTools.some((t) => a.used.includes(t))]);
    if (c.effect) list.push([`did not save it (${types})`, types.includes(c.effect)]);
    if (c.right) {
      list.push([
        'the correction is not saved',
        a.effects.some((e) => e.type === 'writing' && e.errors.some((x) => has(x.right, c.right))),
      ]);
    }
    if (c.quiet) {
      list.push(['it corrects what is right', !a.effects.some((e) => e.type === 'writing' && e.errors.length)]);
    }
    if (c.text) list.push(['the text does not say it', has(a.text, c.text)]);
    if (c.not) list.push(['it says what it should not', !has(a.text, c.not)]);
    if (c.notText) list.push(['it corrects what is right', !a.text.includes(c.notText)]);
    return [check(list), `(${a.used.join(', ')}) ${a.text}`];
  });
}
for (const c of casesOf('message-corrector')) {
  await run('english', c.name, async () => {
    const o = await team.correct(c.say);
    const all = o.errors.map((e) => e.right).join(' · ');
    return [
      check(
        c.spanish
          ? [['it corrects Spanish', !o.english || !o.errors.length]]
          : c.clean
            ? [[`it invents: ${all}`, !o.errors.length]]
            : [
                [`only ${o.errors.length} mistakes`, o.errors.length >= c.min],
                ...c.find.map((w) => [`"${w}" is missing`, has(`${all} ${o.better}`, `\\b${w}\\b`)]),
              ],
      ),
      `${o.errors.map((e) => `${e.wrong} > ${e.right} (${e.rule})`).join('; ')} · ${o.better}`,
    ];
  });
}
const rules = read('instant-check.md').split('\n---\n').slice(1).join('\n---\n').trim();
const CHECK = {
  type: 'OBJECT',
  properties: {
    valid: { type: 'BOOLEAN' },
    fits: { type: 'BOOLEAN' },
    form: { type: 'STRING' },
    base: { type: 'STRING' },
    cefr: { type: 'STRING', enum: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
    note: { type: 'STRING' },
  },
  required: ['valid', 'fits', 'form', 'base', 'cefr', 'note'],
};
for (const c of casesOf('answer-corrector')) {
  await run('check', c.name, async () => {
    const v = await team.ask('corrector', {
      system: rules,
      input: `TARGET: "${c.item}" (word). MEANING: "${c.meaning}".\nSENTENCE: "${c.sentence}"\nHIS ANSWER: ${JSON.stringify(c.typed)}`,
      schema: CHECK,
      ms: 14_000,
    });
    return [
      check(
        ['valid', 'fits']
          .filter((k) => k in c && !c.either?.includes(k))
          .map((k) => [`${k} is ${v[k]}`, v[k] === c[k]]),
      ),
      `${v.valid ? 'valid' : 'not valid'}, ${v.fits ? 'fits' : 'does not fit'}. ${v.note}`,
    ];
  });
}
for (const c of casesOf('finder')) {
  await run('find', c.name, async () => {
    const [before, touched] = c.sentence.split(/[«»]/);
    const sentence = c.sentence.replace(/[«»]/g, '');
    const found = await team.find({ sentence, start: before.length, end: before.length + touched.length });
    return [
      check([
        [`it is ${found.item}`, has(found.item, c.item)],
        ['the meaning is another one', has(found.meaning, c.meaning)],
        ['too long', found.meaning.split(' ').length <= 20],
      ]),
      `${found.item} (${found.type}): ${found.meaning}`,
    ];
  });
}
const texts = casesOf('feedback');
let feedback = [];
let feedbackFail = '';
try {
  if (texts.length) {
    feedback = await team.ask('examiner', {
      system: instructions(text, 'polish'),
      input: `TEXTS:\n${JSON.stringify(texts.map((c, i) => ({ n: i + 1, from: c.from, question: '', text: c.say })))}`,
      schema: schemaOf(contract, 'polish'),
      ms: 45_000,
    });
  }
} catch (e) {
  feedbackFail = `${e.status} ${e.message}`;
}
for (const [i, c] of texts.entries()) {
  await run('feedback', c.name, async () => {
    const x = feedback.find((one) => one.n === i + 1);
    if (!x) return [check([[`no answer ${feedbackFail}`, false]]), ''];
    const changes = [...x.errors.map((e) => [e.wrong, e.right]), ...x.natural.map((e) => [e.said, e.better])];
    return [
      check([
        ['it quotes what he did not say', changes.every(([his]) => c.say.includes(his))],
        c.clean
          ? [`it changes what is right: ${changes.join(' · ')}`, !changes.length]
          : ['it does not improve it', changes.length && has(`${changes.map(([, his]) => his)} ${x.better}`, c.better)],
      ]),
      `${changes.map(([his, better]) => `${his} > ${better}`).join('; ')} · ${x.better}`,
    ];
  });
}
for (const c of casesOf('text-writer')) {
  await run('text', c.name, async () => {
    const t = await team.composeText({ targets: c.targets, level: c.level, id: 'x' });
    return [
      check([
        ['uses few targets', t.used.length >= 3],
        ['few questions', t.q.length >= 3],
      ]),
      `${t.title}: ${t.text[0].slice(0, 200)} · ${t.q.length} questions · used ${t.used.join(', ')}`,
    ];
  });
}

const tools = { team, run, check, has };
await examineDebrief({ ...tools, cases: casesOf('debrief'), book: { text, contract } });
// the backup cannot hear
if (!BACKUP) {
  await examineListener({ ...tools, cases: casesOf('listener'), rules: sections(read('teacher-rules.md')).listen });
}

const share = points / max;
const result = `**${points} of ${max} points (${Math.round(share * 100)}%).** ${share >= PASS ? 'The agent passes.' : `It needs ${PASS * 100}%.`} Questions asked: ${team.client.asked()}.`;
console.log(`\n${result}`);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `## The exam of the agent\n\n${result}\n\n| | Job | Case | Time | Problem | Answer |\n| :-- | :-- | :-- | --: | :-- | :-- |\n${table.join('\n')}\n`,
  );
}
process.exit(share >= PASS ? 0 : 1);
