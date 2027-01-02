// Prepares a recording for the one who listens to it: only his voice, at a good level, in the format that Gemini knows best.
import { noteError } from './error-log.js';
import { encodeWav, measureVoice, qualityOf, raiseVoice } from '../lib/sound.js';

const RATE = 16000; // what Gemini hears. More would only be a bigger file
const LOWEST_VOICE = 80; // Hz: under this there are only steps, wind and the hand on the phone

async function decode(blob) {
  const context = new AudioContext();
  try {
    return await context.decodeAudioData(await blob.arrayBuffer());
  } finally {
    context.close();
  }
}

/** One channel, without the low noise. */
async function onlyVoice(sound) {
  const offline = new OfflineAudioContext(1, Math.ceil(sound.duration * RATE), RATE);
  const source = new AudioBufferSourceNode(offline, { buffer: sound });
  const filter = new BiquadFilterNode(offline, { type: 'highpass', frequency: LOWEST_VOICE });
  source.connect(filter).connect(offline.destination);
  source.start();
  return (await offline.startRendering()).getChannelData(0);
}

/**
 * @returns {{ voice: Blob | null, quality: string }} voice is a WAV. quality: "nothing", "quiet", "noisy" or "clear".
 * If this browser cannot do it, voice is null and the recording is sent as it is.
 */
export async function prepareVoice(blob) {
  try {
    const samples = await onlyVoice(await decode(blob));
    const measures = measureVoice(samples, RATE);
    const voice = raiseVoice(samples.slice(measures.from, measures.to), measures.voice);
    return { voice: new Blob([encodeWav(voice, RATE)], { type: 'audio/wav' }), quality: qualityOf(measures) };
  } catch (error) {
    noteError(error);
    return { voice: null, quality: 'clear' };
  }
}
