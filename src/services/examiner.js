// The strict examiner: Gemini corrects what he said or wrote with the four bands of the exam.
// Only the mistakes that are really in his words are kept, and the mark is calculated here.
import { roundToHalf, toBand } from '../core/ielts-bands.js';
import { validNatural } from '../core/feedback-card.js';
import { SPEAKING_SCHEMA, WRITING_SCHEMA } from '../core/schemas.js';
import { validErrors } from '../core/sentence-check.js';
import { SAMPLE_TALK, SAMPLE_TEXT } from '../demo/samples.js';
import { blobToBase64, tidy } from '../lib/text.js';
import { askGemini } from './coach-team.js';
import { habitsForTheExaminer } from '../store/feedback.js';
import { state } from '../store/state.js';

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

export async function audioPart(blob) {
  return { inlineData: { mimeType: blob.type, data: await blobToBase64(blob) } };
}

function questionText({ ask, say, text, aloud }, i) {
  const label = aloud
    ? 'HE HAD TO READ THIS ALOUD, so judge only his sounds and list no grammar mistakes. SENTENCE'
    : 'QUESTION';
  const answer = text ? `HE WROTE HIS ANSWER: ${JSON.stringify(text)}` : 'HIS ANSWER:';
  return `${label} ${i + 1}: ${ask}${say ? ` ${say.join('; ')}` : ''}\n${answer}`;
}

async function talkRequest(questions, targets) {
  const parts = [];
  for (const [i, question] of questions.entries()) {
    parts.push({ text: questionText(question, i) });
    if (question.blob) parts.push(await audioPart(question.blob));
  }
  parts.push({
    text: `TARGETS: ${targets.join('; ')}\n${habitsForTheExaminer()}Give one object in "answers" for each of the ${questions.length} questions, in order.`,
  });
  return parts;
}

/** questions: [{ask, blob or text}]. Returns the marks and, for each question, what he said with its mistakes. */
export async function correctTalk(questions, { targets = [], ms = 100000 } = {}) {
  const opinion = state.isDemo
    ? await sampleAnswer(SAMPLE_TALK(questions.length))
    : await askGemini('examiner', state.teacherRules.speaking, await talkRequest(questions, targets), SPEAKING_SCHEMA, {
        temperature: 0.2,
        ms,
      });
  if (!Array.isArray(opinion.answers)) throw badAnswer();
  const answers = questions.map((question, i) => {
    const answer = opinion.answers.find((one) => one.n === i + 1) || opinion.answers[i] || {};
    const text = tidy(answer.transcript || '');
    const errors = validErrors(answer.errors, text, true);
    const natural = validNatural(answer.natural, text, errors);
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
export async function correctWriting(request, text, { ms = 100000 } = {}) {
  const opinion = state.isDemo
    ? await sampleAnswer(SAMPLE_TEXT())
    : await askGemini('examiner', state.teacherRules.writing, `${habitsForTheExaminer()}${request}`, WRITING_SCHEMA, {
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
    upgrades: (opinion.upgrades || []).slice(0, 4),
  };
}
