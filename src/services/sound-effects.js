// Small sounds and vibrations, made by the browser: there are no files.
import { state } from '../store/state.js';

let audioContext = null;

export function playEffect(kind) {
  if (!state.soundEffects) return;
  try {
    navigator.vibrate?.(kind === 'wrong' ? [30, 40, 30] : kind === 'end' ? [20, 40, 20, 40, 60] : 18);
  } catch {}
  try {
    audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
    audioContext.resume?.();
    ({
      right: [
        [660, 0],
        [880, 0.08],
      ],
      combo: [
        [660, 0],
        [880, 0.07],
        [1175, 0.14],
      ],
      wrong: [
        [240, 0],
        [200, 0.12],
      ],
      mid: [
        [520, 0],
        [520, 0.1],
      ],
      end: [
        [523, 0],
        [659, 0.1],
        [784, 0.2],
        [1047, 0.32],
      ],
    })[kind].forEach(([frequency, delay]) => {
      const tone = audioContext.createOscillator();
      const volume = audioContext.createGain();
      const at = audioContext.currentTime + delay;
      tone.type = kind === 'wrong' ? 'sine' : 'triangle';
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0.0001, at);
      volume.gain.exponentialRampToValueAtTime(0.11, at + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
      tone.connect(volume).connect(audioContext.destination);
      tone.start(at);
      tone.stop(at + 0.22);
    });
  } catch {}
}
