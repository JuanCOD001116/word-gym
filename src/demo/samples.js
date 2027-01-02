// The invented answers of Gemini for the demo.

export const SAMPLE_LESSON = {
  kind: 'sentence',
  clean: 'You gotta face up to it.',
  fixed: '"Face up" needs "to" and the thing that you face. "Gotta" is "have got to": only for speaking.',
  idea: 'You have to accept that something difficult is real, and do something about it.',
  tone: 'informal',
  when: 'A friend is avoiding a problem, and you want to help him to be brave.',
  skeleton: 'You gotta face up to [the problem].',
  pieces: [
    {
      item: 'to face up to something',
      type: 'phrasal',
      cefr: 'B2',
      meaning: 'to accept a difficult situation and deal with it',
      topic: 'feelings',
      form: 'face up to + noun / -ing',
      use: 'Use it when somebody was avoiding a problem. It suggests that being honest is hard.',
      parts: 'face (look at) + up to',
      collocations: 'face up to reality, the truth, the facts, your responsibilities',
      examples: [
        { level: 1, s: 'You need to {face up to} the truth.' },
        { level: 2, s: 'She finally {faced up to} her fear of flying.' },
        { level: 3, s: 'Governments must {face up to} the real cost of cheap energy.' },
      ],
      similar: [
        {
          word: 'to accept',
          cefr: 'B1',
          same: true,
          gap: 'accept',
          note: 'Softer. You can accept something good, too. You only face up to something hard.',
        },
        {
          word: 'to deal with',
          cefr: 'B1',
          same: false,
          gap: '',
          note: 'It is the action: you do something. Facing up comes before, in your head.',
        },
        {
          word: 'to confront',
          cefr: 'B2',
          same: false,
          gap: '',
          note: 'More direct and stronger. Often with a person.',
        },
      ],
      mistakes: [
        {
          wrong: 'He must face up the problem.',
          right: 'He must face up to the problem.',
          why: 'The verb needs "to" before the thing.',
        },
        {
          wrong: 'She faced up to tell him.',
          right: 'She faced up to telling him.',
          why: 'This "to" is a preposition, so the next verb takes -ing.',
        },
      ],
      watch_out: '"To face" alone also works: face the truth. With "up to" it sounds braver.',
    },
  ],
};

export const SAMPLE_HEARD = {
  text: 'Um, last year I have gone to Cartagena with my family. We was there for five days, and it depends of the weather if you enjoy it.',
  unclear: ['weather'],
};

export const SAMPLE_TALK = (count) => {
  const talk = {
    answers: [
      {
        n: 1,
        transcript:
          'Um, last year I have gone to Cartagena with my family. We was there for five days, and it depends of the weather if you enjoy it.',
        errors: [
          {
            wrong: 'I have gone',
            right: 'I went',
            rule: 'past simple with a finished time',
            kind: 'verb tense',
            why: '"Last year" is finished, so the verb goes in the past simple.',
          },
          {
            wrong: 'We was',
            right: 'We were',
            rule: 'was and were',
            kind: 'agreement',
            why: 'With "we", the past of "be" is "were".',
          },
          {
            wrong: 'depends of',
            right: 'depends on',
            rule: 'depend on',
            kind: 'preposition',
            why: 'In English, "depend" goes with "on".',
          },
        ],
        better:
          'Last year I went to Cartagena with my family. We spent five days there, and honestly, how much you enjoy it depends on the weather.',
      },
    ],
    sounds: [{ word: 'weather', heard: 'wedder', tip: 'Put your tongue between your teeth for the "th".' }],
    used: ['to come up with'],
    fluency: 6.5,
    vocabulary: 6,
    grammar: 5.5,
    pronunciation: 6.5,
    good: 'You gave a detail in every answer: "five days" makes the story real.',
    next: 'Work on the past simple. Tell the story of your day out loud every evening, in one minute.',
  };
  return { ...talk, answers: Array.from({ length: count }, (_, i) => ({ ...talk.answers[0], n: i + 1 })) };
};

