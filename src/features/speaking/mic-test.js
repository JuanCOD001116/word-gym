// The test of the microphone: he reads the same sentence in two ways, and the app keeps the one that is understood better.
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { heardWords } from '../../core/heard-words.js';
import { noteError } from '../../services/error-log.js';
import { canListen, listenTo } from '../../services/listener.js';
import { keepMicMode, Recorder } from '../../services/recorder.js';
import { canSpeak } from '../../services/speech.js';
import { state } from '../../store/state.js';
import { kilo } from '../../ui/kilo.js';
import { micView, QUALITY_ADVICE, recordInto } from '../../ui/mic-box.js';
import { goHome } from '../../ui/navigation.js';
import { openPage, thinkingScreen } from '../../ui/page.js';

/** Words that Spanish speakers lose at the end, and sounds that a bad microphone mixes. */
const SENTENCE = 'Last month three friends walked along the beach, and they asked us about the best places to visit.';
const MODES = ['natural', 'filtered'];
const QUALITIES = ['nothing', 'quiet', 'noisy', 'clear'];
const MAX_SECONDS = 15;
const GOOD = 0.85;

const readView = (i) =>
  html`<h2>${i ? 'The same sentence, once more' : 'Let me hear you'}</h2>
    <p>
      ${i ? 'Now the microphone works in another way. Read it with the same voice.' : 'Hold the phone as you usually do, press the button and read this with your normal voice.'}
    </p>
    <p class="ask">${SENTENCE}</p>
    ${micView('Press and read it. Press again to stop.')}
    <p class="soft small">${i + 1} of ${MODES.length}</p>`;

/** From worst to best: how many words were understood, and if it is the same, how clean it was. */
const scoreOf = ({ caught, quality }) => caught * 100 + QUALITIES.indexOf(quality);

function adviceFor({ share, quality }) {
  if (QUALITY_ADVICE[quality]) return QUALITY_ADVICE[quality];
  if (share >= GOOD) return 'The microphone is fine. When something is corrected, it is because you said it.';
  return 'The sound is good, so what was lost is in the way you say it. The marked words are the ones to practise.';
}

function resultView(best) {
  const words = best.words
    .map(({ word, isHeard }) => (isHeard ? escapeHtml(word) : html`<mark>${escapeHtml(word)}</mark>`))
    .join(' ');
  return html`<div class="end">
      ${kilo(best.share >= GOOD ? 'cheer' : 'think')}
      <h2>I understood ${best.caught} of ${best.words.length} words</h2>
      <p>${adviceFor(best)}</p>
    </div>
    <p class="mine1">${words}</p>
    <audio controls src="${best.url}" style="width:100%"></audio>
    <p class="soft small">
      From now on this phone records
      ${best.mode === 'natural' ? 'your natural voice, without filters' : 'with the filter of noise on'}, because that
      is how I understood you better. Repeat the test if you change your headphones or your phone.
    </p>
    <button class="go" id="m1">Done</button>
    <button id="m2" class="wide1">Test it again</button>`;
}

const failedView = () =>
  html`<div class="end">
      ${kilo('oops')}
      <h2>I could not finish the test</h2>
      <p>Nobody could listen to it now. Nothing has changed in your microphone.</p>
    </div>
    <button class="go" id="m1">Back to speaking</button>`;

class MicTest {
  #recorder = new Recorder();
  #results = [];

  open() {
    this.page = openPage('Test my microphone', () => this.leave());
    this.page.off = () => this.#recorder.close();
    this.read(0);
  }

  get isOpen() {
    return state.activity === this.page;
  }

  leave() {
    goHome(null, '', 'speaking');
  }

  read(i) {
    app.innerHTML = readView(i);
    $('#mic').onclick = async () => {
      if (this.#recorder.isRecording) return this.#recorder.stop();
      if (canSpeak) speechSynthesis.cancel();
      try {
        this.#recorder.close();
        await this.#recorder.open(MODES[i]);
      } catch {
        $('#mt').textContent = 'The app cannot use your microphone. Allow it in the icon next to the address.';
        return undefined;
      }
      if (!this.isOpen) return this.#recorder.close();
      return recordInto(this.#recorder, {
        maxSeconds: MAX_SECONDS,
        onDone: (recording) => {
          this.#recorder.close();
          this.#results.push({ mode: MODES[i], ...recording });
          if (!this.isOpen) return;
          if (MODES[i + 1]) this.read(i + 1);
          else this.judge();
        },
      });
    };
  }

  async judge() {
    app.innerHTML = thinkingScreen('Listening to both', 'A few seconds.');
    try {
      for (const result of this.#results) {
        const { text } = await listenTo({ ask: '(he reads a sentence aloud)', ...result });
        const words = heardWords(text, SENTENCE);
        const caught = words.filter((word) => word.isHeard).length;
        Object.assign(result, { words, caught, share: caught / words.length });
      }
    } catch (error) {
      noteError(error);
      if (this.isOpen) this.finish(failedView());
      return;
    }
    if (!this.isOpen) return;
    const best = this.#results.toSorted((a, b) => scoreOf(b) - scoreOf(a))[0];
    if (!state.isDemo) keepMicMode(best.mode);
    this.finish(resultView({ ...best, url: URL.createObjectURL(best.blob) }));
    $('#m2').onclick = () => openMicTest();
  }

  finish(view) {
    app.innerHTML = view;
    scrollTo(0, 0);
    $('#m1').onclick = () => this.leave();
  }
}

export const openMicTest = () => new MicTest().open();

/** The way in, from the screen of speaking. Without somebody who listens there is nothing to compare. */
export const micTestLink = () => (canListen() ? '<button class="wide1" data-mictest>Test my microphone</button>' : '');
