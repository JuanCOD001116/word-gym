// "What I heard": he sees his own words before anybody corrects them, and repairs the ones that the microphone got wrong.
import { $, element } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml, tidy } from '../../lib/text.js';
import { canListen, startListening } from '../../services/listener.js';
import { QUALITY_ADVICE } from '../../ui/mic-box.js';

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** His words, with the doubtful ones marked. */
function wordsView({ text, unclear }) {
  let out = escapeHtml(text);
  for (const word of unclear) {
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}>])${escapeRegExp(escapeHtml(word))}(?![\\p{L}\\p{N}])`, 'iu');
    out = out.replace(pattern, (found) => html`<mark>${found}</mark>`);
  }
  return out;
}

const adviceView = (quality) =>
  QUALITY_ADVICE[quality]
    ? html`<p class="heardtip">${QUALITY_ADVICE[quality]} You can test your microphone in Practise, Speaking.</p>`
    : '';

const heardView = ({ listened }) =>
  html`<h3>What I heard</h3>
    <p class="mine1">${wordsView(listened)}</p>
    <p class="soft small">
      ${listened.unclear.length ? 'The marked words were not clear. ' : ''}If I heard another word, repair it, so nobody
      corrects something that you did not say.
    </p>
    <button type="button" id="hf">I said something else</button>`;

const editView = ({ listened }) =>
  html`<h3>What you really said</h3>
    <p class="soft small">
      Change only the words that I heard wrong. Leave your mistakes as they were: they are what you learn from.
    </p>
    <textarea id="ht" rows="5" aria-label="What you really said">${escapeHtml(listened.text)}</textarea>
    <button type="button" id="hs" class="go">That is what I said</button>`;

/** Draws what was heard in a recording, when it is ready. He never has to wait for it. */
export async function showHeard(box, question) {
  const panel = element('section', { className: 'heard1', innerHTML: adviceView(question.quality) });
  box.append(panel);
  if (!canListen() || question.aloud || question.quality === 'nothing') return;
  const words = element('div', { innerHTML: '<p class="soft" role="status">Writing what I heard…</p>' });
  panel.append(words);
  const draw = () => {
    words.innerHTML = heardView(question);
    $('#hf', words).onclick = edit;
  };
  const edit = () => {
    words.innerHTML = editView(question);
    const area = $('#ht', words);
    area.focus();
    $('#hs', words).onclick = () => {
      const text = tidy(area.value);
      if (text) question.listened = { text, unclear: [], isChecked: true };
      draw();
    };
  };
  const listened = await startListening(question);
  if (!words.isConnected) return;
  if (listened?.text) draw();
  else words.remove();
}
