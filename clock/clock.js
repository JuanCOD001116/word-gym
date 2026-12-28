// The clock in the cloud: a Cloudflare Worker that wakes up every ten minutes. It posts the notifications of that moment and
// starts the work of GitHub that needs a fixed hour, because the schedule of GitHub can be hours late.
import { startWorkflow } from './github.js';
import { postMessages } from './messages.js';

/** What starts each day. The hours are UTC, and Colombia is always five hours behind. */
export const WORK = {
  '13:30': 'daily-words.yml', // 8:30 a.m. in Colombia: the day is ready before the message of 9:00
  '14:10': 'new-exercises.yml', // 9:10
};

const TEN_MINUTES = 6e5;

export default {
  async scheduled({ scheduledTime }, env) {
    const now = new Date(Math.round(scheduledTime / TEN_MINUTES) * TEN_MINUTES).toISOString().slice(0, 16);
    const work = WORK[now.slice(11)];
    const results = await Promise.allSettled([postMessages(`${now}Z`, env), work && startWorkflow(work, env)]);
    const problems = results.filter(({ reason }) => reason).map(({ reason }) => reason.message);
    if (results[0].value) console.log(`Messages posted: ${results[0].value}.`);
    if (problems.length) throw new Error(problems.join(' ')); // Cloudflare shows this moment in red
  },
};
