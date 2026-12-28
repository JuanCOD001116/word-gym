// What fails inside the app is written down, so it can be repaired without him having to explain it.
// It goes to his repository with the next round. What he wrote never goes: core/error-text.js leaves it out.
import { cleanMessage, isMistakeOfTheApp, placeOf } from '../core/error-text.js';
import { today } from '../lib/dates.js';
import { $ } from '../lib/dom.js';
import { localStore } from '../lib/local-store.js';
import { state } from '../store/state.js';

/** The build writes here a number that changes with the program, to know which version failed. */
export const VERSION = '__VERSION__';

const KEPT = 12; // different errors on this device

const read = () => localStore.get('errors', []);
const save = (errors) => localStore.set('errors', errors.slice(-KEPT));

const screenName = () => (state.activity ? $('#title').textContent : state.tab);

/** For what somebody catches: the app goes on, and the error does not get lost. */
export function noteError(error) {
  console.error(error);
  if (state.isDemo || !isMistakeOfTheApp(error)) return;
  const message = cleanMessage(error);
  const screen = screenName();
  const errors = read();
  const old = errors.find((one) => one.message === message && one.screen === screen);
  const times = (old?.times || 0) + 1; // since the last time that it was sent
  const latest = { message, screen, place: placeOf(error), version: VERSION, date: today(), times };
  save([...errors.filter((one) => one !== old), latest]);
}

/** For what nobody catches. */
export function listenToErrors() {
  addEventListener('error', (event) => event.message && noteError(event.error || event.message));
  addEventListener('unhandledrejection', (event) => noteError(event.reason));
}

/** The ones that GitHub does not have yet. They are sent once. */
export function takeErrors() {
  const errors = read();
  const news = errors.filter((one) => one.times);
  if (news.length) save(errors.map((one) => ({ ...one, times: 0 })));
  return news.map(({ message, screen, place, version, times }) => ({ message, screen, place, version, times }));
}

export const errorsOfDevice = () => read().toReversed();
