// The microphone on the screen: the button, the time, how loud he is, and what to do if nobody could understand him.
import { $ } from '../lib/dom.js';
import { html } from '../lib/html.js';
import { minutesAndSeconds } from './clock.js';

const BARS = 9;
const LOUDEST = 0.12; // a voice near the phone fills the bars
const TOO_SOFT = 0.006;
const WAIT = 2.5; // seconds before saying that he is not heard
const LAST_SECONDS = 10;

export const micView = (text, { hasTime = false } = {}) =>
  html`<div class="micbox">
    <button id="mic" type="button" aria-label="Record">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
      </svg>
    </button>
    <div class="wave1" id="wv" aria-hidden="true">${'<i></i>'.repeat(BARS)}</div>
    <p id="mt" role="status">${text}</p>
    <p id="mw" class="soft small" role="status"></p>
    ${hasTime ? '<div class="meter"><i id="mm" style="width:0"></i></div>' : ''}
  </div>`;

function drawLevel(level) {
  const share = Math.min(1, Math.sqrt((level || 0) / LOUDEST));
  [...$('#wv').children].forEach((bar, i) => {
    const near = 1 - Math.abs(i - (BARS - 1) / 2) / BARS; // the ones in the middle go higher
    bar.style.transform = `scaleY(${(0.12 + share * near).toFixed(2)})`;
  });
}

/** Starts to record with the box of micView. onDone gets what the recorder gives. */
export function recordInto(recorder, { maxSeconds, onDone }) {
  const button = $('#mic');
  let loudest = 0;
  button.classList.add('on');
  button.setAttribute('aria-label', 'Stop');
  $('#mt').textContent = 'Talk now. Press to stop.';
  $('#mw').textContent = '';
  recorder.start({
    maxSeconds,
    onTick(seconds, level) {
      if (!button.isConnected) return;
      loudest = Math.max(loudest, level || 0);
      if (level !== null) drawLevel(level);
      $('#mt').textContent = `${minutesAndSeconds(seconds)}. Press to stop.`;
      if ($('#mm')) $('#mm').style.width = `${Math.min(100, (seconds / maxSeconds) * 100)}%`;
      const left = Math.ceil(maxSeconds - seconds);
      const isLost = level !== null && seconds > WAIT && loudest < TOO_SOFT;
      $('#mw').textContent = isLost
        ? 'I can hardly hear you. Bring the phone nearer.'
        : left <= LAST_SECONDS
          ? `${left} seconds left. Finish your idea.`
          : '';
    },
    onDone(recording) {
      if (button.isConnected) {
        button.classList.remove('on');
        button.setAttribute('aria-label', 'Record again');
        drawLevel(0);
        $('#mw').textContent = '';
      }
      onDone(recording);
    },
  });
}

/** What to do the next time, when the recording was not good. */
export const QUALITY_ADVICE = {
  nothing: 'I do not hear a voice here. Check that no other app is using the microphone, and record it again.',
  quiet: 'Your voice is very low here, so some words can be lost. Bring the phone to 20 centimetres from your mouth.',
  noisy: 'There is a lot of noise around you, and it covers some words. A quieter place will help.',
};
