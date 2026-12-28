// A lesson on the screen: what it means, how it sounds, when to say it and the pieces that are worth keeping.
import { spokenForm } from '../../core/word-state.js';
import { html } from '../../lib/html.js';
import { capitalize, escapeHtml, lower } from '../../lib/text.js';
import { hearSentence, ipaGuide, sentenceWithIpa, soundLine } from '../../ui/pronunciation.js';
import { cefrBadge, pieceView } from '../../ui/word-parts.js';

const TONES = {
  slang: 'Slang: only with friends',
  informal: 'Informal',
  formal: 'Formal',
  academic: 'Academic: good for essays',
  literary: 'Literary',
  neutral: 'Neutral: anywhere',
};

export const toneView = (tone) =>
  html`<p><span class="tone1">${escapeHtml(TONES[tone] || capitalize(tone || 'neutral'))}</span></p>`;

export const whenView = (when) => (when ? html`<p><b>When:</b> ${escapeHtml(when)}</p>` : '');

/** "It's [now] or [never]": the sentence without its words, to make others. */
export const skeletonView = (skeleton) =>
  skeleton
    ? html`<div class="lesson">
        <p><b>Make your own:</b></p>
        <p class="form">${escapeHtml(skeleton)}</p>
      </div>`
    : '';

export const fixedView = (fixed) => (fixed ? html`<p class="why0">${escapeHtml(fixed)}</p>` : '');

function onlyPieceView(piece, idea) {
  const isRepeated = lower(piece.r.meaning) === lower(idea); // it is already written above
  return pieceView({ ...piece, r: { ...piece.r, meaning: isRepeated ? '' : piece.r.meaning } }, false);
}

const pieceToKeep = (piece, i) =>
  html`<section class="rev">
    ${pieceView(piece, true)}
    <label class="keep1"><input type="checkbox" data-keep="${i}" checked /> Learn this piece</label>
  </section>`;

function piecesView({ pieces, idea }, isOneWord) {
  if (isOneWord) return onlyPieceView(pieces[0], idea);
  if (!pieces.length) return '<p class="soft">There is nothing special to memorise here.</p>';
  return html`<h2>Worth keeping (${pieces.length})</h2>
    ${pieces.map(pieceToKeep).join('')}`;
}

export function lessonView(lesson) {
  const { kind, said, clean, fixed, idea, tone, when, skeleton, pieces, alone } = lesson;
  const isSentence = kind === 'sentence';
  const isOneWord = pieces.length === 1 && !isSentence;
  const word = isOneWord ? pieces[0].r : null;
  return html`${lower(said) === lower(clean) ? '' : html`<p class="soft small">You saved: ${escapeHtml(said)}</p>`}
    <p class="word ${isSentence ? 'long' : ''}">${escapeHtml(clean)}${word ? cefrBadge(word.cefr) : ''}</p>
    ${
      isSentence ? sentenceWithIpa(clean) + hearSentence(clean) : soundLine(clean, word ? spokenForm(word) : clean)
    }${fixedView(fixed)}
    <p class="ask">${escapeHtml(idea)}</p>
    ${toneView(tone)}${whenView(when)}${isSentence ? skeletonView(skeleton) : ''} ${piecesView(lesson, isOneWord)}
    ${
      alone
        ? '<p class="soft small">The second reading did not answer this time, so read the typical mistakes with care.</p>'
        : ''
    }${ipaGuide(clean, ...pieces.map((piece) => piece.r.item))}`;
}
