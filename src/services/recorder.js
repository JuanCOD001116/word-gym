// The microphone. The recording stays in the memory of the page until it is sent to be corrected.
import { prepareVoice } from './voice-audio.js';
import { localStore } from '../lib/local-store.js';
import { loudness } from '../lib/sound.js';

const FORMATS = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'];
const QUALITY = 96000; // bits per second: with less, the soft letters at the end of a word disappear
const TICK = 100; // milliseconds

/**
 * How the phone treats the voice before the app receives it.
 * natural: nothing is taken out. The filters of a phone are made for calls, and they eat the -s and the -ed.
 * filtered: as in a call. It is better with a lot of noise around.
 */
export const MIC_MODES = {
  natural: { echoCancellation: false, noiseSuppression: false, autoGainControl: true },
  filtered: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
};

const savedMode = () => (localStore.get('mic', '') in MIC_MODES ? localStore.get('mic') : 'natural');
export const keepMicMode = (mode) => localStore.set('mic', mode);

const supportedFormat = () => FORMATS.find((format) => window.MediaRecorder?.isTypeSupported?.(format)) || '';

export class Recorder {
  #stream = null;
  #recorder = null;
  #timer = 0;
  #context = null;
  #analyser = null;

  /** Asks for permission. It throws if there is no microphone or he says no. */
  async open(mode = savedMode()) {
    if (!window.MediaRecorder) throw new Error('This browser cannot record');
    this.#stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, ...MIC_MODES[mode] } });
    this.#watchLevel();
  }

  get isRecording() {
    return this.#recorder?.state === 'recording';
  }

  get isOpen() {
    return !!this.#stream?.active;
  }

  #watchLevel() {
    try {
      this.#context = new AudioContext();
      this.#analyser = new AnalyserNode(this.#context, { fftSize: 2048 });
      this.#context.createMediaStreamSource(this.#stream).connect(this.#analyser);
    } catch {
      this.#analyser = null; // it records the same, without the bars
    }
  }

  /** How loud he is now, from 0 to 1. null if this browser cannot say it. */
  #level() {
    if (!this.#analyser || this.#context.state !== 'running') return null;
    const samples = new Float32Array(this.#analyser.fftSize);
    this.#analyser.getFloatTimeDomainData(samples);
    return loudness(samples);
  }

  /**
   * onTick gets the seconds and how loud he is. onDone gets { blob, voice, quality, seconds } when he stops or when there
   * is no more time: blob is for him to hear, and voice is what the examiner receives.
   */
  start({ maxSeconds, onTick, onDone }) {
    const format = supportedFormat();
    const chunks = [];
    const startedAt = Date.now();
    const secondsNow = () => (Date.now() - startedAt) / 1000;
    this.#context?.resume();
    const recorder = new MediaRecorder(this.#stream, {
      ...(format && { mimeType: format }),
      audioBitsPerSecond: QUALITY,
    });
    this.#recorder = recorder;
    recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
    recorder.onstop = async () => {
      clearInterval(this.#timer);
      const seconds = Math.round(secondsNow());
      const type = (recorder.mimeType || format || 'audio/webm').split(';')[0];
      const blob = new Blob(chunks, { type });
      onDone({ blob, seconds, ...(await prepareVoice(blob)) });
    };
    recorder.start(1000);
    this.#timer = setInterval(() => {
      onTick(secondsNow(), this.#level());
      if (secondsNow() >= maxSeconds) this.stop();
    }, TICK);
  }

  stop() {
    if (this.isRecording) this.#recorder.stop();
  }

  /** He left: what was being recorded is thrown away, and the light of the microphone goes off. */
  close() {
    clearInterval(this.#timer);
    if (this.isRecording) {
      this.#recorder.onstop = null;
      this.#recorder.stop();
    }
    this.#stream?.getTracks().forEach((track) => track.stop());
    this.#stream = null;
    this.#analyser = null;
    this.#context?.close();
    this.#context = null;
  }
}
