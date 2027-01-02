// The reports at the end of each practice. Each one is calculated with everything before it, and then it is part of that.
import { debriefFacts } from '../core/debrief-facts.js';
import { addDays, today } from '../lib/dates.js';
import { state } from './state.js';

/** What a practice means, before it is added to his progress. null if there is nothing to say. */
export const factsBefore = (practice) =>
  debriefFacts(
    practice,
    { sessions: state.sessions, cards: state.feedback, attempts: state.attempts, reports: state.reports },
    { today: today(), goal: state.goal?.band },
  );

/** round.report: { id, activity, results, mistakes, opening, costly, valuable, ... } */
export function addReport({ date, report }) {
  if (report && !state.reports.some((known) => known.id === report.id)) state.reports.push({ ...report, date });
}

export const newestReports = (most) => state.reports.slice(-most).toReversed();

/** How many times each kind of mistake is in the reports of these last days: what the week has in common. */
export function repeatedIn(days) {
  const from = addDays(today(), -days + 1);
  const counts = {};
  for (const { date, mistakes = [] } of state.reports) {
    if (date < from) continue;
    for (const { kind, name, times } of mistakes) {
      const count = (counts[kind] ??= { name, times: 0, practices: 0 });
      count.times += times;
      count.practices++;
    }
  }
  return Object.values(counts)
    .filter((count) => count.practices > 1)
    .sort((a, b) => b.practices - a.practices || b.times - a.times);
}

export function lastReportForTheCoach() {
  const report = state.reports.at(-1);
  if (!report) return null;
  const { date, activity, results, opening, compared, remember, costly = [] } = report;
  return {
    ...{ date, activity, results, opening, compared, remember },
    what_cost_most: costly.map(({ said, better }) => `"${said}" > "${better}"`),
  };
}
