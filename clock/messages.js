// The notifications of each hour. GitHub leaves the ones of the next days closed and signed (progress.py messages), and here
// each one is only posted at its moment. The clock cannot read them, and it does not know who receives them.
import { github } from './github.js';
import { firstFileOf } from './unzip.js';
import { problemsOf } from './watch.js';

const GONE = [404, 410]; // that phone turned them off

/** The last ones that GitHub prepared. */
async function envelopes(env) {
  const list = await (await github('actions/artifacts?name=messages&per_page=20', env)).json();
  const [last] = list.artifacts
    .filter((artifact) => !artifact.expired)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (!last) return [];
  let file = await github(`actions/artifacts/${last.id}/zip`, env, { redirect: 'manual' });
  if (file.status === 302) file = await fetch(file.headers.get('location'));
  if (!file.ok) throw new Error(`The messages could not be downloaded: ${file.status}.`);
  return JSON.parse(await firstFileOf(await file.arrayBuffer()));
}

const bytesOf = (text) => Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));

async function post({ to, headers, body }) {
  const response = await fetch(to, { method: 'POST', headers, body: bytesOf(body) }).catch(() => null);
  return response?.status || 0;
}

/** The messages of now. The ones with a condition ("when") only go out if it is true. */
async function messagesOf(now, env) {
  const all = (await envelopes(env)).filter(({ at }) => at === now);
  const conditions = all.map(({ when }) => when).filter(Boolean);
  const problems = conditions.length ? await problemsOf(conditions, Date.parse(now), env) : [];
  return all.filter(({ when }) => !when || problems.includes(when));
}

/** now: "2026-12-29T14:00Z". Returns how many arrived. */
export async function postMessages(now, env) {
  const mine = await messagesOf(now, env);
  const results = await Promise.all(mine.map(post));
  const failed = results.filter((status) => (status < 200 || status > 299) && !GONE.includes(status));
  if (failed.length) throw new Error(`${failed.length} of ${mine.length} messages did not go out: ${failed}.`);
  return mine.length;
}
