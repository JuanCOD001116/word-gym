// What leaves this device: one new file for each round, so two devices never write on each other.
import { today } from '../lib/dates.js';
import { localStore } from '../lib/local-store.js';
import { toBase64 } from '../lib/text.js';
import { quietReminders } from './day-done.js';
import { takeErrors } from './error-log.js';
import { gemini } from './gemini.js';
import { explainGithubError, githubFile } from './github.js';
import { addSentRound } from './offline-copy.js';
import { usageOfToday } from './usage.js';
import { activityDay, snapshot } from '../store/activity.js';
import { applyRound } from '../store/apply-round.js';
import { takeStars } from '../store/favourites.js';
import { takeAnswers } from '../store/learner.js';
import { factsBefore } from '../store/reports.js';
import { state } from '../store/state.js';
import { dayCounts } from '../store/streak.js';

// Rounds he left half done. They live in his repository, so any device can continue them.
export const PAUSED_FILE = '00-System/app-paused.json';
/** One file for each round, until GitHub adds it to his progress. */
export const INBOX = '00-System/app-inbox';

let pausedQueue = Promise.resolve();

export function savePausedRounds(list, send) {
  if (state.isDemo) {
    state.pausedRounds = { at: 0, list };
    return;
  }
  state.pausedRounds = { at: Date.now(), list: list.slice(0, 4) };
  localStore.set('paused', state.pausedRounds);
  if (send) syncPausedRounds();
}

export function syncPausedRounds() {
  return (pausedQueue = pausedQueue
    .then(async () => {
      if (
        state.isDemo ||
        !state.connection ||
        !state.pausedRounds.at ||
        state.pausedRounds.at === localStore.get('pausedAt', 0)
      ) {
        return;
      }
      const now = state.pausedRounds;
      let sha;
      try {
        sha = (await (await githubFile(PAUSED_FILE, { accept: 'application/vnd.github+json' })).json()).sha;
      } catch (error) {
        if (error.status !== 404) throw error;
      }
      await githubFile(PAUSED_FILE, {
        method: 'PUT',
        accept: 'application/vnd.github+json',
        body: JSON.stringify({
          message: 'App: rounds to continue',
          content: toBase64(now),
          branch: 'main',
          ...(sha ? { sha } : {}),
        }),
      });
      localStore.set('pausedAt', now.at);
    })
    .catch(() => {}));
}

/** Sends every round that is still on this device. */
export async function sendOutbox() {
  for (const upload of [...state.outbox]) {
    const body = JSON.stringify({ message: 'App round', content: toBase64(upload.data), branch: 'main' });
    try {
      await githubFile(`${INBOX}/${upload.name}`, {
        method: 'PUT',
        body,
        accept: 'application/vnd.github+json',
      });
    } catch (error) {
      if (error.status !== 422) throw error;
    } // 422: that file already exists, so it was saved
    state.sentRounds.push(upload);
    await addSentRound(state.connection.repo, INBOX, upload.name, upload.data);
    state.outbox = state.outbox.filter((one) => one !== upload);
    localStore.set('unsaved', state.outbox);
  }
}

export function queueRound(data) {
  if (state.isDemo) return;
  const errors = takeErrors();
  if (errors.length) data.errors = errors;
  if (state.geminiKey && gemini.asked()) data.usage = usageOfToday();
  if (Object.keys(state.seenUnsaved).length) {
    data.seen = { ...data.seen, ...state.seenUnsaved };
    state.seenUnsaved = {};
    localStore.del('seenOut');
  }
  const stars = takeStars();
  if (stars) data.stars = stars;
  const answers = takeAnswers();
  if (answers.length) data.answer_diary = answers;
  const name = `${new Date().toISOString().replace(/\D/g, '').slice(0, 17)}-${Math.random().toString(36).slice(2, 6)}`;
  state.outbox.push({ name: `${name}.json`, data });
  localStore.set('unsaved', state.outbox);
}

/** When he leaves the app: his stars, all together, and the last report. So each one is not a job for GitHub. */
export function sendTheRest() {
  if (state.isDemo || !state.connection) return;
  if (Object.keys(state.starsUnsaved).length) queueRound({ date: today(), round: 'favourites', answers: [] });
  if (!state.outbox.length) return;
  sendOutbox().catch(() => {}); // it stays on this device and goes later
}

// Only on this device, in case he closes the page.
export function autosave(next) {
  if (!state.activity || state.activity.practice) return;
  const round = snapshot();
  round.i += next;
  savePausedRounds([round, ...state.pausedRounds.list.filter((one) => one.id !== round.id)]);
}

export async function saveAndReport(el) {
  if (state.isDemo) {
    el.textContent = 'This is the demo, so nothing was saved.';
    return;
  }
  try {
    await sendOutbox();
    el.textContent = 'Saved. My progress updates in about a minute.';
  } catch (error) {
    el.className = 'err';
    el.textContent = `Not saved yet. ${explainGithubError(
      error,
    )} Your answers are safe on this device and I will try again when you open the app.`;
  }
}

/** Something he has just finished: it goes to his repository, and the progress on the screen changes now. */
export function recordRound(data) {
  queueRound(data);
  applyRound(data);
  state.lastDay = data.date;
  if (!state.isDemo && dayCounts(data.date)) quietReminders(data.date);
}

/** Returns what it means next to everything before it, for his report (or null).
 * An activity that he has done until the end. It is of the day when he started it, and it is enough for that day. */
export function recordActivity(data, startedAt) {
  const facts = factsBefore(data);
  recordRound({ ...data, date: activityDay(startedAt), finished: true });
  return facts;
}
