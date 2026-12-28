// The days in a row, with the shields that he wins. The vault has the same rules in domain/sessions.py (run_of_days),
// and both have the same table of examples in their tests.
import { addDays } from '../lib/dates.js';

export const DAYS_FOR_A_SHIELD = 5;
export const MOST_SHIELDS = 2;

/**
 * Every five days that count win a shield. If one day he does not study, a shield covers it and the streak goes on.
 * covered: the days that a shield saved. lost: the last streak that ended, { day, days }.
 * @param {(day: string) => boolean} counts
 * @param {string} first the first day that counts
 */
export function runOfDays(counts, first, today) {
  const run = { days: 0, shields: 0, towards: 0, covered: [], lost: null };
  for (let day = first; day <= today; day = addDays(day, 1)) {
    if (counts(day)) {
      run.days++;
      run.towards++;
      if (run.towards === DAYS_FOR_A_SHIELD) {
        run.shields = Math.min(MOST_SHIELDS, run.shields + 1);
        run.towards = 0;
      }
    } else if (day < today && run.days) {
      if (run.shields) {
        run.shields--;
        run.covered.push(day);
      } else {
        run.lost = { day, days: run.days };
        run.days = 0;
      }
    }
  }
  return run;
}
