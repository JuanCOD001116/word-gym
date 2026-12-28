// The day that an activity belongs to. What he starts before midnight is of that day, even if he finishes after it.
import { addDays, dayOf, minuteOfDay } from '../lib/dates.js';

/** Until 1 a.m. Longer than that, it is something that he left open. */
export const MINUTES_AFTER_MIDNIGHT = 60;

/** Both moments in milliseconds. */
export function studyDay(startedAt, finishedAt) {
  const start = dayOf(startedAt);
  const end = dayOf(finishedAt);
  const isInTime = addDays(start, 1) === end && minuteOfDay(finishedAt) < MINUTES_AFTER_MIDNIGHT;
  return isInTime ? start : end;
}
