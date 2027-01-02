// After the chapter, if he wants: he writes what will happen and why, and an agent corrects his English.
// His mistakes go to his list, and the locks of the story are made with that list.
import { feedbackCard } from '../../core/feedback-card.js';
import { correctedText } from '../../core/sentence-check.js';
import { today } from '../../lib/dates.js';
import { $ } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { countWords, escapeHtml } from '../../lib/text.js';
import { canAskCoach, team } from '../../services/coach-team.js';
import { noteError } from '../../services/error-log.js';
import { recordRound, sendOutbox } from '../../services/outbox.js';
import { state } from '../../store/state.js';
import { mistakeList } from '../../ui/word-parts.js';

const FEWEST_WORDS = 5;
const MINUTES = 2;

const canCorrect = () => !state.isDemo && canAskCoach();

export const predictionView = () =>
  canCorrect()
    ? html`<form id="pf">
        <label for="pt">What will happen, and why? Two sentences. I correct them.</label
        ><textarea
          id="pt"
          rows="3"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
        ></textarea>
        <p id="pn" class="small soft" role="status"></p>
        <button class="go">Check my English</button>
      </form>`
    : '';

const correctionView = (text, { better, errors }) =>
  html`<div class="fb ${errors.length ? 'mid' : 'ok'}" role="status">
    <p>${escapeHtml(text)}</p>
    ${errors.length ? mistakeList(errors) : '<p><b>No mistakes.</b></p>'}
    ${better ? html`<p><b>More natural:</b> ${escapeHtml(better)}</p>` : ''}
    ${errors.length ? '<p class="small">They are on your list. Some will be in the next lock.</p>' : ''}
  </div>`;

async function correct(event) {
  event.preventDefault();
  const note = $('#pn');
  const text = $('#pt').value.trim();
  if (countWords(text) < FEWEST_WORDS) return void (note.textContent = 'Write one whole sentence.');
  const form = $('#pf');
  const button = $('.go', form);
  button.disabled = true;
  note.textContent = 'Reading it…';
  try {
    const correction = await team.correct(text);
    if (!form.isConnected) return;
    if (!correction?.english) throw new Error('not English');
    form.outerHTML = correctionView(text, correction);
    const written = [correctedText(text, 'app writing', correction.errors)];
    const feedback = [
      feedbackCard({ from: 'writing', ask: 'What will happen next in the story?', text, ...correction }),
    ];
    recordRound({ date: today(), round: 'Prediction', minutes: MINUTES, answers: [], reward: true, written, feedback });
    sendOutbox().catch(() => {}); // it stays on this device and goes later
  } catch (error) {
    if (error.message === 'not English') note.textContent = 'Write it in English, please.';
    else {
      noteError(error);
      note.textContent = 'Nobody can correct it now. Your text is still here: try again in a minute.';
    }
    button.disabled = false;
  }
}

export function connectPrediction() {
  if ($('#pf')) $('#pf').onsubmit = correct;
}
