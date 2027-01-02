// One answer with his voice. It is corrected at the end, with the others.
import { weakestPart } from '../../../core/areas.js';
import { CORRECTED_AT_THE_END, writtenBox } from './answer-boxes.js';
import { $ } from '../../../lib/dom.js';
import { html } from '../../../lib/html.js';
import { pickOne } from '../../../lib/random.js';
import { escapeHtml } from '../../../lib/text.js';
import { Recorder } from '../../../services/recorder.js';
import { canSpeak, speak } from '../../../services/speech.js';
import { nextUnasked } from '../../../store/prompts.js';
import { state } from '../../../store/state.js';
import { areaOf } from '../../../store/weak-points.js';
import { micView, recordInto } from '../../../ui/mic-box.js';
import { showHeard } from '../../speaking/heard.js';

const MAX_SECONDS = 60;

const askView = (ask) =>
  html`<p class="ask">${escapeHtml(ask)}</p>
    <p class="soft">Answer in two or three sentences: up to one minute.</p>
    ${micView('Press and talk. Press again to stop.')}
    <div id="af1"></div>
    <button class="link" id="wr">I cannot talk now</button>`;

const recordedView = (url) =>
  html`<audio controls src="${url}" style="width:100%"></audio>
    <p class="soft small">Press the microphone to record it again.</p>
    <div id="hd"></div>
    <button class="go" id="ok1">Keep this answer</button>`;

class VoiceAnswer {
  #recorder = new Recorder();
  #isOpening = false;

  constructor(question, box, done) {
    Object.assign(this, { question, box, done, page: state.activity });
    question.off = () => this.#recorder.close();
  }

  get isHere() {
    return state.activity === this.page;
  }

  draw() {
    this.box.innerHTML = askView(this.question.ask);
    if (canSpeak) speak(this.question.ask, 0.98);
    $('#wr').onclick = () => this.writeInstead();
    $('#mic').onclick = () => this.press();
  }

  writeInstead() {
    this.#recorder.close();
    const intro = html`<p class="ask">${escapeHtml(this.question.ask)}</p>
      <p class="soft">Write it as you would say it.</p>`;
    const check = (text) => {
      this.question.text = text;
      return [null, CORRECTED_AT_THE_END];
    };
    writtenBox({ intro, check, rows: 4 })(this.box, this.done);
  }

  async press() {
    if (this.#recorder.isRecording) return this.#recorder.stop();
    if (this.#isOpening) return undefined;
    this.#isOpening = true;
    if (canSpeak) speechSynthesis.cancel();
    try {
      if (!this.#recorder.isOpen) await this.#recorder.open();
    } catch {
      return this.writeInstead();
    } finally {
      this.#isOpening = false;
    }
    if (!this.isHere) return this.#recorder.close();
    $('#wr').hidden = true;
    $('#af1').innerHTML = '';
    return recordInto(this.#recorder, {
      maxSeconds: MAX_SECONDS,
      onDone: (recording) => this.isHere && this.review(recording),
    });
  }

  /** He hears himself and reads what was understood, before he goes on. */
  review(recording) {
    const { question } = this;
    if (question.url) URL.revokeObjectURL(question.url);
    Object.assign(question, recording, { url: URL.createObjectURL(recording.blob) });
    $('#mt').textContent = `${recording.seconds} seconds.`;
    const after = $('#af1');
    after.innerHTML = recordedView(question.url);
    showHeard($('#hd'), question);
    $('#ok1').onclick = () => {
      this.#recorder.close();
      $('#mic').disabled = true;
      $('#ok1').remove();
      this.done(null, CORRECTED_AT_THE_END);
    };
  }
}

export function makeSpeaking() {
  const isPart3 = weakestPart(areaOf('speaking'))?.sub === 'part 3';
  const { cards, part1 } = state.prompts;
  const question = {
    late: true,
    tag: 'Speaking',
    sub: [isPart3 ? 'part 3' : 'part 1'],
    ask: pickOne(isPart3 ? nextUnasked('cards', cards).part3 : nextUnasked('part1', part1).q),
    draw: (box, done) => new VoiceAnswer(question, box, done).draw(),
  };
  return question;
}
