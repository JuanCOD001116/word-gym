// A question about one of his weak words or structures, or about a new one, with its explanation first.
import { pickByScore } from '../../../core/areas.js';
import { ANSWER_MODE, fullSentence, GAP } from '../../../core/exercises.js';
import { isStructure, spokenForm } from '../../../core/word-state.js';
import { choiceBox, heWrote, writtenBox } from './answer-boxes.js';
import { html } from '../../../lib/html.js';
import { shuffle } from '../../../lib/random.js';
import { escapeHtml, lettersOnly } from '../../../lib/text.js';
import { distractors, isOnHold } from '../../../store/answers.js';
import { exercisesOf, lastSeen } from '../../../store/bank.js';
import { byUrgency, difficultyOf, newWords } from '../../../store/selection.js';
import { state } from '../../../store/state.js';
import { weakTopics } from '../../../store/weak-points.js';
import { hearSentence, sentenceWithIpa, soundLine } from '../../../ui/pronunciation.js';
import { usageBox } from '../../../ui/word-parts.js';

function chooseWord(area, used, isNew) {
  const isPossible = (word) =>
    isStructure(word) === (area === 'grammar') && word.type !== 'concept' && !isOnHold(word) && !used.has(word);
  if (isNew) return newWords(1, isPossible)[0];
  const { weak, fresh } = weakTopics(area);
  const topics = new Set([...weak, fresh]);
  const known = byUrgency(state.words.filter((word) => isPossible(word) && word.history.length));
  return known.find((word) => topics.has(word.topic || 'other')) || known[0];
}

/** One gap or one choice, near his level and not seen lately. */
function chooseExercise(word, level) {
  const isPossible = (exercise) => {
    if (exercise.k === 'c') return exercise.s.includes('{}') && !exercise.s.endsWith('? {}');
    return exercise.k === 's' && GAP.test(exercise.s) && !exercise.own;
  };
  return pickByScore(
    exercisesOf(word).filter(isPossible),
    (exercise) => -Math.abs(exercise.l - level) - (lastSeen(exercise.id) ? 2 : 0),
  );
}

const meaningQuestion = (word) => ({
  kind: 'meaning',
  draw: choiceBox({
    intro: html`<p class="word">${escapeHtml(word.item)}</p>
      ${soundLine(word.item, spokenForm(word))}
      <p class="ask">What does it mean?</p>`,
    options: shuffle([word, ...distractors(word, (one) => one.meaning)]).map((one) => one.meaning),
    answer: word.meaning,
    explain: () => (word.example ? sentenceWithIpa(word.example) : ''),
  }),
});

export const choiceQuestion = (exercise, explanation) => ({
  kind: 'pick',
  x: exercise.id,
  draw: choiceBox({
    intro: html`<p class="ask">${escapeHtml(exercise.s).replace('{}', '<b>________</b>')}</p>`,
    options: shuffle([exercise.a, ...exercise.no.map(([option]) => option)]),
    answer: exercise.a,
    explain(isRight, option) {
      if (isRight) return explanation;
      const reason = exercise.no.find(([wrong]) => wrong === option)?.[1] || '';
      return html`<p><s>${escapeHtml(option)}</s>: ${escapeHtml(reason)}</p>
        ${explanation}`;
    },
  }),
});

const clueView = (clue) =>
  clue
    ? html`<p class="clue">
        ${clue
          .split(', ')
          .map((part) => html`<span>${escapeHtml(part)}</span>`)
          .join('')}
      </p>`
    : '';

function gapQuestion(word, exercise, explanation) {
  const match = exercise.s.match(GAP);
  const [gap, answer, clue] = match;
  const before = exercise.s.slice(0, match.index);
  const after = exercise.s.slice(match.index + gap.length);
  const answers = answer.split('/');
  const help = isStructure(word)
    ? html`Structure: <b>${escapeHtml(word.item)}</b>`
    : html`${escapeHtml(word.meaning)}. It starts with <b>${escapeHtml(answer[0])}</b>`;
  return {
    kind: 'gap',
    x: exercise.id,
    draw: writtenBox({
      intro: html`<p class="ask">${escapeHtml(before)}<b>________</b>${escapeHtml(after)}</p>
        <p class="soft">${help}</p>
        ${clueView(clue)}`,
      check(text) {
        const isRight = answers.some((good) => lettersOnly(good) === lettersOnly(text));
        return [isRight, (isRight ? '' : heWrote(text)) + explanation];
      },
    }),
  };
}

const newWordCard = (word) =>
  html`<p class="word">${escapeHtml(word.item)}</p>
    ${soundLine(word.item, spokenForm(word))}
    <p class="ask">${escapeHtml(word.meaning)}</p>
    ${usageBox(word)}${
      word.example
        ? html`<div class="fb"><b>Example</b>${sentenceWithIpa(word.example)}${hearSentence(word.example)}</div>`
        : ''
    }`;

/** area: "words" or "grammar". */
export function makeWord(area, used, isNew = false) {
  const word = chooseWord(area, used, isNew);
  if (!word) return null;
  used.add(word);
  const exercise = chooseExercise(word, isNew ? 1 : difficultyOf(word));
  const explanation = html`${exercise ? sentenceWithIpa(fullSentence(exercise)) : ''}
    <p><b>${escapeHtml(word.item)}</b>: ${escapeHtml(word.meaning)}</p>
    ${usageBox(word)}`;
  const question = !exercise
    ? meaningQuestion(word)
    : exercise.k === 'c'
      ? choiceQuestion(exercise, explanation)
      : gapQuestion(word, exercise, explanation);
  const isFirstTime = isNew && !word.history?.length;
  return {
    ...question,
    r: word,
    ex: exercise,
    mode: isFirstTime ? 'taught' : ANSWER_MODE[question.kind],
    sub: [],
    tag: isFirstTime ? `New ${word.type}` : area === 'grammar' ? 'Grammar' : 'Words',
    card: isFirstTime ? newWordCard(word) : '',
  };
}
