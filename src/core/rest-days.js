// The days in a row, with the rest days that he wins. The vault has the same rules in domain/sessions.py (run_of_days),
// and both have the same table of examples in their tests.
import { addDays } from '../lib/dates.js';

export const DAYS_FOR_A_REST = 5;
export const MOST_RESTS = 2;

/**
 * Every five days that count win a rest day. If one day he does not study, a rest day covers it and the streak goes on.
 * @param {(day: string) => boolean} counts
 * @param {string} first the first day that counts
 */
export function runOfDays(counts, first, today) {
  const run = { days: 0, rests: 0, towards: 0, covered: [] };
  for (let day = first; day <= today; day = addDays(day, 1)) {
    if (counts(day)) {
      run.days++;
      run.towards++;
      if (run.towards === DAYS_FOR_A_REST) {
        run.rests = Math.min(MOST_RESTS, run.rests + 1);
        run.towards = 0;
      }
    } else if (day < today) {
      if (run.days && run.rests) {
        run.rests--;
        run.covered.push(day);
      } else run.days = 0;
    }
  }
  return run;
}
