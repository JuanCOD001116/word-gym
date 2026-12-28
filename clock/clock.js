// The clock in the cloud: a Cloudflare Worker that starts the reminders at the exact minute.
// GitHub does the work, but its own schedule starts hours late. A start asked from outside runs at once.

/** What starts at each moment. The hours are UTC, and Colombia is always five hours behind. */
export const TASKS = {
  '40 13 * * *': 'daily-words.yml', // 8:40 a.m. in Colombia
  '50 23 * * *': 'evening-reminder.yml', // 6:50 p.m.
};

const TRIES = 3;
const PAUSE = 5000;

const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));
/** A problem that can pass alone. A wrong or old key does not. */
const canPass = (status) => status === 429 || status >= 500;

const askGithub = (workflow, { GITHUB_KEY, REPO }) =>
  fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${workflow}/dispatches`, {
    method: 'POST',
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${GITHUB_KEY}`,
      'user-agent': 'word-gym-clock',
    },
    body: JSON.stringify({ ref: 'main' }),
  });

/** Starts a workflow. If it cannot, it fails, so Cloudflare shows that moment in red. */
export async function start(workflow, env, pause = PAUSE) {
  if (!env.GITHUB_KEY) throw new Error('The secret GITHUB_KEY is missing.');
  let problem = '';
  for (let turn = 1; turn <= TRIES; turn++) {
    const response = await askGithub(workflow, env).catch(() => null);
    if (response?.ok) return;
    problem = response ? `GitHub answered ${response.status}` : 'GitHub did not answer';
    if (response && !canPass(response.status)) break;
    if (turn < TRIES) await wait(pause);
  }
  throw new Error(`${workflow} did not start. ${problem}.`);
}

export default {
  async scheduled({ cron }, env) {
    const workflow = TASKS[cron];
    if (!workflow) throw new Error(`Nothing is planned for "${cron}".`);
    await start(workflow, env);
  },
};
