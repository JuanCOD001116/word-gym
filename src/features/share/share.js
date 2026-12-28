// Something that he found in another app: he keeps the whole sentence, or only the words that he wants.
import { LONGEST_SAVED, pieceOf, readShared } from '../../core/shared-text.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml, tidy } from '../../lib/text.js';
import { noteError } from '../../services/error-log.js';
import { saveAndReport } from '../../services/outbox.js';
import { addToList } from '../../services/saved-list.js';
import { takeShared } from '../../services/shared.js';
import { state } from '../../store/state.js';
import { goHome, openLessons } from '../../ui/navigation.js';
import { openPage } from '../../ui/page.js';

const wordsView = (words, [from, to]) =>
  words
    .map((word, i) => {
      const isIn = i >= from && i <= to;
      return html`<button type="button" data-i="${i}" aria-pressed="${isIn}">${escapeHtml(word)}</button>`;
    })
    .join(' ');

const choiceView = () =>
  html`<h2>What do you want to learn?</h2>
    <p class="soft">Press the first word and the last one. Or keep the whole sentence.</p>
    <div class="taken" id="tk" role="group" aria-label="The words of the sentence"></div>
    <p class="chosen" id="ch1" aria-live="polite"></p>
    <div class="row"><button class="go" id="k1">Save it</button><button id="k2">Explain it now</button></div>
    <p id="sv" role="status" class="soft"></p>`;

const emptyView = (isOnlyLink) =>
  html`<h2>Save something to learn</h2>
    <p>
      ${isOnlyLink ? 'That app shared only a link, without words. Write here the sentence that you heard or read.' : 'Write it, or paste what you have copied in another app.'}
    </p>
    <form id="ef">
      <textarea
        id="et"
        rows="3"
        maxlength="2000"
        aria-label="Word, phrase or sentence you want to learn"
        autocomplete="off"
      ></textarea>
      <div class="row"><button class="go">Continue</button><button type="button" id="ep">Paste</button></div>
    </form>
    <p id="em" role="status" class="soft"></p>`;

const leave = () => goHome(null, '', 'words');

function choose(text) {
  const words = tidy(text).split(' ');
  const last = words.length - 1;
  let range = [0, last];
  app.innerHTML = choiceView();
  const chosen = () => (range[0] === 0 && range[1] === last ? tidy(text) : pieceOf(words, ...range));

  const draw = () => {
    $('#tk').innerHTML = wordsView(words, range);
    const isTooLong = chosen().length > LONGEST_SAVED;
    $('#ch1').textContent = isTooLong ? 'It is too long. Press the words that you want.' : chosen();
    $('#k1').disabled = $('#k2').disabled = isTooLong || !chosen();
  };
  $('#tk').onclick = ({ target }) => {
    const i = Number(target.dataset?.i ?? -1);
    if (i < 0) return;
    const [from, to] = range;
    const isNew = to > from || i === from;
    range = isNew ? [i, i] : [Math.min(from, i), Math.max(from, i)];
    draw();
    $(`[data-i="${i}"]`, $('#tk')).focus();
  };
  $('#k1').onclick = async () => {
    $('#k1').disabled = true;
    const piece = chosen();
    const note = $('#sv');
    if (!addToList(piece)) return void (note.textContent = `"${piece}" was already on your list.`);
    note.textContent = 'Saving…';
    await saveAndReport(note);
    if (note.textContent.startsWith('Saved')) note.textContent = `Saved. "${piece}" is on your list.`;
  };
  $('#k2').onclick = () => openLessons([chosen()]);
  draw();
}

function askForText(isOnlyLink) {
  app.innerHTML = emptyView(isOnlyLink);
  const next = (text) => {
    const shared = readShared({ text });
    if (shared.text) choose(shared.text);
    else $('#em').textContent = 'There are no words here yet.';
  };
  $('#ef').onsubmit = (event) => {
    event.preventDefault();
    next($('#et').value);
  };
  $('#ep').onclick = async () => {
    try {
      next(await navigator.clipboard.readText());
    } catch {
      $('#em').textContent = 'The browser does not let me read it. Hold your finger on the box, and press Paste.';
      $('#et').focus();
    }
  };
}

/** From the menu "Share" of another app, or from the icon of this one. */
export async function openShared() {
  const page = openPage('Save it to learn', leave);
  const shared = await takeShared().catch(noteError);
  if (state.activity !== page) return;
  const { text, isOnlyLink } = readShared(shared || {});
  if (text) choose(text);
  else askForText(isOnlyLink);
}
