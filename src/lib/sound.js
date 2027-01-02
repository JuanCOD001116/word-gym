// Arithmetic with the samples of a voice: how loud it is, where it starts and ends, and how to save it as WAV.

const FRAME = 0.02; // seconds
const MARGIN = 0.3; // seconds of silence that stay at each side, so no first or last letter is lost
const SPEECH_OVER_NOISE = 3; // times
const SOFTEST_VOICE = 0.0025;
const GOOD_LEVEL = 0.1; // where every voice ends: about -20 dB
const MOST_GAIN = 14;
const HIGHEST_PEAK = 0.97;
const QUIET = 0.012; // a voice under this, before raising it, loses its soft letters
const NOISY = 4; // times over the noise: less than this, the noise covers letters
const FEWEST_SPEECH = 0.3; // seconds

export const loudness = (samples) => Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);

const middle = (list, share) => list.toSorted((a, b) => a - b)[Math.floor((list.length - 1) * share)] || 0;

/** What there is in a recording: { from, to, voice, noise, seconds }. from and to are samples, with their margin. */
export function measureVoice(samples, rate) {
  const size = Math.round(rate * FRAME);
  const frames = [];
  for (let at = 0; at + size <= samples.length; at += size) frames.push(loudness(samples.subarray(at, at + size)));
  const noise = middle(frames, 0.1);
  const limit = Math.max(SOFTEST_VOICE, Math.min(noise * SPEECH_OVER_NOISE, middle(frames, 0.95) * 0.5));
  const spoken = frames.map((level) => level > limit);
  const first = spoken.indexOf(true);
  if (first < 0) return { from: 0, to: samples.length, voice: 0, noise, seconds: 0 };
  const margin = Math.round(rate * MARGIN);
  const loud = frames.filter((_, i) => spoken[i]);
  return {
    from: Math.max(0, first * size - margin),
    to: Math.min(samples.length, (spoken.lastIndexOf(true) + 1) * size + margin),
    voice: middle(loud, 0.5),
    noise,
    seconds: loud.length * FRAME,
  };
}

/** "nothing", "quiet", "noisy" or "clear". */
export function qualityOf({ voice, noise, seconds }) {
  if (seconds < FEWEST_SPEECH) return 'nothing';
  if (voice < QUIET) return 'quiet';
  return voice < noise * NOISY ? 'noisy' : 'clear';
}

/** The same voice at a good level. It never cuts a peak. */
export function raiseVoice(samples, voice) {
  const peak = samples.reduce((top, value) => Math.max(top, Math.abs(value)), 0);
  if (!voice || !peak) return samples;
  const gain = Math.min(MOST_GAIN, GOOD_LEVEL / voice, HIGHEST_PEAK / peak);
  return samples.map((value) => value * gain);
}

/** One channel of 16 bits. */
export function encodeWav(samples, rate) {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const write = (at, text) => [...text].forEach((char, i) => view.setUint8(at + i, char.charCodeAt()));
  write(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // one channel
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((value, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, value)) * 0x7fff, true));
  return view.buffer;
}
