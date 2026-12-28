// What the clock asks GitHub. A problem that can pass alone is tried again, and a wrong or old key is not.

const TRIES = 3;
const PAUSE = 4000;

const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));
const canPass = (status) => status === 429 || status >= 500;

/** One request to the repository. It returns the answer, or it fails saying what happened. */
export async function github(path, { GITHUB_KEY, REPO, PAUSE_MS = PAUSE }, options = {}) {
  if (!GITHUB_KEY) throw new Error('The secret GITHUB_KEY is missing.');
  let problem = '';
  for (let turn = 1; turn <= TRIES; turn++) {
    const response = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
      ...options,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${GITHUB_KEY}`,
        'user-agent': 'word-gym-clock',
      },
    }).catch(() => null);
    // a file is in another place: GitHub sends the address, and the key does not have to go there
    if (response?.ok || response?.status === 302) return response;
    problem = response ? `GitHub answered ${response.status}` : 'GitHub did not answer';
    if (response && !canPass(response.status)) break;
    if (turn < TRIES) await wait(PAUSE_MS);
  }
  throw new Error(`${path.split('?')[0]}: ${problem}.`);
}

export const startWorkflow = (name, env) =>
  github(`actions/workflows/${name}/dispatches`, env, { method: 'POST', body: JSON.stringify({ ref: 'main' }) });
