// The form of each answer of Gemini. What does not fit in it does not enter the app.
import { NATURAL_KINDS } from './feedback-card.js';
import { MISTAKE_KINDS } from './sentence-check.js';
import { CEFR } from './word-state.js';
import { BOOLEAN, INTEGER, listOfObjects, NUMBER, objectOf, TEXT, TEXTS } from '../lib/gemini-schema.js';

const CEFR_SCHEMA = { type: 'STRING', enum: CEFR };

export const ITEM_TYPES = ['word', 'phrasal', 'expression', 'collocation', 'connector', 'grammar'];

export const LESSON_SCHEMA = objectOf({
  kind: { type: 'STRING', enum: ['word', 'phrase', 'sentence'] },
  clean: TEXT,
  fixed: TEXT,
  idea: TEXT,
  tone: TEXT,
  when: TEXT,
  skeleton: TEXT,
  pieces: listOfObjects({
    item: TEXT,
    type: { type: 'STRING', enum: ITEM_TYPES },
    cefr: CEFR_SCHEMA,
    meaning: TEXT,
    topic: TEXT,
    form: TEXT,
    use: TEXT,
    parts: TEXT,
    collocations: TEXT,
    examples: listOfObjects({ level: INTEGER, s: TEXT }),
    similar: listOfObjects({ word: TEXT, cefr: CEFR_SCHEMA, same: BOOLEAN, gap: TEXT, note: TEXT }),
    mistakes: listOfObjects({ wrong: TEXT, right: TEXT, why: TEXT }),
    watch_out: TEXT,
  }),
});

const ERROR_SCHEMA = listOfObjects({
  wrong: TEXT,
  right: TEXT,
  rule: TEXT,
  kind: { type: 'STRING', enum: MISTAKE_KINDS },
  why: TEXT,
});

/** What is right, but a native speaker would not say like that. */
export const NATURAL_SCHEMA = listOfObjects({
  said: TEXT,
  better: TEXT,
  kind: { type: 'STRING', enum: NATURAL_KINDS },
  why: TEXT,
});

/** Only what he said, and which of those words were not clear. */
export const LISTEN_SCHEMA = objectOf({ transcript: TEXT, unclear: TEXTS });

export const SPEAKING_SCHEMA = objectOf({
  answers: listOfObjects({ n: INTEGER, transcript: TEXT, errors: ERROR_SCHEMA, natural: NATURAL_SCHEMA, better: TEXT }),
  sounds: listOfObjects({ word: TEXT, heard: TEXT, tip: TEXT }),
  used: TEXTS,
  fluency: NUMBER,
  vocabulary: NUMBER,
  grammar: NUMBER,
  pronunciation: NUMBER,
  good: TEXT,
  next: TEXT,
});

export const WRITING_SCHEMA = objectOf({
  errors: ERROR_SCHEMA,
  natural: NATURAL_SCHEMA,
  task: NUMBER,
  coherence: NUMBER,
  vocabulary: NUMBER,
  grammar: NUMBER,
  reasons: TEXTS,
  good: TEXT,
  next: TEXT,
  better: TEXT,
  upgrades: listOfObjects({ simple: TEXT, precise: TEXT }),
});

/** Several short texts in one question: each one has its own better version, so they can never be mixed. */
export const SHORT_WRITINGS_SCHEMA = objectOf({
  ...WRITING_SCHEMA.properties,
  betters: listOfObjects({ n: INTEGER, better: TEXT }),
});

export const PLAN_PARTS = [
  ['opinion', 'Your answer to the question, in one sentence'],
  ['one', 'First main idea'],
  ['ex1', 'An example or a reason for it'],
  ['two', 'Second main idea'],
  ['ex2', 'An example or a reason for it'],
];

export const PLAN_SCHEMA = objectOf({
  comments: listOfObjects({
    part: { type: 'STRING', enum: PLAN_PARTS.map((part) => part[0]) },
    good: BOOLEAN,
    note: TEXT,
  }),
  answers_question: BOOLEAN,
  errors: ERROR_SCHEMA,
  better: listOfObjects({ part: { type: 'STRING', enum: PLAN_PARTS.map((part) => part[0]) }, text: TEXT }),
  next: TEXT,
});

export const NEXT_QUESTION_SCHEMA = objectOf({ heard: TEXT, question: TEXT });
