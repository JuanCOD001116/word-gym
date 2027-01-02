// One paragraph of a text and one question about it.
import { pickByScore } from '../../../core/areas.js';
import { QUESTION_NAMES, questionGroup, rightAnswers, truthOptions } from '../../../core/ielts-questions.js';
import { answerLine, choiceBox, writtenBox } from './answer-boxes.js';
import { html } from '../../../lib/html.js';
import { localStore } from '../../../lib/local-store.js';
import { shuffle } from '../../../lib/random.js';
import { escapeHtml, lettersOnly, lower } from '../../../lib/text.js';
import { isReadingDone } from '../../../store/exam-progress.js';
import { state } from '../../../store/state.js';
import { needOf, readingLevel } from '../../../store/weak-points.js';

const TYPES = ['tfn', 'mc', 'gap'];
const REMEMBERED = 200;

/** The paragraph with the proof of the answer. -1 if it is not clear which one it is. */
function paragraphOf(text, question) {
  const proof = lower(question.why?.match(/"([^"]{12,})"/)?.[1] || '')
    .replace(/[ .?!,]+$/, '')
    .split('...')[0];
  if (proof) return text.text.findIndex((paragraph) => lower(paragraph).includes(proof));
  return question.a === 'Not given' ? text.q.indexOf(question) % text.text.length : -1;
}

const possibleQuestions = (used) =>
  state.readings
    .filter((text) => !text.mine && !text.long && !used.has(text.id))
    .flatMap((text) =>
      text.q
        .filter((question) => TYPES.includes(question.t))
        .map((question) => ({ text, question, paragraph: paragraphOf(text, question) })),
    )
    .filter(({ paragraph }) => paragraph >= 0);

function tagOf(question) {
  if (question.t !== 'tfn') return 'Reading';
  return question.yn ? 'Does the writer think so?' : 'True, false or not given?';
}

export function makeReading(used) {
  const candidates = possibleQuestions(used);
  if (!candidates.length) return null;
  const asked = localStore.get('ten-read', []);
  const idOf = ({ text, question }) => `${text.id}:${text.q.indexOf(question)}`;
  const level = readingLevel();
  const chosen = pickByScore(
    candidates,
    (one) =>
      needOf('reading', QUESTION_NAMES[questionGroup(one.question)]) -
      Math.abs(one.text.band - level) * 0.15 -
      (asked.includes(idOf(one)) ? 2 : 0) +
      (isReadingDone(one.text) ? 0.2 : 0),
  );
  const { text, question, paragraph } = chosen;
  used.add(text.id);
  localStore.set('ten-read', [...asked, idOf(chosen)].slice(-REMEMBERED));

  const intro = html`<article class="text mini2"><p>${escapeHtml(text.text[paragraph])}</p></article>
    <p class="ask">${escapeHtml(question.s).replace(/\{.*?\}/, '________')}</p>`;
  const reason = html`<p>${escapeHtml(question.why || '')}</p>`;
  const check = (given) => {
    const answers = rightAnswers(question);
    return [answers.some((answer) => lettersOnly(answer) === lettersOnly(given)), answerLine(answers[0]) + reason];
  };
  return {
    about: {
      item: text.title,
      kind: question.t === 'tfn' ? 'reading-tfn' : 'reading',
      ask: question.s.replace(/\{.*?\}/, '____'),
      want: rightAnswers(question)[0],
      full: question.why || '',
    },
    sub: [QUESTION_NAMES[questionGroup(question)]],
    tag: tagOf(question),
    draw:
      question.t === 'gap'
        ? writtenBox({ intro: `${intro}<p class="soft small">One or two words from the text.</p>`, check })
        : choiceBox({
            intro,
            options: question.t === 'tfn' ? truthOptions(question) : shuffle([question.a, ...question.no]),
            answer: question.a,
            explain: () => reason,
          }),
  };
}
