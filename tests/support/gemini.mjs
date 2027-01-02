// A model that always answers the same, for the tests. Some answers are bad on purpose, to see that the app stops them.

const piece = (item, type, inside) => ({
  item,
  type,
  cefr: 'B2',
  meaning: `the meaning of ${item}`,
  topic: 'everyday',
  form: `${item} + noun`,
  use: 'Use it at home.',
  parts: '',
  collocations: 'a, b',
  examples: ['Monday', 'Tuesday', 'Friday'].map((d, i) => ({
    level: i + 1,
    s: `On ${d}, my aunt said {${inside}} to him.`,
  })),
  similar: [
    { word: 'to accept', cefr: 'B1', same: true, gap: 'accept', note: 'Softer.' },
    { word: 'to confront', cefr: 'B2', same: false, gap: '', note: 'Stronger.' },
  ],
  mistakes: [
    { wrong: 'a true mistake', right: 'the right way', why: 'Because.' },
    { wrong: 'INVENTED mistake', right: 'x', why: 'y' },
  ],
  watch_out: '',
});
const why = (n, cause) => ({
  n,
  cause,
  confidence: 'medium',
  why: `Because of reason ${n}.`,
  rule: 'The rule.',
  rule_name: 'a rule',
  trick: 'Look first.',
  check: { sentence: 'It is ____.', answer: 'good', wrong: ['bad'], because: 'It is so.' },
});

/** The coach of the tests: first it looks, then it saves, then it answers. */
export function chat(contents) {
  const step = contents.filter((c) => c.parts.some((p) => p.functionResponse)).length;
  const said = contents.filter((c) => c.role === 'user' && c.parts[0].text).at(-1).parts[0].text;
  if (/how many/.test(said)) {
    const r = contents.at(-1).parts[0].functionResponse?.response.result;
    return r
      ? [{ text: `TOTAL ${r.mistakes}: ${r.kinds.map((k) => `${k.kind} ${k.times}`).join(', ')}` }]
      : [{ functionCall: { name: 'count_mistakes', args: { exercise: 'Fix the sentence', days: 1 } } }];
  }
  if (step === 0) {
    return [{ functionCall: { name: 'word_details', args: { item: 'scarce' } }, thoughtSignature: 'sig' }];
  }
  if (step === 1) {
    return [
      { functionCall: { name: 'save_word', args: { text: 'to be over the moon' } } },
      { functionCall: { name: 'suggest_activity', args: { activity: 'weak', why: 'Five minutes.' } } },
    ];
  }
  return [{ text: 'You failed **scarce** <img src=x> once.\n\n- One idea' }];
}

function explain(text) {
  const his = JSON.parse(text.match(/HIS TEXT: (".*?")(\n|$)/)[1]);
  if (/gotta/.test(his)) {
    return {
      kind: 'sentence',
      clean: 'You gotta face up to it.',
      fixed: 'It needs "to".',
      idea: 'Accept that it is real.',
      tone: 'informal',
      when: 'A friend is afraid.',
      skeleton: 'You gotta [verb].',
      pieces: [piece('to face up to something', 'phrasal', 'face up to')],
    };
  }
  const w = his.toLowerCase().replace(/s$/, '');
  return {
    kind: 'word',
    clean: his,
    fixed: '',
    idea: `The idea of ${w}.`,
    tone: 'neutral',
    when: 'Any day.',
    skeleton: '',
    pieces: [piece(w, 'word', w)],
  };
}

function diagnose(text) {
  const l = JSON.parse(text.split('ATTEMPTS:')[1]);
  return {
    items: l.map((a) => why(a.n, 'spanish')),
    pattern: { name: 'you translate', evidence: 'Twice.', advice: 'Think first.' },
    next: { activity: 'lab', topic: '', reason: 'It trains it.' },
    good: '',
  };
}

function correct(text) {
  const his = JSON.parse(text.replace('HIS MESSAGE: ', ''));
  return {
    english: true,
    natural: [],
    better: '',
    errors: his.includes('I am agree')
      ? [
          { wrong: 'I am agree', right: 'I agree', rule: 'agree is a verb', kind: 'verb form' },
          { wrong: 'not in his text', right: 'x', rule: 'y', kind: 'article' },
        ]
      : [],
  };
}

function plan() {
  return {
    comments: [
      { part: 'opinion', good: true, note: 'Clear.' },
      { part: 'ex1', good: false, note: 'Too general.' },
    ],
    answers_question: true,
    errors: [],
    better: [{ part: 'ex1', text: 'In my town, the bus is free.' }],
    next: 'Be concrete.',
  };
}

function read() {
  return {
    title: 'My text',
    text: [
      'A baker in a small town had a problem with flour, and it was scarce. '.repeat(6),
      'The town was quiet and cold in winter. '.repeat(8),
    ],
    used: ['scarce'],
    questions: [
      { type: 'tfn', question: 'Flour was scarce.', answer: 'True', wrong: [], quote: 'it was scarce', why: 'Yes.' },
      {
        type: 'gap',
        question: 'The baker lived in a small ____.',
        answer: 'town',
        wrong: [],
        quote: 'a small town',
        why: 'Yes.',
      },
      { type: 'tfn', question: 'He had a dog.', answer: 'Not given', wrong: [], quote: '', why: 'Nothing about it.' },
    ],
  };
}

