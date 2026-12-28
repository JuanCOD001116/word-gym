// Which rounds are not in his progress yet. Each one has to count once, wherever it is.
import { state } from './state.js';

/** The new rounds, each one only once: the ones in the inbox, and the ones that this device has sent or still has. */
export function newRounds({ inbox, sessions }) {
  const added = new Set(sessions.map((session) => `${session.round}.json`)); // these are already in his progress
  const rounds = new Map([...inbox, ...state.sentRounds, ...state.outbox].map((round) => [round.name, round.data]));
  return [...rounds].filter(([name]) => !added.has(name)).map(([name, data]) => ({ name, data }));
}
