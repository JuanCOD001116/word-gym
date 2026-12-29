// The watchman: is there a problem that he has to know? GitHub has already written what to say, closed, with the name of its
// condition. Here the clock only looks if the condition is true.
import { github } from './github.js';

const DAY = 864e5;
const COLOMBIA = 5 * 36e5; // behind UTC, all the year
const KEY_WARNING = 14; // days

const since = (moment) => encodeURIComponent(`>=${new Date(moment).toISOString().slice(0, 19)}Z`);
const count = async (path, env) => (await (await github(path, env)).json()).total_count;

const PROBLEMS = {
  /** The day of Colombia began, and the work of the morning has not ended well. */
  async late(now, env) {
    const midnight = Math.floor((now - COLOMBIA) / DAY) * DAY + COLOMBIA;
    const runs = `actions/workflows/daily-words.yml/runs?status=success&per_page=1&created=${since(midnight)}`;
    return (await count(runs, env)) === 0;
  },
  /** A job that failed and still does. If it worked later, or if it was a trial in another branch, he has nothing to do. */
  async failed(now, env) {
    const path = `actions/runs?branch=main&status=completed&per_page=100&created=${since(now - DAY)}`;
    const { workflow_runs: runs } = await (await github(path, env)).json();
    const last = new Map(); // of each job. A cancelled one says nothing
    for (const run of runs.sort((a, b) => a.created_at.localeCompare(b.created_at))) {
      if (['success', 'failure', 'timed_out'].includes(run.conclusion)) last.set(run.workflow_id, run.conclusion);
    }
    return [...last.values()].some((conclusion) => conclusion !== 'success');
  },
  /** GitHub says in every answer when the key ends. */
  async key(now, env) {
    const { headers } = await github('actions/runs?per_page=1', env);
    const end = Date.parse((headers.get('github-authentication-token-expiration') || '').slice(0, 10));
    return end - now < KEY_WARNING * DAY; // without a date it never ends
  },
};

/** Which of these conditions are true. now: in milliseconds. */
export async function problemsOf(names, now, env) {
  const wanted = [...new Set(names)].filter((name) => Object.hasOwn(PROBLEMS, name));
  const answers = await Promise.all(wanted.map((name) => PROBLEMS[name](now, env)));
  return wanted.filter((_, i) => answers[i]);
}
