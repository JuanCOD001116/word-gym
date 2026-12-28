// The audio of a listening: the recorded voices, or the voices of the browser if they are not ready.
// Both have the same methods, so the screens do not need to know which one it is.
import { shuffle } from '../lib/random.js';
import { countWords } from '../lib/text.js';
import { noteError } from './error-log.js';
import { githubFile } from './github.js';
import { canSpeak, regionOf, voices } from './speech.js';
import { state } from '../store/state.js';

const EXAM_SPEED = 165; // words a minute, more or less, in the real exam
const PAUSE_BETWEEN_LINES = 160;
const nothing = () => {};

class RecordedAudio {
  #audio;
  #info;
  #stopAt = 0;
  #whenOver = nothing;

  constructor(file, info, lines) {
    this.#info = info;
    this.real = true;
    this.accent = info.accent;
    this.#audio = new Audio(URL.createObjectURL(new Blob([file], { type: 'audio/mpeg' })));
    this.#audio.preload = 'auto';
    if (info.by === 'kokoro') this.#slowDown(lines); // these voices run
    this.#audio.onended = () => this.#whenOver();
    this.#audio.ontimeupdate = () => {
      if (!this.#stopAt || this.#audio.currentTime < this.#stopAt) return;
      this.#stopAt = 0;
      this.#audio.pause();
    };
  }

  #slowDown(lines) {
    const words = lines.reduce((sum, [, text]) => sum + countWords(text), 0);
    const speed = (words / this.#info.secs) * 60;
    this.#audio.defaultPlaybackRate = Math.max(0.82, Math.min(1, EXAM_SPEED / speed));
    this.#audio.playbackRate = this.#audio.defaultPlaybackRate;
  }

  /** A phone only plays an audio that he has touched: it plays in silence for an instant when he presses Start. */
  async unlock() {
    this.#audio.muted = true;
    try {
      await this.#audio.play();
      this.#audio.pause();
      this.#audio.currentTime = 0;
    } catch {
      // the button "Play now" is there for this
    }
    this.#audio.muted = false;
  }

  play(whenOver) {
    this.#whenOver = whenOver;
    this.#stopAt = 0;
    this.#audio.muted = false;
    return this.#audio.play();
  }

  pause() {
    this.#audio.pause();
  }

  resume() {
    this.#audio.play();
  }

  back() {
    this.#audio.currentTime = Math.max(0, this.#audio.currentTime - 8);
  }

  /** Only some lines, from the first to the last. */
  clip(first, last) {
    this.#stopAt = this.#info.marks[last + 1] ?? this.#info.secs;
    this.#audio.currentTime = this.#info.marks[first];
    this.#audio.play()?.catch?.(nothing);
  }

  line(i) {
    this.clip(i, i);
  }

  /** How much has played, from 0 to 1. */
  at() {
    return this.#audio.currentTime / (this.#audio.duration || this.#info.secs);
  }

  stop() {
    this.#audio.pause();
    this.#stopAt = 0;
    this.#whenOver = nothing;
  }
}

/** One voice of the browser for each person, with different accents when there are enough. */
function castVoices(people) {
  const regions = shuffle([...new Set(voices.map(regionOf))]);
  const cast = regions.map((region) => voices.find((voice) => regionOf(voice) === region));
  return Object.fromEntries(people.map((person, i) => [person, cast[i % Math.max(1, cast.length)]]));
}

class BrowserVoices {
  #lines;
  #people;
  #cast = null;
  #current = 0;
  #turn = 0; // it changes every time that something else starts, so an old reading knows that it is over
  #whenOver = nothing;

  constructor({ lines, voices: people }) {
    this.#lines = lines;
    this.#people = Object.keys(people);
    this.real = false;
    this.accent = '';
  }

  #read(i, then) {
    this.#cast ??= castVoices(this.#people); // the voices of the browser can arrive late
    const [person, text] = this.#lines[i];
    const speech = new SpeechSynthesisUtterance(text);
    const voice = this.#cast[person];
    if (voice) speech.voice = voice;
    speech.lang = voice?.lang || 'en-GB';
    speech.pitch = person === 'B' ? 1.15 : 0.95;
    speech.rate = 0.97;
    speech.onend = then;
    speech.onerror = then;
    speechSynthesis.speak(speech);
  }

  #interrupt() {
    speechSynthesis.cancel();
    this.#turn++;
    return this.#turn;
  }

  #readFrom(first) {
    const turn = this.#interrupt();
    const step = (i) => {
      if (turn !== this.#turn) return;
      this.#current = i;
      if (i >= this.#lines.length) return this.#whenOver();
      this.#read(i, () => {
        if (turn === this.#turn) setTimeout(() => step(i + 1), PAUSE_BETWEEN_LINES);
      });
    };
    step(first);
  }

  unlock() {}

  async play(whenOver) {
    this.#whenOver = whenOver;
    this.#readFrom(0);
  }

  pause() {
    this.#interrupt();
  }

  resume() {
    this.#readFrom(this.#current);
  }

  back() {
    this.#readFrom(Math.max(0, this.#current - 1));
  }

  clip(first, last) {
    const turn = this.#interrupt();
    const step = (i) => {
      if (turn === this.#turn && i <= last) this.#read(i, () => step(i + 1));
    };
    step(first);
  }

  line(i) {
    this.clip(i, i);
  }

  at() {
    return this.#current / this.#lines.length;
  }

  stop() {
    this.#interrupt();
  }
}

/** Returns null if this device cannot play it in any way. */
export async function loadAudio(listening) {
  const info = state.audioIndex[listening.id];
  if (info && !state.isDemo) {
    try {
      const response = await githubFile(`00-System/audio/${listening.id}.mp3?v=${info.secs}`, { cache: 'force-cache' });
      return new RecordedAudio(await response.arrayBuffer(), info, listening.lines);
    } catch (error) {
      noteError(error); // the voices of the browser read it
    }
  }
  return canSpeak ? new BrowserVoices(listening) : null;
}
