// Put the words of a sentence in order.
import { fullSentence } from '../../../core/exercises.js';
import { heading, repeatNote, wordToUse } from './shared.js';
import { showResult } from '../result.js';
import { askSecondOpinion } from '../result/second-opinion.js';
import { $, app } from '../../../lib/dom.js';
import { html } from '../../../lib/html.js';
import { shuffle } from '../../../lib/random.js';
import { escapeHtml } from '../../../lib/text.js';

export function askOrder(step) {
  const word = step.r;
  const want = fullSentence(step.ex);
  const waiting = shuffle(want.split(/\s+/));
  const placed = [];
  app.innerHTML = html`${repeatNote(step)}${heading(step, 'Put the sentence in order')}${wordToUse(step)}
    <p class="soft">${escapeHtml(word.meaning)}</p>
    <div class="tiles line" id="put"></div>
    <div class="tiles" id="left"></div>
    <button class="go" id="ok" disabled>Check</button>`;

  const drawTiles = (box, from, to) => {
    box.innerHTML = from.map((text) => html`<button>${escapeHtml(text)}</button>`).join('');
    box.querySelectorAll('button').forEach((tile, i) => {
      tile.onclick = () => {
        to.push(...from.splice(i, 1));
        draw();
      };
    });
  };
  const draw = () => {
    drawTiles($('#put'), placed, waiting);
    drawTiles($('#left'), waiting, placed);
    $('#ok').disabled = waiting.length > 0;
  };
  draw();

  $('#ok').onclick = async () => {
    app.querySelectorAll('.tiles button').forEach((tile) => (tile.disabled = true));
    $('#ok').hidden = true;
    $('#left').hidden = true;
    const given = placed.join(' ');
    const details = {
      given,
      want,
      whole: 1,
      task: `Put the words in order. Use: ${word.item}`,
      hisFull: given,
      wantFull: want,
    };
    if (given === want) return showResult(step, 'right', details);
    const opinion = await askSecondOpinion(step, details);
    if (opinion === null) return;
    if (opinion?.valid) return showResult(step, 'right', { ...details, also1: opinion.note });
    showResult(step, 'wrong', opinion ? { ...details, no: opinion.note } : details);
  };
}
