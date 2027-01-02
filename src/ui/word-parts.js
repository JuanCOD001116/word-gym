// The pieces that many screens use: badges, lists of mistakes, bands and explanations.
import { fullSentence } from '../core/exercises.js';
import { isGrammar, spokenForm } from '../core/word-state.js';
import { html } from '../lib/html.js';
import { capitalize, escapeHtml } from '../lib/text.js';
import { canSpeak } from '../services/speech.js';
import { bankEntry } from '../store/bank.js';
import { icon } from './icons.js';
import { inlineSound, sentenceWithIpa, soundLine } from './pronunciation.js';

export const cefrBadge = (level) => (level ? html` <span class="lv">${level}</span>` : '');

export const levelBadge = (level) =>
  html`<span class="lvls" role="img" aria-label="Level ${level} of 4"
    >${[1, 2, 3, 4].map((i) => html`<i class="${i <= level ? 'on' : ''}"></i>`).join('')}</span
  >`;

export const usageBox = (word) => {
  const entry = bankEntry(word);
  return entry.use || entry.form
    ? html`<div class="lesson">
        ${entry.form ? html`<p class="form">${escapeHtml(entry.form)}</p>` : ''}${entry.use ? html`<p>${escapeHtml(entry.use)}</p>` : ''}${entry.trap ? html`<p class="trap"><b>Careful:</b> ${escapeHtml(entry.trap)}</p>` : ''}
      </div>`
    : '';
};

export const wordExtras = (word) =>
  `${word.parts ? html`<p><b>Built from:</b> ${escapeHtml(word.parts)}</p>` : ''}${word.collocations ? html`<p><b>Goes with:</b> ${escapeHtml(word.collocations)}</p>` : ''}${word.watch_out ? html`<p><b>Watch out:</b> ${escapeHtml(word.watch_out)}</p>` : ''}`;

export const otherWays = (word, skip) => {
  const list = (word.also || []).filter((answer) => answer.answer !== skip);
  return list.length
    ? html`<details>
        <summary>Other ways to say it (${list.length})</summary>
        <ul class="alts">
          ${list.map((answer) => html`<li><b>${escapeHtml(answer.answer)}</b>${cefrBadge(answer.cefr)}${inlineSound(answer.answer)}${escapeHtml(answer.note)}</li>`).join('')}
        </ul>
      </details>`
    : '';
};

export const mistakeList = (er) =>
  er.length
    ? html`<ul class="fix">
        ${er.map((error) => html`<li><s>${escapeHtml(error.wrong)}</s> <b>${escapeHtml(error.right)}</b>: ${escapeHtml(error.kind === 'verb tense' ? 'verb' : error.rule.replace(/^spelling: .*/, 'spelling').replace(/^verb or word form.*/, 'right word, but the sentence needs this form'))}</li>`).join('')}
      </ul>`
    : '';

export const wordSummary = (word) =>
  html`<div class="goal">
    <p><b>${escapeHtml(word.item)}</b>${cefrBadge(word.cefr)}</p>
    ${isGrammar(word) ? '' : soundLine(word.item, spokenForm(word))}
    <p>${escapeHtml(word.meaning)}</p>
    ${usageBox(word)}
  </div>`;

// The ones that can take its place, and the ones that only look similar.
export const sortSimilar = (lesson) => {
  for (const piece of lesson.pieces) {
    piece.r.also = piece.sim.filter((similar) => similar.same).map(({ same: _same, ...rest }) => rest);
    piece.near = piece.sim.filter((similar) => !similar.same).map(({ same: _same, gap: _gap, ...rest }) => rest);
  }
  return lesson;
};

