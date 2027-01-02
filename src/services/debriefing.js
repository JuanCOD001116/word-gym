// The report of the coach at the end of a practice: the numbers are already there, and the AI explains them.
import { team, canAskCoach } from './coach-team.js';
import { recordRound } from './outbox.js';
import { SAMPLE_DEBRIEF } from '../demo/samples.js';
import { today } from '../lib/dates.js';
import { newId } from '../lib/ids.js';
import { state } from '../store/state.js';

export const canDebrief = () => canAskCoach() && (state.isDemo || team.canDebrief());

/** What is kept of the calculation: enough to compare with it another day. */
const factsToKeep = ({ activity, results, criteria, mistakes }) => ({
  activity,
  results,
  criteria,
  mistakes: mistakes.map(({ kind, name, times, cost }) => ({ kind, name, times, cost })),
});

/** Writes the report and keeps it. It throws if nobody can write it now. */
export async function writeDebrief(facts) {
  const words = state.isDemo
    ? await new Promise((resolve) => setTimeout(() => resolve(SAMPLE_DEBRIEF(facts)), 900))
    : await team.debrief(facts);
  const report = { id: newId(), ...factsToKeep(facts), ...words };
  // it leaves with the next round, or when he leaves the app: alone it would be one more job for GitHub
  recordRound({ date: today(), round: 'report', answers: [], report });
  return report;
}
