// The model that learns how he learns: it guesses if he will get a question right, before he answers it.
// It is a logistic regression, trained with his own answers. Arithmetic only: no AI, no page, no network.
//
//   signalsOf   what was known just before an answer. It is saved as it is, so a future model can use it in another way
//   train       finds the weights. vectorOf says how each signal enters
//   judge       trains with the first answers and guesses the last ones, which it has not seen. The model only works in the
//               app ("live") if there are enough answers and it guesses better than the plain rule that the app uses without it
//
// docs/decisions/0010-a-model-that-earns-its-place.md says why.

const ENOUGH_ANSWERS = 300;
const ENOUGH_TO_TEST = 80;
const TEST_SHARE = 0.3;
const BETTER_BY = 0.02; // 2% less error than the plain rule
const USUAL = 0.7; // how much people get right before we know anything about them
const TRUST = 4;
const LAST_OF_TOPIC = 12;
const LAST_OF_ALL = 20;

const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const SCORE = { right: 1, unsure: 0.4, wrong: 0 };
const REMEMBERING = ['recall', 'use'];

const clamp = (value, min = 0.02, max = 0.98) => Math.min(max, Math.max(min, value));
const daysBetween = (from, to) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 864e5));
const sum = (list) => list.reduce((total, value) => total + value, 0);
const sigmoid = (value) => 1 / (1 + Math.exp(-value));

// ---------- what is known before an answer ----------

const scoresOf = (entries) => entries.map(([, result]) => SCORE[result]);
const oldFirst = (one, other) => (one[0] < other[0] ? -1 : one[0] > other[0] ? 1 : 0);

/**
 * @param {object} word     with its history: [[date, result, , mode]]
 * @param {object} question mode (recall, recognise, use, taught) and level, from 1 to 4
 * @param {object[]} words  all his words, to know how he is doing in this topic and in general
 */
export function signalsOf(word, { mode, level = 2 }, words, date) {
  const mine = word.history || [];
  const scores = scoresOf(mine);
  const last = mine.at(-1);
  const others = words.filter((other) => other !== word);
  const ofTopic = others.filter((other) => (other.topic || 'other') === (word.topic || 'other'));
  const recent = (list, most) =>
    scoresOf(
      list
        .flatMap((other) => other.history || [])
        .sort(oldFirst)
        .slice(-most),
    );
  const topic = recent(ofTopic, LAST_OF_TOPIC);
  const all = recent(others, LAST_OF_ALL);
  return {
    right: scores.filter((score) => score === 1).length,
    wrong: scores.filter((score) => score < 1).length,
    last: last ? SCORE[last[1]] : null,
    days: last ? daysBetween(last[0], date) : null,
    cefr: Math.max(0, CEFR.indexOf(word.cefr || 'B2')),
    hard: level,
    alone: REMEMBERING.includes(mode) ? 1 : 0,
    topic: [Math.round(sum(topic) * 10) / 10, topic.length],
    all: [Math.round(sum(all) * 10) / 10, all.length],
  };
}

/** A share with a little of what is usual, so three answers never decide anything. */
const share = ([good, count], prior) => (good + TRUST * prior) / (count + TRUST);

/** How each signal enters the model, all of them near 0 and 1, so their weights can be compared. */
export const INPUTS = {
  always: () => 1,
  'times right': ({ right }) => Math.log1p(right) / 2,
  'times wrong': ({ wrong }) => Math.log1p(wrong) / 2,
  'last one right': ({ last }) => last ?? 0,
  'never asked': ({ last }) => (last === null ? 1 : 0),
  'days without it': ({ days }) => Math.log1p(days ?? 0) / 4,
  'level of the word': ({ cefr }) => (cefr - 2) / 3,
  'hard question': ({ hard }) => (hard - 2) / 2,
  'without options': ({ alone }) => alone,
  'his topic': ({ topic }) => share(topic, USUAL),
  'his last answers': ({ all }) => share(all, USUAL),
};

export const vectorOf = (signals) => Object.values(INPUTS).map((input) => input(signals));

// ---------- the two ways of guessing ----------

/** Without a model: how he did with this word, and if it is new, how he does in its topic. */
export const plainGuess = ({ right, wrong, topic, all }) =>
  clamp(share([right, right + wrong], share(topic, share(all, USUAL))));

/** From 0 to 1, how probable it is that he gets it right. */
export const guess = (weights, signals) => clamp(sigmoid(sum(vectorOf(signals).map((value, i) => value * weights[i]))));

// ---------- training ----------

/** rows: [{ date, result, was: signals }]. The weights stay small unless the answers insist, so few data never exaggerate. */
export function train(rows, { steps = 600, speed = 0.6, calm = 0.02 } = {}) {
  const inputs = rows.map((row) => vectorOf(row.was));
  const goals = rows.map((row) => SCORE[row.result]);
  const weights = Object.keys(INPUTS).map(() => 0);
  for (let step = 0; step < steps; step++) {
    const slope = weights.map(() => 0);
    inputs.forEach((values, n) => {
      const error = sigmoid(sum(values.map((value, i) => value * weights[i]))) - goals[n];
      values.forEach((value, i) => {
        slope[i] += error * value;
      });
    });
    weights.forEach((weight, i) => {
      weights[i] = weight - speed * (slope[i] / rows.length + (i ? calm * weight : 0));
    });
  }
  return weights;
}

/** How wrong the guesses are (log loss: less is better). */
function errorOf(rows, guessOf) {
  const loss = rows.map(({ result, was }) => {
    const chance = guessOf(was);
    const score = SCORE[result];
    return -(score * Math.log(chance) + (1 - score) * Math.log(1 - chance));
  });
  return loss.length ? sum(loss) / loss.length : 0;
}

/**
 * The exam of the model. It learns with the oldest answers, and it is measured with the newest ones.
 * @returns {{answers, needed, tested, error, plain, live, weights}} plain: the error of the rule without a model
 */
export function judge(rows) {
  const sorted = rows.toSorted((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  // a whole day is on one side: with half of it in the training, the exam would be easier than real life
  const border = sorted[Math.floor(sorted.length * (1 - TEST_SHARE))]?.date;
  const before = sorted.filter((row) => row.date < border);
  const after = sorted.filter((row) => row.date >= border);
  const out = { answers: rows.length, needed: ENOUGH_ANSWERS, tested: 0, error: null, plain: null, live: false };
  if (!before.length || !after.length) return { ...out, weights: null };
  const weights = train(before);
  out.tested = after.length;
  out.error = errorOf(after, (was) => guess(weights, was));
  out.plain = errorOf(after, plainGuess);
  out.live = rows.length >= ENOUGH_ANSWERS && after.length >= ENOUGH_TO_TEST && out.error < out.plain * (1 - BETTER_BY);
  return { ...out, weights: train(sorted) };
}

/**
 * The answers from before there was a diary: each one is asked again to the history, as if it were that day.
 * @param {string} until  the first day of the diary. From there, the diary knows more
 */
export function replay(words, until = '9999') {
  const rows = [];
  for (const word of words) {
    (word.history || []).forEach(([date, result, , mode], i) => {
      if (date >= until || mode === 'taught' || !(result in SCORE)) return;
      const past = (other) => ({ ...other, history: (other.history || []).filter(([day]) => day < date) });
      const before = { ...word, history: word.history.slice(0, i) };
      const was = signalsOf(before, { mode }, words.filter((other) => other !== word).map(past), date);
      rows.push({ date, result, was });
    });
  }
  return rows;
}
