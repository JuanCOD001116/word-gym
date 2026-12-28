// A reading text made to measure, with the words and the structures that he chose to study.
import { instructions, schemaOf, tidy } from './prompts.js';

const words = (text) =>
  tidy(text)
    .toLowerCase()
    .replace(/[^a-z0-9' ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

export const readerRequest = ({ coachText, contract, targets, level, topic = 'free' }) => ({
  system: instructions(coachText, 'reader'),
  schema: schemaOf(contract, 'reader'),
  temperature: 0.8,
  input: `TARGETS: ${JSON.stringify(targets.map(({ item, meaning }) => ({ item, meaning })))}\nLEVEL: band ${level}\nTOPIC: ${topic}`,
});

const LENGTH = { min: 110, max: 330 };
const MIN_QUESTIONS = 3;

/** Each kind of question, in the form of the app. Null if it is not complete or its answer is not in the text. */
const READERS = {
  tfn: ({ s: sentence, a: answer, quote }) =>
    ['True', 'False', 'Not given'].includes(answer) && (answer === 'Not given') === !quote
      ? { t: 'tfn', s: sentence, a: answer }
      : null,
  gap({ s: sentence, a: answer, whole }) {
    const isClear =
      answer &&
      sentence.split('____').length === 2 &&
      whole.includes(answer.toLowerCase()) &&
      words(answer).length <= 2;
    return isClear ? { t: 'gap', s: sentence.replace('____', `{${answer}}`), max: 2 } : null;
  },
  mc({ s: sentence, a: answer, wrong }) {
    const options = new Set([answer, ...wrong].map((option) => option.toLowerCase()));
    return options.size >= 4 ? { t: 'mc', s: sentence, a: answer, no: wrong.slice(0, 3) } : null;
  },
};

function readQuestion(raw, whole) {
  const quote = tidy(raw.quote).replace(/^["“]|["”]$/g, '');
  const proof = quote.toLowerCase().replace(/[ .]+$/, '');
  if (quote && !whole.includes(proof)) return null; // the proof is invented
  const question = READERS[raw.type]?.({
    s: tidy(raw.question),
    a: tidy(raw.answer),
    wrong: (raw.wrong || []).map(tidy),
    quote,
    whole,
  });
  return question && { ...question, why: `${quote ? `"${quote}" ` : ''}${tidy(raw.why)}` };
}

/** The text in the form of readings.jsonl. Questions without proof in the text are thrown away. */
export function readText(raw, { level, id }) {
  const text = (raw?.text || []).map(tidy).filter(Boolean);
  const whole = text.join(' ').toLowerCase();
  const length = words(whole).length;
  if (text.length < 2 || length < LENGTH.min || length > LENGTH.max) throw new Error('the length of the text');
  const questions = (raw.questions || []).map((question) => readQuestion(question, whole)).filter(Boolean);
  if (questions.length < MIN_QUESTIONS) throw new Error('too few clear questions');
  return {
    id,
    title: tidy(raw.title) || 'A text for you',
    band: level,
    minutes: 8,
    text,
    q: questions,
    used: (raw.used || []).map(tidy).filter(Boolean),
    mine: true,
  };
}

/** The second reader answers without seeing the solutions. */
export const solverInput = (text) =>
  `${text.text.join('\n')}\n\n${text.q.map((question, i) => `${i + 1}. ${question.t === 'tfn' ? `True, False or Not given? ${question.s}` : question.t === 'gap' ? `One or two words from the text: ${question.s.replace(/\{.*?\}/, '____')}` : `${question.s} OPTIONS: ${[question.a, ...question.no].sort().join('; ')}`}`).join('\n')}`;
export const SOLVER_RULES =
  'You are an IELTS examiner. Read the text and answer each question. Give only the answer. good is false if the question has a mistake or two possible answers.';
export const SOLVER_FORM = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: { n: { type: 'INTEGER' }, answer: { type: 'STRING' }, good: { type: 'BOOLEAN' } },
    required: ['n', 'answer', 'good'],
  },
};
export function onlySolved(text, back) {
  const key = (question) => (question.t === 'gap' ? question.s.match(/\{(.*?)\}/)[1] : question.a);
  const by = new Map((back || []).map((one) => [one.n, one]));
  const questions = text.q.filter((question, i) => {
    const verdict = by.get(i + 1);
    return verdict?.good && words(verdict.answer).join(' ') === words(key(question)).join(' ');
  });
  if (questions.length < 3) throw new Error('the second reader does not agree');
  return { ...text, q: questions };
}
