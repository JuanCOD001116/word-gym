// A fake Gemini without a network, for the unit tests: it answers what each test tells it.
import { GeminiClient } from '../../src/agent/gemini.js';

export const contract = {
  causes: {
    spanish: 'Spanish got in the way',
    rule: 'The rule',
    slip: 'A slip',
    spelling: 'Spelling',
    new: 'New to you',
    'mixed-up': 'Mixed',
  },
  activities: { weak: 'Hard ones', topic: 'A topic' },
  diagnosis: { type: 'OBJECT', properties: { cause: { type: 'STRING', enum: 'causes' } } },
  reader: { type: 'OBJECT' },
};
export const memoryStore = (o = {}) => ({
  get: (k, d) => (k in o ? structuredClone(o[k]) : d),
  set: (k, v) => {
    o[k] = structuredClone(v);
  },
  o,
});
export const say = (...parts) => ({
  status: 200,
  ok: true,
  json: async () => ({ candidates: [{ content: { role: 'model', parts } }] }),
});
export const fail = (status, body = '') => ({ status, ok: false, text: async () => body });
/** A client with a script: each call takes the next answer. */
export function clientWith(answers, more = {}) {
  const calls = [];
  const store = memoryStore();
  const client = new GeminiClient({
    key: () => 'k',
    models: ['a', 'b'],
    base: 'http://x',
    store,
    now: () => 1_800_000_000_000,
    ...more,
    fetch: async (url, o) => {
      calls.push({ model: url.match(/models\/(.+):/)[1], body: JSON.parse(o.body) });
      const x = answers.shift();
      if (x instanceof Error) throw x;
      return x;
    },
  });
  return { client, calls, store };
}
export const one = { system: 's', input: 'i', schema: {} };

/** What the coach can know about him, in the tests. */
export const memory = (over = {}) => ({
  words: () => [{ item: 'scarce', meaning: 'not enough', topic: 'nature', history: [] }],
  find: (i) => (i === 'scarce' ? { item: 'scarce', meaning: 'not enough', history: [] } : null),
  stateOf: () => 'hard',
  infoOf: () => ({}),
  attempts: () => [],
  writingRules: () => [],
  feedback: () => [],
  habits: () => [],
  portrait: () => null,
  favourites: () => ({}),
  exercisesOf: () => [],
  skill: async (n) => `# ${n}`,
  topics: () => ['nature'],
  today: () => '2027-01-10',
  ...over,
});