function solve() {
  return [
    { n: 1, answer: 'True', good: true },
    { n: 2, answer: 'town', good: true },
    { n: 3, answer: 'Not given', good: true },
  ];
}

function speaking(text, parts) {
  return {
    answers: parts
      .filter((p) => p.inlineData)
      .map((_, i) => ({
        n: i + 1,
        transcript: 'Yesterday I go there and water was scarce.',
        errors: [
          { wrong: 'I go', right: 'I went', rule: 'past simple', kind: 'verb tense', why: 'It is finished.' },
          { wrong: 'go there', right: 'went away', rule: 'doubtful', kind: 'word choice', why: 'Not clear.' },
          { wrong: 'he never said this', right: 'x', rule: 'r', kind: 'article', why: 'y' },
        ],
        natural: [
          { said: 'water was scarce', better: 'there was hardly any water', kind: 'too formal', why: 'It is a story.' },
          { said: 'not in his answer', better: 'x', kind: 'too long', why: 'y' },
        ],
        better: 'Yesterday I went there.',
      })),
    sounds: [],
    used: ['scarce'],
    fluency: 6,
    vocabulary: 6,
    grammar: 5.5,
    pronunciation: 6.5,
    good: 'Clear.',
    next: 'Past simple.',
  };
}

function writing() {
  return {
    errors: [
      {
        wrong: 'peoples',
        right: 'people',
        rule: 'plural of person',
        kind: 'plural or uncountable',
        why: 'Already plural.',
      },
    ],
    natural: [],
    task: 6,
    coherence: 6,
    vocabulary: 6,
    grammar: 6,
    reasons: ['a', 'b', 'c', 'd'],
    good: 'Good.',
    next: 'More.',
    better: 'A better one.',
    upgrades: [{ simple: 'big', precise: 'considerable' }],
  };
}

/** It finds "carry … out", and with any other word it makes something up, to see that the app does not show it. */
function find(text) {
  const [, touched] = text.match(/«(.*?)»/);
  if (/carr|out/.test(touched)) {
    return {
      pieces: ['carried', 'out'],
      item: 'to carry out',
      type: 'phrasal',
      cefr: 'B2',
      meaning: 'to do a piece of work',
    };
  }
  return { pieces: ['not in the sentence'], item: 'to invent', type: 'phrasal', cefr: 'B2', meaning: 'an invention' };
}

const talk = () => ({ heard: 'I live here.', question: 'You live here! Why do you like it?' });
const check = (text) => text.split('\n').map((line) => ({ n: parseInt(line), ok: !line.includes('INVENTED') }));
const judge = () => ({ valid: false, fits: false, form: '', base: 'x', cefr: 'A1', note: 'No.' });

const listen = () => ({ transcript: 'Yesterday I go there and water was scarce.', unclear: ['there', 'never said'] });

/** A report with things that cannot be proved, to see that the app does not show them. */
const debrief = (text) => ({
  opening: 'A rough one today. You made 999 mistakes.',
  costly: [
    { n: 1, why: 'The past is finished.' },
    { n: 50, why: 'This mistake does not exist.' },
  ],
  valuable: [
    { quote: 'there and water', why: 'A good link.' },
    { quote: 'words that he never said', why: 'Invented.' },
  ],
  aspects: [
    {
      name: /speaking: grammar/.test(text) || !/writing/.test(text) ? 'speaking: grammar' : 'writing: grammar',
      text: 'It needs the past.',
    },
    { name: 'speaking: dancing', text: 'Invented.' },
  ],
  compared: 'The same as before.',
  remember: 'Yesterday, went.',
  plan: [
    { activity: 'weak', why: 'Five minutes.' },
    { activity: 'fly', why: 'Invented.' },
  ],
  focus: 'verb tense',
});

/** Which answer goes with which instructions. The first one that fits. */
const AGENTS = [
  [/^EXPLAIN$/, explain],
  [/DIAGNOSE/, diagnose],
  [/CORRECTOR/, correct],
  [/TALKER/, talk],
  [/^PLAN$/, plan],
  [/READER/, read],
  [/^FINDER$/, find],
  [/IELTS examiner\. Read the text/, solve],
  [/^CHECK$/, check],
  [/^LISTEN$/, listen],
  [/DEBRIEFER/, debrief],
  [/^SPEAKING$/, speaking],
  [/^WRITING$/, writing],
  [/(?:)/, judge],
];

/** What the model answers when the app asks for data. rules: the instructions of the agent. */
export function answer(rules, parts) {
  const text = parts.map((part) => part.text || '').join('\n');
  const [, agent] = AGENTS.find(([pattern]) => pattern.test(rules));
  return agent(text, parts);
}