export const SAMPLE_TEXT = () => ({
  errors: [],
  task: 6,
  coherence: 6,
  vocabulary: 6,
  grammar: 6,
  reasons: [
    'This is only a demo: nobody has read your text.',
    'Connect your repository and your Gemini key.',
    'Then each band comes with an example.',
    'And you see every mistake.',
  ],
  good: 'You tried the demo.',
  next: 'Connect it to get a real correction.',
  better: '',
  upgrades: [],
});

export const SAMPLE_CONTRACT = {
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
  activities: {
    today: "Today's round",
    weak: 'Hard ones',
    new: 'New words',
    lab: 'Grammar lab',
    write: 'Repair shop',
    listen: 'Listen and write',
    hear: 'IELTS listening',
    numbers: 'Numbers and names',
    'talk-p1': 'Speaking part 1',
    'talk-p2': 'Speaking part 2',
    'talk-words': 'Talk with your words',
    desk: 'Writing desk',
    better: 'Say it better',
    ielts: 'Reading',
    learn: 'Learn what you saved',
    topic: 'A topic',
    test: 'No-help test',
  },
  diagnosis: {
    type: 'OBJECT',
    properties: {
      items: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            n: { type: 'INTEGER' },
            cause: { type: 'STRING', enum: 'causes' },
            confidence: { type: 'STRING', enum: ['high', 'medium', 'low'] },
            why: { type: 'STRING' },
            rule: { type: 'STRING' },
            rule_name: { type: 'STRING' },
            trick: { type: 'STRING' },
            check: {
              type: 'OBJECT',
              properties: {
                sentence: { type: 'STRING' },
                answer: { type: 'STRING' },
                wrong: { type: 'ARRAY', items: { type: 'STRING' } },
                because: { type: 'STRING' },
              },
              required: ['sentence', 'answer', 'wrong', 'because'],
            },
          },
          required: ['n', 'cause', 'confidence', 'why', 'rule', 'rule_name', 'trick', 'check'],
        },
      },
      pattern: {
        type: 'OBJECT',
        properties: { name: { type: 'STRING' }, evidence: { type: 'STRING' }, advice: { type: 'STRING' } },
        required: ['name', 'evidence', 'advice'],
      },
      next: {
        type: 'OBJECT',
        properties: {
          activity: { type: 'STRING', enum: 'activities' },
          topic: { type: 'STRING' },
          reason: { type: 'STRING' },
        },
        required: ['activity', 'topic', 'reason'],
      },
      good: { type: 'STRING' },
    },
    required: ['items', 'pattern', 'next', 'good'],
  },
};

export const SAMPLE_NOTE =
  '## Connectors\n\n| Connector | What follows | Example |\n| :-- | :-- | :-- |\n| **although** | subject + verb | Although it was late, we kept walking. |\n| **despite** | noun or -ing | Despite the rain, we kept walking. |\n\n- Never use *but* in the same sentence as *although*.\n';

export const SAMPLE_WHY = (list) => ({
  items: list.slice(0, 6).map((attempt, i) => ({
    id: attempt.id,
    cause: i % 2 ? 'rule' : 'spanish',
    label: SAMPLE_CONTRACT.causes[i % 2 ? 'rule' : 'spanish'],
    confidence: i ? 'medium' : 'high',
    why: `You answered "${attempt.given}". In Spanish the sentence works like that, so your brain translated the structure and not the idea.`,
    rule: 'Think of the whole pattern, not of the single word.',
    rule_name: 'pattern of the word',
    trick: 'Before you answer, ask yourself what comes after the gap: a noun, a verb or a whole sentence?',
    check: {
      sentence: '____ it was raining, they went out.',
      answer: 'Although',
      wrong: ['Despite', 'However'],
      because: 'After the gap there is a subject and a verb, so it needs "although".',
    },
  })),
  good: 'You did not use hints.',
  pattern:
    list.length > 1
      ? {
          name: 'You translate the structure',
          evidence: `It happened with "${list[0].item}" and with "${list[1].item}".`,
          advice: 'Say the English sentence in your head before you look at the options.',
        }
      : null,
  next: { activity: 'lab', topic: '', reason: 'It trains whole structures, not single words.' },
});

