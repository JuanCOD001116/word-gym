// The strict examiner: Gemini corrects what he said or wrote with the four bands of the exam.
// Only the mistakes that are really in his words are kept, and the mark is calculated here.
import { roundToHalf, toBand } from '../core/ielts-bands.js';
import { validNatural } from '../core/feedback-card.js';
import { SPEAKING_SCHEMA, WRITING_SCHEMA } from '../core/schemas.js';
import { validErrors } from '../core/sentence-check.js';
import { SAMPLE_TALK, SAMPLE_TEXT } from '../demo/samples.js';
import { bareText, tidy } from '../lib/text.js';
import { askGemini } from './coach-team.js';
import { audioPart } from './listener.js';
import { habitsForTheExaminer } from '../store/feedback.js';
import { state } from '../store/state.js';

const HEARD_IN = 8000; // milliseconds that the examiner waits for the transcript

const hasWords = (text, words) => ` ${bareText(text)} `.includes(` ${bareText(words)} `);

const SPEAKING_BANDS = ['fluency', 'vocabulary', 'grammar', 'pronunciation'];
const WRITING_BANDS = ['task', 'coherence', 'vocabulary', 'grammar'];

/** In the demo an invented answer arrives after a moment, as the real one would. */
export const sampleAnswer = (value) => new Promise((resolve) => setTimeout(() => resolve(value), 900));

export const badAnswer = () => Object.assign(new Error('The answer of Gemini is not complete'), { status: 'bad' });

function marksOf(opinion, names) {
  const bands = Object.fromEntries(names.map((name) => [name, toBand(opinion[name])]));
  const sum = Object.values(bands).reduce((a, b) => a + b, 0);
  return { bands, band: roundToHalf(sum / names.length), good: tidy(opinion.good), next: tidy(opinion.next) };
}

const LONGEST_CLEAN = 240; // seconds: a longer talk would be too big to send without compressing it

/** What he said can still be on its way, if he was quick. */
function waitForTranscript({ listening }) {
  const soon = new Promise((resolve) => setTimeout(resolve, HEARD_IN));
  return listening && Promise.race([listening, soon]);
}

/** The transcript that is already decided, and what was not clear in it. */
function heardText({ listened }) {
  if (!listened?.text) return '';
  const { text, unclear, isChecked } = listened;
  const sure = isChecked ? 'He has read it and it is exactly what he said.' : '';
  const doubts = unclear.length ? `These words were not clear, so they prove nothing: ${unclear.join('; ')}.` : '';
  return `\nTRANSCRIPT, already written. Copy it and do not write another one. ${sure}${doubts}\n${JSON.stringify(text)}`;
}

function questionText({ ask, say, text, aloud, ...question }, i) {
  const label = aloud
    ? 'HE HAD TO READ THIS ALOUD, so judge only his sounds and list no grammar mistakes. SENTENCE'
    : 'QUESTION';
  const answer = text ? `HE WROTE HIS ANSWER: ${JSON.stringify(text)}` : 'HIS ANSWER:';
  return `${label} ${i + 1}: ${ask}${say ? ` ${say.join('; ')}` : ''}${heardText(question)}\n${answer}`;
}

async function talkRequest(questions, targets) {
  const parts = [];
  const isLong = questions.reduce((sum, question) => sum + (question.seconds || 0), 0) > LONGEST_CLEAN;
  for (const [i, question] of questions.entries()) {
    parts.push({ text: questionText(question, i) });
    if (question.blob) parts.push(await audioPart(isLong ? { blob: question.blob } : question));
  }
  parts.push({
    text: `TARGETS: ${targets.join('; ')}\n${habitsForTheExaminer()}Give one object in "answers" for each of the ${questions.length} questions, in order.`,
  });
  return parts;
}

/** A mistake in a word that nobody heard well is not a mistake. */
const isCertain = (listened, wrong) => !listened?.unclear.some((word) => hasWords(wrong, word));

/** questions: [{ask, blob or text, listened}]. Returns the marks and, for each question, what he said with its mistakes. */
export async function correctTalk(questions, { targets = [], ms = 100000 } = {}) {
  await Promise.all(questions.map(waitForTranscript));
  const opinion = state.isDemo
    ? await sampleAnswer(SAMPLE_TALK(questions.length))
    : await askGemini('examiner', state.teacherRules.speaking, await talkRequest(questions, targets), SPEAKING_SCHEMA, {
        temperature: 0.2,
        ms,
      });
  if (!Array.isArray(opinion.answers)) throw badAnswer();
  const answers = questions.map((question, i) => {
    const answer = opinion.answers.find((one) => one.n === i + 1) || opinion.answers[i] || {};
    const { listened } = question;
    const text = listened?.text || tidy(answer.transcript || '');
    const errors = validErrors(answer.errors, text, true).filter(({ wrong }) => isCertain(listened, wrong));
    const natural = validNatural(answer.natural, text, errors).filter(({ said }) => isCertain(listened, said));
    return { question, text, better: tidy(answer.better || ''), errors, natural };
  });
  return {
    ...marksOf(opinion, SPEAKING_BANDS),
    answers,
    sounds: (opinion.sounds || []).slice(0, 4),
    used: opinion.used || [],
  };
}

/** request: the task and his text, ready to send. text: only his text. */
export async function correctWriting(request, text, { ms = 100000, schema = WRITING_SCHEMA } = {}) {
  const opinion = state.isDemo
    ? await sampleAnswer(SAMPLE_TEXT())
    : await askGemini('examiner', state.teacherRules.writing, `${habitsForTheExaminer()}${request}`, schema, {
        temperature: 0.2,
        ms,
      });
  if (!Array.isArray(opinion.errors)) throw badAnswer();
  const errors = validErrors(opinion.errors, tidy(text));
  return {
    ...marksOf(opinion, WRITING_BANDS),
    errors,
    natural: validNatural(opinion.natural, tidy(text), errors),
    reasons: (opinion.reasons || []).map(tidy),
    better: tidy(opinion.better || ''),
    betters: (opinion.betters || []).map(({ n, better }) => ({ n, better: tidy(better || '') })),
    upgrades: (opinion.upgrades || []).slice(0, 4),
  };
}
