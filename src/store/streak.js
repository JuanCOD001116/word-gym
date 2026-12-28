// The days in a row, the kilos and the level.
import { DAILY_ANSWERS, DAILY_MINUTES, kilosForLevel } from '../core/leveling.js';
import { runOfDays } from '../core/rest-days.js';
import { today } from '../lib/dates.js';
import { localStore } from '../lib/local-store.js';
import { state } from './state.js';

/** Ten answers or 15 minutes, adding the app and the tutor. The same rule as in the vault. */
export function dayCounts(date) {
  const day = state.workByDay[date];
  return !!day && (day.answers >= DAILY_ANSWERS || day.minutes >= DAILY_MINUTES);
}

const firstDay = () => Object.keys(state.workByDay).filter(dayCounts).sort().at(0) || today();

/** The days in a row with his rest days, and what he has done today. The day of today is never a reason to lose it. */
export function streak() {
  const { answers = 0, minutes = 0 } = state.workByDay[today()] || {};
  return { ...runOfDays(dayCounts, firstDay(), today()), isDoneToday: dayCounts(today()), answers, minutes };
}

export const newStreakDays = () => {
  const { days, isDoneToday } = streak();
  if (!isDoneToday || localStore.get('party', '').startsWith(today())) return 0;
  localStore.set('party', today());
  return days;
};

export const totalKilos = () => Object.values(state.workByDay).reduce((sum, day) => sum + day.kilos, 0);

export const currentLevel = (kilos = totalKilos()) => {
  let level = 1;
  while (kilosForLevel(level + 1) <= kilos) level++;
  return level;
};
