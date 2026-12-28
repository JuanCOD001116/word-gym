// The voices of the browser.
import { localStore } from '../lib/local-store.js';
import { state } from '../store/state.js';

export const canSpeak = 'speechSynthesis' in window;

export let voices = [];

const refreshVoices = () => {
  if (canSpeak) voices = speechSynthesis.getVoices().filter((voice) => /^en/i.test(voice.lang));
};

const ACCENT_NAMES = {
  US: 'American',
  GB: 'British',
  AU: 'Australian',
  IE: 'Irish',
  IN: 'Indian',
  ZA: 'South African',
  CA: 'Canadian',
  NZ: 'New Zealand',
  NG: 'Nigerian',
  KE: 'Kenyan',
  SG: 'Singaporean',
  PH: 'Filipino',
  HK: 'Hong Kong',
};

export const regionOf = (voice) => voice.lang.replace('_', '-').split('-')[1]?.toUpperCase() || 'US';

let lastSaid = '';

let lastVoice = null;

/** A different accent each time, like in the exam. The same text keeps its voice, to compare "Slowly". */
export function randomVoice(text) {
  if (text === lastSaid && lastVoice) return lastVoice;
  const regions = [...new Set(voices.map(regionOf))];
  if (!regions.length) return null;
  const region = regions[(Math.random() * regions.length) | 0];
  const voicesThere = voices.filter((voice) => regionOf(voice) === region);
  lastSaid = text;
  return (lastVoice = voicesThere[(Math.random() * voicesThere.length) | 0]);
}

// v='ipa': the accent of the symbols on the screen. Without v: any accent. Returns the name of the accent.
export function speak(text, rate = 1, voice) {
  if (!canSpeak) return '';
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const want = state.accent === 'us' ? 'en-US' : 'en-GB';
  voice = voice === 'ipa' ? voices.find((one) => one.lang.replace('_', '-') === want) : voice || randomVoice(text);
  utterance.lang = voice?.lang || want;
  if (voice) utterance.voice = voice;
  const name = ACCENT_NAMES[utterance.lang.replace('_', '-').split('-')[1]?.toUpperCase()] || '';
  utterance.rate = rate;
  speechSynthesis.speak(utterance);
  return name;
}

export const setAccent = (accent) => {
  state.accent = accent;
  localStore.set('ipa', accent);
  document.documentElement.dataset.accent = accent;
};

export const startVoices = () => {
  refreshVoices();
  if (canSpeak) speechSynthesis.onvoiceschanged = refreshVoices;
  document.documentElement.dataset.accent = state.accent;
};