export const SAMPLE_CHAT = (text) =>
  /why|fail/i.test(text)
    ? {
        text: 'Your last mistakes with **although** have the same cause: you put a noun after it, as in "Although the rain". In Spanish, *a pesar de* and *aunque* are closer to each other than their English cousins.\n\nTry this one: "____ his age, he runs every day." *Although* or *despite*? Tell me why.',
        effects: [
          { type: 'activity', activity: 'lab', topic: '', why: 'Six minutes with connectors, while it is fresh.' },
        ],
      }
    : {
        text: 'This is the demo, so I answer from a script. With your own key, I look at your words and your mistakes before I answer.',
        effects: [],
      };

export const SAMPLE_MINE = {
  id: 'mine-demo',
  title: 'The last bakery',
  band: 6.5,
  minutes: 7,
  mine: true,
  used: ['to run out of', 'scarce'],
  text: [
    'Every morning at five, Teresa opens the only bakery that is left in her village. Flour has become scarce since the mill closed, and last winter she ran out of it twice.',
    'She could have moved to the city. Instead, she asked her neighbours to grow wheat again, and eleven families said yes.',
    "Today the bread is more expensive than in the supermarket, but it is gone by nine o'clock.",
  ],
  q: [
    {
      t: 'tfn',
      s: 'There are other bakeries in the village.',
      a: 'False',
      why: 'It is "the only bakery that is left".',
    },
    { t: 'gap', s: 'Flour is difficult to find because the {mill} closed.', max: 2, why: '"Since the mill closed".' },
    { t: 'tfn', s: 'Teresa has two children.', a: 'Not given', why: 'The text does not speak about her children.' },
  ],
};

export const SAMPLE_PLAN = {
  comments: [
    { part: 'opinion', good: true, note: 'Clear and to the point.' },
    { part: 'one', good: true, note: 'Clear and to the point.' },
    { part: 'ex1', good: false, note: 'This is general. Name one place, one person or one number.' },
    { part: 'two', good: true, note: 'Clear and to the point.' },
    { part: 'ex2', good: true, note: 'Clear and to the point.' },
  ],
  answers_question: true,
  errors: [],
  better: [{ part: 'ex1', text: 'In my city, the library lends 3D printers, and small shops use them.' }],
  next: 'Choose examples that you have seen yourself.',
};

/** The report of the demo: the numbers are the real ones of this practice, and the words are only an example. */
export const SAMPLE_DEBRIEF = ({ mistakes, texts, criteria }) => ({
  opening:
    'This is only the demo, so nobody has read you. With your own key, your coach writes here about what you really said.',
  costly: mistakes.slice(0, 2).map(({ name, kind, examples: [{ said, better, why }], before }) => ({
    ...{ name, kind, said, better, why },
    ...(before && { again: before.last }),
  })),
  valuable: texts.length
    ? [
        {
          quote: texts[0].said.split(' ').slice(0, 4).join(' '),
          why: 'Here you read which of your words are worth points.',
        },
      ]
    : [],
  aspects: criteria.slice(0, 1).map(({ skill, name }) => ({
    name: `${skill}: ${name}`,
    text: 'Here you read what happened with each part of your mark.',
  })),
  compared: 'Here your coach compares this practice with yesterday and with the days before.',
  remember: 'One idea to keep, and no more.',
  plan: [{ activity: 'better', why: 'And what to do now, with a button that takes you there.' }],
  focus: mistakes[0]?.kind || '',
});
