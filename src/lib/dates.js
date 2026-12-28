// Days as text, "2026-12-27", always in the time of Colombia.

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());

export const addDays = (date, days) => {
  const result = new Date(`${date}T12:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
};

export const daysSince = (date) => Math.round((new Date(today()) - new Date(date)) / 864e5);

export const whenText = (date) => {
  const days = Math.round((new Date(date) - new Date(today())) / 864e5);
  return days <= 0
    ? 'today'
    : days === 1
      ? 'tomorrow'
      : days < 7
        ? `on ${new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long' })}`
        : `in ${days} days`;
};

// GitHub can be hours late with its morning task. If something should be decided already, opening the app wakes it up.
export const hourInColombia = () =>
  +new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota', hour: '2-digit', hour12: false }).format(new Date());

export const weekday = () => new Date(`${today()}T12:00:00Z`).getUTCDay();

export const mondayOf = (date) => addDays(date, -((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7));
