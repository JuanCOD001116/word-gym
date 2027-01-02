// The correction of a text: what is saved and what he reads.
import { cardsOfPractice } from '../../core/feedback-card.js';
import { correctedText } from '../../core/sentence-check.js';
import { stemOfItem } from '../../core/word-state.js';
import { html } from '../../lib/html.js';
import { escapeHtml, lower, tidy } from '../../lib/text.js';
import { kilo } from '../../ui/kilo.js';
import { celebration, RETURN_LABELS } from '../../ui/page.js';
import { sentenceWithIpa } from '../../ui/pronunciation.js';
import {
  adviceView,
  bandsView,
  errorList,
  KEPT_IN_FEEDBACK,
  markedText,
  naturalList,
  usedWordsLine,
} from '../../ui/word-parts.js';

/** The words that he had to use, if they are in the text and without a mistake. */
export function wordsUsedWell(words, text, errors) {
  const written = lower(text);
  const mistakes = errors.map((error) => lower(error.wrong));
  return words.filter((word) => {
    const stem = stemOfItem(word);
    return written.includes(stem) && !mistakes.some((mistake) => mistake.includes(stem));
  });
}

const pick = ({ errors, natural, better }) => ({ errors, natural, better });

export const textToSave = ({ task, round, minutes, text, correction, usedWords }) => ({
  round,
  minutes,
  answers: usedWords.map((word) => ({ item: word.item, result: 'right', mode: 'use' })),
  written: [correctedText(text, 'app writing', correction.errors)],
  feedback: cardsOfPractice('writing', [{ ask: task.question, text, ...pick(correction) }], correction),
  exam: { skill: 'writing', band: correction.band, note: correction.next },
  skills: { writing: { ...correction.bands, [task.part]: correction.band } },
  work: {
    skill: 'writing',
    title: task.title,
    band: correction.band,
    bands: correction.bands,
    good: correction.good,
    next: correction.next,
    parts: [{ ask: task.question, text, errors: correction.errors, better: correction.better }],
  },
});

const upgradesView = (upgrades) =>
  upgrades.length
    ? html`<h2>More precise words</h2>
        <ul class="alts">
          ${upgrades
            .map(
              ({ simple, precise }, i) =>
                html`<li>
                  ${escapeHtml(tidy(simple))}<br /><b>${escapeHtml(tidy(precise))}</b>
                  <button class="mini1" data-up="${i}">Save it to learn</button>
                </li>`,
            )
            .join('')}
        </ul>`
    : '';

export function reportView({ correction, text, words, minutes, usedWords, levelBefore, how }) {
  const { band, bands, reasons, errors, natural, upgrades, better } = correction;
  return html`<div class="end">
      ${kilo(band >= 6.5 ? 'cheer' : 'happy')}
      <h2>Around band ${band}</h2>
      <p>
        ${words} words in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.
        <span class="soft">An estimate of Gemini, not an official mark.</span>
      </p>
      <p id="sv" role="status">Saving to your progress…</p>
      ${celebration(levelBefore)}
    </div>
    <div id="db"></div>
    ${bandsView(bands, reasons)}${adviceView(correction)}${usedWordsLine(usedWords)}
    <h2>Your text (${errors.length} ${errors.length === 1 ? 'mistake' : 'mistakes'})</h2>
    <p class="mine1">${markedText(text, errors)}</p>
    ${errorList(errors)}${naturalList(natural)}${upgradesView(upgrades)}${
      better
        ? html`<h2>Your weakest paragraph, at band 8</h2>
            <div class="fb">${sentenceWithIpa(better)}</div>`
        : ''
    }
    ${KEPT_IN_FEEDBACK} ${how ? '' : '<button class="go" id="ag">Write it again, better</button>'}<button
      id="hm"
      ${how ? 'class="go"' : ''}
      style="width:100%;text-align:center;margin-top:10px"
    >
      ${RETURN_LABELS[how] || 'Back to writing'}
    </button>`;
}