export const pieceView = (piece, head) => {
  const { r: word } = piece;
  const list = [...(word.also || []), ...piece.near];
  return html`${
      head
        ? html`<h3>${escapeHtml(word.item)}${cefrBadge(word.cefr)}</h3>
            ${isGrammar(word) ? '' : soundLine(word.item, spokenForm(word))}`
        : ''
    }
    <p class="${head ? '' : 'ask'}">${escapeHtml(word.meaning)}</p>
    ${piece.form || piece.use ? html`<div class="lesson">${piece.form ? html`<p class="form">${escapeHtml(piece.form)}</p>` : ''}${piece.use ? html`<p>${escapeHtml(piece.use)}</p>` : ''}</div>` : ''}
    <h4>Examples</h4>
    ${piece.ex.map((exercise) => html`<div class="exa">${sentenceWithIpa(fullSentence(exercise))}${canSpeak ? html`<button class="say1" data-say="${escapeHtml(fullSentence(exercise))}" aria-label="Hear the sentence">${icon('sound')}</button>` : ''}</div>`).join('')}
    ${
      list.length
        ? html`<h4>Similar words</h4>
            <ul class="alts">
              ${list.map((answer) => html`<li><b>${escapeHtml(answer.answer)}</b>${cefrBadge(answer.cefr)}${inlineSound(answer.answer)}${escapeHtml(answer.note)}</li>`).join('')}
            </ul>`
        : ''
    }${typicalMistakes(piece.slips)}${wordExtras(word)}`;
};

export const typicalMistakes = (list) =>
  list?.length
    ? html`<h4>Typical mistakes</h4>
        <ul class="alts why">
          ${list.map(([wrong, right, why]) => html`<li><s>${escapeHtml(wrong)}</s>${sentenceWithIpa(right)}${escapeHtml(why)}</li>`).join('')}
        </ul>`
    : '';

/** His words, with each mistake painted. */
export function markedText(text, errors) {
  let out = '';
  let at = 0;
  for (const error of errors) {
    const i = text.indexOf(error.wrong, at);
    if (i < 0) continue;
    out += escapeHtml(text.slice(at, i)) + html`<mark>${escapeHtml(error.wrong)}</mark>`;
    at = i + error.wrong.length;
  }
  return (out + escapeHtml(text.slice(at))).replace(/\n+/g, '<br>');
}

export const errorList = (list) =>
  list.length
    ? html`<ul class="alts why">
        ${list.map((error) => html`<li><s>${escapeHtml(error.wrong)}</s> <b>${escapeHtml(error.right)}</b><br />${escapeHtml(error.why || error.rule)}</li>`).join('')}
      </ul>`
    : '<p>No mistakes here.</p>';

/** What is right, but sounds strange: what he said, and what a native speaker would say there. */
export const naturalList = (list = []) =>
  list.length
    ? html`<h4>Right, but it can sound better</h4>
        <ul class="alts why better1">
          ${list.map(({ said, better, why }) => html`<li><span>${escapeHtml(said)}</span> <b>${escapeHtml(better)}</b><br />${escapeHtml(why)}</li>`).join('')}
        </ul>`
    : '';

export const KEPT_IN_FEEDBACK = '<p class="soft small">All of this is kept in Progress, My feedback.</p>';

export const bandsView = (bands, why1 = []) =>
  html`<div class="bands">
    ${Object.entries(bands)
      .map(
        ([name, band], i) =>
          html`<div>
            <span><b>${capitalize(name)}</b><em>${band}</em></span>
            <div class="meter"><i style="width:${(band / 9) * 100}%"></i><u style="left:${(7 / 9) * 100}%"></u></div>
            ${why1[i] ? html`<small>${escapeHtml(why1[i])}</small>` : ''}
          </div>`,
      )
      .join('')}<small class="soft">The line is band 7.</small>
  </div>`;

/** What he did well and what to do next, after a text or a talk. */
export const adviceView = ({ good, next }) =>
  html`<div class="fb ok">
      <b>What you did well</b>
      <p>${escapeHtml(good)}</p>
    </div>
    <div class="fb mid">
      <b>Your next step</b>
      <p>${escapeHtml(next)}</p>
    </div>`;

export const usedWordsLine = (words) =>
  words.length
    ? html`<p>
        <b>Your words that you used:</b> ${words.map((word) => escapeHtml(word.item)).join(', ')}. They go up.
      </p>`
    : '';
