// The correction of a talk: what is saved and what he reads.
import { cardsOfPractice } from '../../core/feedback-card.js';
import { correctedText } from '../../core/sentence-check.js';
import { stemOfItem } from '../../core/word-state.js';
import { html } from '../../lib/html.js';
import { countWords, escapeHtml, lower } from '../../lib/text.js';
import { findWord } from '../../store/answers.js';
import { kilo } from '../../ui/kilo.js';
import { celebration, RETURN_LABELS } from '../../ui/page.js';
import { hearSentence, inlineSound, sentenceWithIpa } from '../../ui/pronunciation.js';
import {
  adviceView,
  bandsView,
  errorList,
  KEPT_IN_FEEDBACK,
  markedText,
  naturalList,
  usedWordsLine,
} from '../../ui/word-parts.js';

const PART_OF = { p1: 'part 1', p2: 'part 2', p3: 'part 3', live: 'conversation' };

/** His words that he really said, and without a mistake in them. Gemini proposes them and the code checks it. */
export function wordsUsedWell({ used, answers }) {
  const said = lower(answers.map((answer) => answer.text).join(' '));
  const mistakes = answers.flatMap((answer) => answer.errors.map((error) => lower(error.wrong)));
  const words = [...new Set(used.map(findWord).filter(Boolean))];
  return words.filter((word) => {
    const stem = stemOfItem(word);
    return said.includes(stem) && !mistakes.some((mistake) => mistake.includes(stem));
  });
}

function wordsPerMinute(answers) {
  const recorded = answers.filter((answer) => answer.question.seconds);
  const seconds = recorded.reduce((sum, answer) => sum + answer.question.seconds, 0);
  const words = recorded.reduce((sum, answer) => sum + countWords(answer.text), 0);
  return seconds > 15 ? Math.round((words / seconds) * 60) : 0;
}

/** What he read aloud is not his own English, so it has no card. */
const cardsOf = (correction) =>
  cardsOfPractice(
    'speaking',
    correction.answers
      .filter(({ question }) => !question.aloud)
      .map(({ question, text, errors, natural, better }) => ({ ask: question.ask, text, errors, natural, better })),
    correction,
  );

export const talkToSave = ({ kind, round, title, minutes, correction, usedWords }) => ({
  round,
  minutes,
  answers: usedWords.slice(0, 8).map((word) => ({ item: word.item, result: 'right', mode: 'use' })),
  written: correction.answers
    .filter((answer) => answer.errors.length)
    .map((answer) => correctedText(answer.text, 'app speaking', answer.errors)),
  feedback: cardsOf(correction),
  exam: { skill: 'speaking', band: correction.band, note: correction.next },
  skills: { speaking: { ...correction.bands, ...(PART_OF[kind] && { [PART_OF[kind]]: correction.band }) } },
  work: {
    skill: 'speaking',
    title,
    band: correction.band,
    bands: correction.bands,
    good: correction.good,
    next: correction.next,
    parts: correction.answers.map(({ question, text, errors, better }) => ({
      ask: question.ask,
      text,
      errors,
      better,
    })),
  },
});

const recording = ({ url }) => (url ? html`<audio controls src="${url}" style="width:100%"></audio>` : '');

const answerView = ({ question, text, errors, natural, better }) =>
  html`<section class="rev">
    <h3>${escapeHtml(question.ask)}</h3>
    ${recording(question)}
    <p class="mine1">${text ? markedText(text, errors) : 'No clear voice here.'}</p>
    ${errorList(errors)}${naturalList(natural)}${
      better && !question.aloud
        ? html`<h4>At band 8</h4>
            ${sentenceWithIpa(better)}${hearSentence(better)}`
        : ''
    }
  </section>`;

const soundView = ({ word, heard, tip }) =>
  html`<li>
    <b>${escapeHtml(word)}</b> ${inlineSound(word)}<br />${heard ? `It sounded like “${escapeHtml(heard)}”. ` : ''}
    ${escapeHtml(tip)}
  </li>`;

const soundsView = (sounds) =>
  sounds.length
    ? html`<h2>Sounds to work on</h2>
        <ul class="alts">
          ${sounds.map(soundView).join('')}
        </ul>
        <p class="soft small">Compare with the audio of the dictionary: Gemini can be wrong about sounds.</p>`
    : '';

export function reportView({ correction, usedWords, levelBefore, how }) {
  const { band, bands, answers, sounds } = correction;
  const speed = wordsPerMinute(answers);
  const mistakes = answers.reduce((sum, answer) => sum + answer.errors.length, 0);
  return html`<div class="end">
      ${kilo(band >= 6.5 ? 'cheer' : 'happy')}
      <h2>Around band ${band}</h2>
      <p class="soft">An estimate of Gemini, not an official mark. Use it to compare yourself with yourself.</p>
      <p id="sv" role="status">Saving to your progress…</p>
      ${celebration(levelBefore)}
    </div>
    <div id="db"></div>
    ${bandsView(bands)}
    ${speed ? html`<p class="soft small">${speed} words per minute. Natural speech is between 110 and 160.</p>` : ''}
    ${adviceView(correction)}${usedWordsLine(usedWords)}
    <h2>What you said (${mistakes} ${mistakes === 1 ? 'mistake' : 'mistakes'})</h2>
    ${answers.map(answerView).join('')}${soundsView(sounds)} ${KEPT_IN_FEEDBACK}
    ${how ? '' : '<button class="go" id="ag">Say it again, better</button>'}<button
      id="hm"
      ${how ? 'class="go"' : ''}
      style="width:100%;text-align:center;margin-top:10px"
    >
      ${RETURN_LABELS[how] || 'Back to speaking'}
    </button>`;
}

/** Without a Gemini key nobody corrects him, but he can hear himself. */
export const listenToYourselfView = (questions) =>
  html`<h2>Listen to yourself</h2>
    ${questions
      .map(
        (question) =>
          html`<div class="rev">
            <h3>${escapeHtml(question.ask)}</h3>
            ${recording(question)}
          </div>`,
      )
      .join('')}
    <p>
      Listen once for the verbs in the past, and once for the prepositions. With your Gemini key you get the full
      correction.
    </p>
    <button class="go" id="hm">Back</button>`;

export const notSentView = (reason, questions) =>
  html`<div class="end">
      ${kilo('oops')}
      <h2>Your recording is safe here</h2>
      <p>${reason}</p>
    </div>
    <button class="go" id="r1">Send it again</button>
    ${questions.map((question) => (question.url ? html`<div style="margin-top:12px">${recording(question)}</div>` : '')).join('')}
    <button id="hm" style="width:100%;text-align:center;margin-top:12px">Leave it</button>`;

export const notHeardView = () =>
  html`<div class="end">
      ${kilo('oops')}
      <h2>I could not hear you</h2>
      <p>
        The recording has no clear voice. Check that the right microphone is on and that you are not too far from it.
      </p>
    </div>
    <button class="go" id="r1">Record again</button>`;
