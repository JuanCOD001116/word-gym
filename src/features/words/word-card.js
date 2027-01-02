// Everything about one of his words, in a card over the screen.
import { fullSentence } from '../../core/exercises.js';
import { spokenForm, STATE_LABELS, stateOf } from '../../core/word-state.js';
import { whenText } from '../../lib/dates.js';
import { $, onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { loadSounds } from '../../services/dictionary.js';
import { canSpeak } from '../../services/speech.js';
import { isOnHold } from '../../store/answers.js';
import { bankEntry } from '../../store/bank.js';
import { starOf } from '../../store/favourites.js';
import { icon } from '../../ui/icons.js';
import { beginRound, deepenWord } from '../../ui/navigation.js';
import { hearSentence, inlineSound, ipaGuide, sentenceWithIpa, soundLine } from '../../ui/pronunciation.js';
import { connectStars, starButton } from '../../ui/star.js';
import { cefrBadge, otherWays, typicalMistakes, usageBox, wordExtras } from '../../ui/word-parts.js';

const MAX_EXAMPLES = 8;
const PRACTICE_STEPS = 4;

const exampleView = (sentence) =>
  html`<div class="exa">
    ${sentenceWithIpa(sentence)}${
      canSpeak
        ? html`<button class="say1" data-say="${escapeHtml(sentence)}" aria-label="Hear the sentence">
            ${icon('sound')}
          </button>`
        : ''
    }
  </div>`;

function moreExamples(exercises) {
  const sentences = exercises.map(fullSentence).filter(Boolean).slice(0, MAX_EXAMPLES);
  return sentences.length
    ? html`<details>
        <summary>More examples (${sentences.length})</summary>
        ${sentences.map(exampleView).join('')}
      </details>`
    : '';
}

const similarView = (words) =>
  words.length
    ? html`<details>
        <summary>Do not confuse it with (${words.length})</summary>
        <ul class="alts">
          ${words
            .map(
              ({ answer, cefr, note }) =>
                html`<li><b>${escapeHtml(answer)}</b>${cefrBadge(cefr)}${inlineSound(answer)}${escapeHtml(note)}</li>`,
            )
            .join('')}
        </ul>
      </details>`
    : '';

function cardView(word) {
  const { ex: exercises = [], near = [], slips = [] } = bankEntry(word);
  const [, stateName] = STATE_LABELS[stateOf(word)];
  const canDeepen = !slips.length && word.type !== 'concept';
  return html`${starButton(starOf.word(word), word.item)}
    <p class="kind" style="margin:0">${escapeHtml(word.type)}${cefrBadge(word.cefr)}</p>
    <p class="word" style="margin-top:6px">${escapeHtml(word.item)}</p>
    ${soundLine(word.item, spokenForm(word))}
    <p class="ask">${escapeHtml(word.meaning)}</p>
    ${word.example ? html`<div class="fb">${sentenceWithIpa(word.example)}${hearSentence(word.example)}</div>` : ''}
    ${usageBox(word)}${moreExamples(exercises)}${wordExtras(word)}${typicalMistakes(slips)}${otherWays(word)}
    ${similarView(near)}
    ${word.seen_in ? html`<p class="soft small">You found it in: ${escapeHtml(word.seen_in)}</p>` : ''}
    ${ipaGuide(word.item, word.example)}
    ${canDeepen ? '<button id="wd1" class="mine">Explain more: typical mistakes and similar words</button>' : ''}
    <p class="soft small">${stateName}${word.history?.length ? `. Comes back ${whenText(word.next)}` : ''}</p>
    <div class="row"><button id="wx">Close</button><button id="wp" class="go">Practise it</button></div>`;
}

const practise = (word) =>
  beginRound({
    mode: 'practice',
    practice: true,
    title: 'Practice',
    steps: Array.from({ length: PRACTICE_STEPS }, () => ({ r: word, practice: true, again: true })),
    plan: [],
    i: 0,
    answers: [],
    sent: 0,
    total: 0,
  });

export function openWordCard(word) {
  const dialog = $('#wd');
  delete dialog.dataset.s;
  dialog.innerHTML = cardView(word);
  const others = [...(bankEntry(word).near || []), ...(word.also || [])].map((other) => other.answer);
  loadSounds([word.item, word.example, ...others]).catch(() => {}); // without its symbols, the card is still useful
  connectStars(dialog);
  onClick('#wd1', (_, button) => deepenWord(word, button), dialog);
  onClick('#wx', () => dialog.close(), dialog);
  onClick(
    '#wp',
    () => {
      dialog.close();
      if (!isOnHold(word)) practise(word);
    },
    dialog,
  );
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
