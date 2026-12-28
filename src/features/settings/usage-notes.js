// What he spends of Gemini, and if GitHub is still fast enough as his memory.
import { html } from '../../lib/html.js';
import { localStore } from '../../lib/local-store.js';
import { gemini } from '../../services/gemini.js';
import { usageOfToday } from '../../services/usage.js';
import { state } from '../../store/state.js';

export function limitNote() {
  const { ok, minute, stopped } = usageOfToday();
  const full = gemini.usage().stops.filter((stop) => stop[0] === gemini.usage().day && stop[2] === 'day' && stop[3]);
  const days = new Set(
    gemini
      .usage()
      .stops.filter((stop) => stop[2] === 'day')
      .map((stop) => stop[0]),
  ).size;
  return `Today: ${ok} ${ok === 1 ? 'question' : 'questions'} to Gemini on this device. ${stopped ? `You reached the free limit of the day${full.length ? ` (${full.map((stop) => `${stop[3]} for ${stop[1]}`).join(', ')})` : ''}.` : minute ? `It asked to wait a minute ${minute} ${minute === 1 ? 'time' : 'times'}.` : 'No limits reached.'}${days > 1 ? ` The limit of the day stopped you on ${days} days: if it happens often, a paid key is worth it.` : ''}`;
}

/** Is GitHub still enough as his memory? The time that the app needs to open says it, not a feeling. */
const SLOW_LOAD_MS = 6000;

export function speedNote() {
  const loads = localStore.get('opens', []);
  const answers = state.words.reduce((total, word) => total + word.history.length, 0);
  if (!loads.length || !answers) return '';
  const median = [...loads].sort((a, b) => a - b)[loads.length >> 1];
  return html`<h2>Your memory</h2>
    <p class="small soft">
      ${answers} answers saved in GitHub. The app opens in about ${(median / 1000).toFixed(1)} seconds on this device.
      ${median > SLOW_LOAD_MS && loads.length > 4 ? '<b>That is slow. If your connection is good, it is time to think about a database: tell Claude.</b>' : 'That is fine: there is no need for a database.'}
    </p>`;
}
