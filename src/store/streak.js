// The days in a row, the kilos and the level.
import { DAILY_ANSWERS, DAILY_MINUTES, kilosForLevel } from '../core/leveling.js';
import { runOfDays } from '../core/shields.js';
import { addDays, today } from '../lib/dates.js';
import { localStore } from '../lib/local-store.js';
import { state } from './state.js';

/**
 * One finished activity is enough, whatever it is. With the tutor, or with pieces of activities, ten answers or 15 minutes.
 * The same rule as in the vault.
 */
export function dayCounts(date) {
  const day = state.workByDay[date];
  return !!day && (day.finished > 0 || day.answers >= DAILY_ANSWERS || day.minutes >= DAILY_MINUTES);
}

const firstDay = () => Object.keys(state.workByDay).filter(dayCounts).sort().at(0) || today();
const runUntil = (day) => runOfDays(dayCounts, firstDay(), day);

/** The days in a row with his shields, and what he has done today. The day of today is never a reason to lose it. */
export function streak() {
  const { answers = 0, minutes = 0 } = state.workByDay[today()] || {};
  return { ...runUntil(today()), isDoneToday: dayCounts(today()), answers, minutes };
}

/** The day of the last thing that he finished. After midnight it can be yesterday. */
const lastDay = () => state.lastDay || today();

/** The days in a row, if the last activity has just made its day count. If not, 0. */
export function newStreakDays() {
  const day = lastDay();
  if (!dayCounts(day) || localStore.get('party', '') >= day) return 0;
  localStore.set('party', day);
  return runUntil(day).days;
}

export function streakText(days) {
  const count = days === 1 ? 'Your streak starts now: 1 day.' : `${days} days in a row.`;
  return lastDay() < today() ? `You started before midnight, so yesterday counts. ${count}` : `Today counts. ${count}`;
}

const NEWS_DAYS = 7; // older than this, it is not news

/** What happened to the streak while he was not here: { kind: "shield" or "lost", day, days, shields }, or null. */
export function streakNews() {
  const { covered, lost, days, shields } = streak();
  const shield = covered.at(-1) || '';
  const day = [shield, lost?.day || ''].sort().at(-1);
  if (!day || day <= localStore.get('streakTold', '') || day < addDays(today(), -NEWS_DAYS)) return null;
  return day === shield ? { kind: 'shield', day, days, shields } : { kind: 'lost', day, days: lost.days, shields };
}

export const streakNewsRead = ({ day }) => localStore.set('streakTold', day);

export const totalKilos = () => Object.values(state.workByDay).reduce((sum, day) => sum + day.kilos, 0);

export const currentLevel = (kilos = totalKilos()) => {
  let level = 1;
  while (kilosForLevel(level + 1) <= kilos) level++;
  return level;
};
