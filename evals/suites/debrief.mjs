// Does the report tell the truth of the numbers, with his own words, like somebody who knows him?
import { debriefRequest, numberedMistakes, readDebrief } from '../../src/agent/debrief.js';

const numbersIn = (text) => text.match(/\d+(?:\.\d+)?/g) || [];

export async function examineDebrief({ cases, team, book, run, check, has }) {
  for (const { name, facts, ...want } of cases) {
    await run('report', name, async () => {
      const { text: coachText, contract } = book;
      const raw = await team.ask('debriefer', { ...debriefRequest({ coachText, contract, facts }), ms: 45_000 });
      const report = readDebrief(raw, facts, contract);
      const all = [raw.opening, raw.compared, raw.remember, ...raw.costly.map((one) => one.why)].join(' ');
      const given = new Set(numbersIn(JSON.stringify(facts)));
      const invented = numbersIn(all).filter((number) => !given.has(number));
      const quotes = raw.valuable.map((one) => one.quote);
      return [
        check([
          [`it starts with: ${report.opening}`, has(report.opening, want.opening)],
          [`it invents numbers: ${invented}`, !invented.length],
          [`quotes that cannot be used: ${quotes}`, report.valuable.length === quotes.length],
          ['it does not say what costs most', report.costly.length || !numberedMistakes(facts).length],
          ['nothing to do now', report.plan.length],
          ['nothing to remember', report.remember],
          ...(want.compared ? [['it does not compare', has(report.compared, want.compared)]] : []),
          ...(want.aspect
            ? [[`it forgets ${want.aspect}`, report.aspects.some((one) => one.name === want.aspect)]]
            : []),
          ...(want.valuable ? [[`it does not see its value: ${quotes}`, has(quotes.join(' '), want.valuable)]] : []),
          ...(want.silent ? [[`it praises what does not exist: ${quotes}`, !quotes.length]] : []),
        ]),
        `${report.opening} · ${report.costly.map((one) => `${one.said}: ${one.why}`).join(' · ')} · ${quotes.join(' / ')} · ${report.compared} · ${report.remember}`,
      ];
    });
  }
}
