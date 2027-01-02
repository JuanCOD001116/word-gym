// What he said and wrote in the ten questions, corrected together at the end:
// at most one question to Gemini for each skill. If it fails, the rest is saved the same.
import { cardsOfPractice } from '../../core/feedback-card.js';
import { SHORT_WRITINGS_SCHEMA } from '../../core/schemas.js';
import { correctedText } from '../../core/sentence-check.js';
import { html } from '../../lib/html.js';
import { escapeHtml, tidy } from '../../lib/text.js';
import { noteError } from '../../services/error-log.js';
import { correctTalk, correctWriting } from '../../services/examiner.js';
import { sentenceWithIpa } from '../../ui/pronunciation.js';
import { mistakeList, naturalList } from '../../ui/word-parts.js';

const WAIT = { ms: 60000 };

const answerView = ({ ask, text, errors, natural, better }) =>
  html`<div class="rev">
    <h3>${escapeHtml(ask)}</h3>
    <p>${escapeHtml(text)}</p>
    ${mistakeList(errors)}${naturalList(natural)}${
      better
        ? html`<p><b>Better:</b></p>
            ${sentenceWithIpa(better)}`
        : ''
    }
  </div>`;

const correctionView = (answers, next) =>
  answers.map(answerView).join('') +
  (next
    ? html`<div class="fb mid">
        <b>Your next step</b>
        <p>${escapeHtml(next)}</p>
      </div>`
    : '');

const markOf = ({ bands, band, good, next, sounds }, questions, answers, skill) => ({
  bands,
  band,
  next,
  subs: [...new Set(questions.flatMap((question) => question.sub))],
  html: correctionView(answers, next),
  feedback: cardsOfPractice(skill, answers, { good, next, band, sounds }),
  written: answers
    .filter((answer) => answer.errors.length)
    .map((answer) => correctedText(answer.text.slice(0, 900), `app ${skill}`, answer.errors)),
});

async function markSpeaking(questions) {
  const correction = await correctTalk(questions, WAIT);
  const answers = correction.answers.map(({ question, ...answer }) => ({ ...answer, ask: question.ask }));
  if (!answers.some((answer) => answer.text)) return null; // no clear voice
  return markOf(correction, questions, answers, 'speaking');
}

function writingRequest({ ask, data, text }, i) {
  const figures = data ? `\nDATA: ${JSON.stringify({ unit: data.unit, x: data.x, ...data.y })}` : '';
  return `TASK ${i + 1}: ${ask}${figures}\nHIS TEXT ${i + 1}: ${text}`;
}

async function markWriting(questions) {
  const whole = questions.map((question) => question.text).join('\n\n');
  const request = `THESE ARE VERY SHORT ANSWERS, of one to three sentences each. Judge each band by the quality of the sentences and not by their length. "better" is "", and "betters" has one object for each text: its number, and that same text, and no other, as a band 8 student would write it with his own ideas.\n${questions.map(writingRequest).join('\n\n')}`;
  const correction = await correctWriting(request, whole, { ...WAIT, schema: SHORT_WRITINGS_SCHEMA });
  const answers = questions.map(({ ask, data, text }, i) => ({
    ask: data ? 'The overview of a chart' : ask,
    text,
    better: correction.betters.find((one) => one.n === i + 1)?.better || '',
    errors: correction.errors.filter((error) => tidy(text).includes(error.wrong)),
    natural: correction.natural.filter((one) => tidy(text).includes(one.said)),
  }));
  return markOf(correction, questions, answers, 'writing');
}

/** Returns { speaking, writing }, with only the ones that could be corrected. */
export async function correctLateAnswers(questions) {
  const talk = questions.filter((question) => question.tag === 'Speaking');
  const text = questions.filter((question) => question.tag !== 'Speaking');
  const report = noteError;
  const [speaking, writing] = await Promise.all([
    talk.length ? markSpeaking(talk).catch(report) : null,
    text.length ? markWriting(text).catch(report) : null,
  ]);
  return { ...(speaking && { speaking }), ...(writing && { writing }) };
}
