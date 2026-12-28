// The weights of the app, calculated for the vault: the coach of the morning, the tutor and the tasks of GitHub read them.
//   node tools/weak-points.mjs VAULT [DAY]     prints the JSON
import { existsSync, readFileSync } from 'node:fs';
import { evidence, reasonOf, skillMap, tune } from '../src/agent/mastery.js';

const [vault, day = new Date().toISOString().slice(0, 10)] = process.argv.slice(2);
const path = (f) => `${vault}/00-System/${f}`;
const rows = (f) =>
  existsSync(path(f))
    ? readFileSync(path(f), 'utf8')
        .split('\n')
        .filter((l) => l.trim())
        .map((l) => JSON.parse(l))
    : [];
const english = (l) => l.filter((x) => (x.project || 'english') === 'english');
const goal = existsSync(path('goal.json')) ? JSON.parse(readFileSync(path('goal.json'), 'utf8')).band : 7;

const texts = Object.fromEntries(
  [...rows('listenings.jsonl'), ...rows('readings.jsonl')].map((t) => [t.id, { part: t.part, band: t.band }]),
);
const all = evidence({
  rows: english(rows('progress.jsonl')),
  marks: english(rows('sessions.jsonl')),
  wrote: rows('writing.jsonl'),
  texts,
});
const model = tune(all, { goal: goal || 7 });
const map = skillMap(all, { today: day, goal: goal || 7, model });
const pct = (x) => Math.round(x * 100);
const short = (x) => ({ ready: x.asked ? pct(x.ready) : null, answers: x.asked, days_ago: x.ago });
console.log(
  JSON.stringify(
    {
      date: day,
      goal: goal || 7,
      model: { ...model, error: +model.error.toFixed(3), usual: +model.usual.toFixed(3) },
      areas: map.map((x) => ({
        area: x.area,
        ...short(x),
        share_of_time: pct(x.share),
        why: reasonOf(x),
        parts: x.parts
          .filter((p) => p.asked)
          .slice(0, 8)
          .map((p) => ({ part: p.sub, ...short(p) })),
      })),
    },
    null,
    1,
  ),
);
