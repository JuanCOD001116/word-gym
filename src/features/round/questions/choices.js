// Questions with options: what a word means, which word it is, what he would say, which one fits and why one is wrong.
import { spokenForm } from '../../../core/word-state.js';
import { askChoice, heading, NO_IDEA } from './shared.js';
import { showResult } from '../result.js';
import { html } from '../../../lib/html.js';
import { shuffle } from '../../../lib/random.js';
import { capitalize, escapeHtml } from '../../../lib/text.js';
import { distractors, findWord } from '../../../store/answers.js';
import { soundLine } from '../../../ui/pronunciation.js';

const resultOf = (right) => (right ? 'right' : 'wrong');

function askWord(step, { intro, textOf }) {
  const words = shuffle([step.r, ...distractors(step.r, textOf)]);
  askChoice({
    step,
    intro,
    options: words.map(textOf),
    answer: textOf(step.r),
    onAnswer: (right, given, i) => showResult(step, resultOf(right), right ? {} : { picked: words[i], given }),
  });
}

export const askMeaning = (step) =>
  askWord(step, {
    textOf: (word) => word.meaning,
    intro: html`${heading(step, 'What does it mean?')}
      <p class="word">${escapeHtml(step.r.item)}</p>
      ${soundLine(step.r.item, spokenForm(step.r))}`,
  });

export const askWhichWord = (step) =>
  askWord(step, {
    textOf: (word) => word.item,
    intro: html`${heading(step, 'Which one is it?')}
      <p class="ask">${escapeHtml(step.r.meaning)}</p>`,
  });

export function askWhatToSay(step) {
  const { r: word, ex: exercise } = step;
  askChoice({
    step,
    intro: html`${heading(step, 'What would you say?')}
      <p class="ask">${escapeHtml(exercise.s)}</p>`,
    options: shuffle([word.item, ...exercise.no]),
    answer: word.item,
    onAnswer(right, given) {
      if (right) return showResult(step, 'right', {});
      showResult(step, 'wrong', {
        given,
        picked: findWord(given),
        want: word.item,
        whole: exercise.s,
        noAsk: given === NO_IDEA,
        task: `What would you say in this situation? ${exercise.s}`,
      });
    },
  });
}

export function askWhichFits(step) {
  const exercise = step.ex;
  const isQuestion = exercise.s.endsWith('? {}');
  const sentence = exercise.s.slice(0, -3);
  const complete = (option) => (isQuestion ? `${sentence} ${option}` : exercise.s.replace('{}', () => option));
  askChoice({
    step,
    intro: html`${heading(step, isQuestion ? 'Think and choose' : 'Which one fits?')}
      <p class="ask">
        ${isQuestion ? escapeHtml(sentence) : escapeHtml(exercise.s).replace('{}', '<b>________</b>')}
      </p>`,
    options: shuffle([exercise.a, ...exercise.no.map(([option]) => option)]),
    answer: exercise.a,
    onAnswer: (right, given) =>
      showResult(step, resultOf(right), {
        given,
        want: exercise.a,
        reasons: exercise.no,
        noAsk: given === NO_IDEA,
        hisFull: complete(given),
        task: 'Choose the option that completes the sentence.',
        wantFull: complete(exercise.a),
      }),
  });
}

export function askWhyWrong(step) {
  const exercise = step.ex;
  step.w ??= (Math.random() * exercise.no.length) | 0;
  const [mistake, reason] = exercise.no[step.w];
  const answer = capitalize(reason);
  askChoice({
    step,
    intro: html`${heading(step, 'Why is this wrong?')}
      <p class="ask">
        ${escapeHtml(exercise.s).replace('{}', () => html`<s class="bad">${escapeHtml(mistake)}</s>`)}
      </p>`,
    options: shuffle(exercise.no.map(([, why]) => capitalize(why))),
    answer,
    onAnswer: (right, given) =>
      showResult(step, resultOf(right), {
        given,
        want: answer,
        reasons: exercise.no,
        noAsk: given === NO_IDEA,
        hisFull: given,
        task: `Why is "${mistake}" wrong in this sentence? ${exercise.s.replace('{}', () => mistake)}`,
        wantFull: answer,
      }),
  });
}
