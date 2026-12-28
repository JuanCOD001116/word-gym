// Clocks and countdowns.

/** 75 → "1:15" */
export const minutesAndSeconds = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Counts down from the start of an activity. It never stops him: it only says that the time is up. */
export function startCountdown({ since, minutes, isRunning, show, whenOver = 'Time is up' }) {
  const tick = () => {
    if (!isRunning()) return;
    const left = minutes * 60 - Math.floor((Date.now() - since) / 1000);
    show(left >= 0 ? `${minutesAndSeconds(left)} left` : whenOver);
    setTimeout(tick, 1000);
  };
  tick();
}
