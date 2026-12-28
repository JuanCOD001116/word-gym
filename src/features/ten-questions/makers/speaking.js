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

const MAX_SECONDS = 40;

const micView = (ask) =>
  html`<p class="ask">${escapeHtml(ask)}</p>
    <p class="soft">Answer in two or three sentences: up to ${MAX_SECONDS} seconds.</p>
    <div class="micbox">
      <button id="mic" aria-label="Record">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
      </button>
      <p id="mt" role="status">Press and talk. Press again to stop.</p>
    </div>
    <button class="link" id="wr">I cannot talk now</button>`;

function drawMicrophone(question, box, done) {
  const page = state.activity;
  const recorder = new Recorder();
  question.off = () => recorder.close();

  const writeInstead = () => {
    recorder.close();
    const intro = html`<p class="ask">${escapeHtml(question.ask)}</p>
      <p class="soft">Write it as you would say it.</p>`;
    const check = (text) => {
      question.text = text;
      return [null, CORRECTED_AT_THE_END];
    };
    writtenBox({ intro, check, rows: 4 })(box, done);
  };

  box.innerHTML = micView(question.ask);
  if (canSpeak) speak(question.ask, 0.98);
  $('#wr').onclick = writeInstead;
  const button = $('#mic');
  let isOpening = false;
  button.onclick = async () => {
    if (recorder.isRecording) return recorder.stop();
    if (isOpening) return;
    isOpening = true;
    if (canSpeak) speechSynthesis.cancel();
    try {
      await recorder.open();
    } catch {
      return writeInstead();
    }
    if (state.activity !== page) return recorder.close();
    button.classList.add('on');
    button.setAttribute('aria-label', 'Stop');
    $('#wr').hidden = true;
    $('#mt').textContent = 'Talk now. Press to stop.';
    recorder.start({
      maxSeconds: MAX_SECONDS,
      onTick() {},
      onDone({ blob, seconds }) {
        recorder.close();
        if (state.activity !== page) return;
        button.classList.remove('on');
        button.disabled = true;
        Object.assign(question, { blob, seconds });
        done(null, '<p>Recorded. Your correction comes at the end.</p>');
      },
    });
  };
}

export function makeSpeaking() {
  const isPart3 = weakestPart(areaOf('speaking'))?.sub === 'part 3';
  const { cards, part1 } = state.prompts;
  const question = {
    late: true,
    tag: 'Speaking',
    sub: [isPart3 ? 'part 3' : 'part 1'],
    ask: pickOne(isPart3 ? nextUnasked('cards', cards).part3 : nextUnasked('part1', part1).q),
    draw: (box, done) => drawMicrophone(question, box, done),
  };
  return question;
}
