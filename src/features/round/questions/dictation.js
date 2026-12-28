// Write the sentence that he hears.
import { fullSentence } from '../../../core/exercises.js';
import { closestVersion } from '../../../core/sentence-check.js';
import { CHECK_ALONE, listenToBox, lockBox, repeatNote, warn, wasWarned, writingBox } from './shared.js';
import { showResult } from '../result.js';
import { $, app } from '../../../lib/dom.js';
import { html } from '../../../lib/html.js';
import { tidy } from '../../../lib/text.js';
import { randomVoice, speak } from '../../../services/speech.js';

const isSmall = (errors) => errors.length === 1 && /spelling|punctuation/.test(errors[0].kind);

export function askDictation(step) {
  const want = fullSentence(step.ex);
  const voice = randomVoice(`${Math.random()}`);
  app.innerHTML = html`${repeatNote(step)}
    <div class="qtop"><p class="kind">Write the sentence you hear</p></div>
    <div class="play"><button id="v">Hear it</button><button id="sl">Slowly</button></div>
    ${writingBox('The sentence', { buttons: CHECK_ALONE })}
    <p class="soft small">Every word counts, and so does its spelling. Capitals and punctuation do not count here.</p>`;

  const box = listenToBox(() => {
    const given = tidy(box.value);
    if (!given && !wasWarned(box)) return warn(box, 'Write what you heard, even if it is only a part.');
    lockBox(box);
    const errors = closestVersion(given || '-', [want], '', true).er.filter((error) => error.wrong !== error.right);
    showResult(step, !errors.length ? 'right' : isSmall(errors) ? 'unsure' : 'wrong', {
      given,
      want,
      whole: 1,
      noAsk: 1,
      form: { text: given, errors: given ? errors : [] },
      silent: errors.length > 2,
    });
  });
  $('#v').onclick = () => {
    speak(want, 0.95, voice);
    box.focus();
  };
  $('#sl').onclick = () => speak(want, 0.6, voice);
  speak(want, 0.95, voice);
}
