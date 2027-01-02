// What repeats in what he says, and the model that learns from his answers, calculated for the vault.
//   node tools/patterns.mjs VAULT [DAY]     prints the JSON
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { habitsOf, paceOf } from '../src/agent/habits.js';
import { INPUTS, judge, replay } from '../src/agent/learner.js';

const LAST_DAYS = 14;

const [vault, day = new Date().toISOString().slice(0, 10)] = process.argv.slice(2);
const system = `${vault}/00-System`;
const rows = (path) =>
  existsSync(path)
    ? readFileSync(path, 'utf8')
        .split('\n')
        .filter((line) => line.trim())
        .map((line) => JSON.parse(line))
    : [];
/** A folder with one file for each month. */
const months = (folder) =>
  existsSync(`${system}/${folder}`)
    ? readdirSync(`${system}/${folder}`)
        .filter((name) => name.endsWith('.jsonl'))
        .sort()
        .flatMap((name) => rows(`${system}/${folder}/${name}`))
    : [];

const cards = months('feedback').filter((card) => card.date <= day);
const since = new Date(Date.parse(day) - (LAST_DAYS - 1) * 864e5).toISOString().slice(0, 10);

const diary = months('answers').filter((answer) => answer.date <= day);
const words = rows(`${system}/progress.jsonl`).filter((word) => word.project === 'english');
const model = judge([...replay(words, diary[0]?.date), ...diary]);

const round = (value, digits) => (value === null ? null : Number(value.toFixed(digits)));

console.log(
  JSON.stringify({
    habits: { cards: cards.length, pace: paceOf(cards, since), habits: habitsOf(cards) },
    model: {
      ...model,
      error: round(model.error, 3),
      plain: round(model.plain, 3),
      // with its name, so anybody can read what the model thinks
      inputs:
        model.weights && Object.fromEntries(Object.keys(INPUTS).map((name, i) => [name, round(model.weights[i], 2)])),
      weights: model.weights?.map((weight) => round(weight, 4)) ?? null,
    },
  }),
);
