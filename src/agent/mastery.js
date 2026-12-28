// How well he knows each thing, and what he should do next. Arithmetic only: no AI, no page, no network.
//
// Each answer is one piece of evidence. For each area (listening, grammar...) and each part of it (part 3, conditionals...):
//   mean     Beta-Bernoulli: the right answers over all of them, plus a small prior, so three answers never decide anything
//   memory   each answer loses half of its weight in HALF_LIFE days: what he did yesterday says more than what he did in August
//   doubt    from 1 (nothing measured) to 0. What nobody has measured goes up, because it can hide something
//   ready    from 0 to 1, where 1 is his goal: band 7 in the four skills, 85% in words and grammar
//   priority importance × (distance to the goal + doubt), lower for a while after he trains it, so one weakness does not eat the week
export const HALF_LIFE = 45;
const PRIOR = 4;
const DOUBT = 0.4;
const TIRED = 0.55;
export const TARGET = 0.85;
const UNKNOWN = 0.5;

/** The areas, with how much each one counts for the exam. */
const AREAS = {
  listening: 1,
  reading: 1,
  writing: 1,
  speaking: 1,
  grammar: 0.75,
  words: 0.75,
  sentences: 0.65,
  sounds: 0.55,
};
const EXAM = ['listening', 'reading', 'writing', 'speaking'];

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const days = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
const logit = (share) => Math.log(share / (1 - share));
const sigmoid = (value) => 1 / (1 + Math.exp(-value));

// Right answers of 40, and their band: the usual tables, joined with straight lines.
const BANDS = {
  listening: [
    [0, 1],
    [6, 3.5],
    [10, 4],
    [13, 4.5],
    [16, 5],
    [18, 5.5],
    [23, 6],
    [26, 6.5],
    [30, 7],
    [32, 7.5],
    [35, 8],
    [37, 8.5],
    [40, 9],
  ],
  reading: [
    [0, 1],
    [8, 3.5],
    [10, 4],
    [13, 4.5],
    [15, 5],
    [19, 5.5],
    [23, 6],
    [27, 6.5],
    [30, 7],
    [33, 7.5],
    [35, 8],
    [37, 8.5],
    [40, 9],
  ],
};
export function bandOf(area, share) {
  const marksOf40 = share * 40;
  const table = BANDS[area];
  const i = Math.max(
    1,
    table.findIndex(([limit]) => limit >= marksOf40),
  );
  const [lowMarks, lowBand] = table[i - 1];
  const [highMarks, highBand] = table[i];
  return lowBand + ((highBand - lowBand) * (marksOf40 - lowMarks)) / (highMarks - lowMarks);
}
/** The band of one of the four skills. */
export const bandOfArea = (area, mean) => (BANDS[area] ? bandOf(area, mean) : mean * 9);

/** From the mean of an area to how near his goal is: 0 is far, 1 is there. */
export function readiness(area, mean, goal = 7) {
  if (area === 'listening' || area === 'reading') return clamp((bandOf(area, mean) - 3) / (goal - 3));
  if (area === 'writing' || area === 'speaking') return clamp((mean * 9 - 3) / (goal - 3));
  return clamp(mean / TARGET);
}
const startOf = (area, goal) => {
  const band = 3 + UNKNOWN * (goal - 3);
  return BANDS[area] ? shareOf(area, band) : EXAM.includes(area) ? band / 9 : UNKNOWN * TARGET + 0.2;
};

/** A right answer in a hard text shows more than in an easy one. */
const fair = (share, band) => (band ? sigmoid(logit(clamp(share, 0.03, 0.97)) + (band - 6.5) * 0.5) : share);

const isGrammar = (word) => word.type === 'grammar' || word.type === 'connector';
const SKILL = {
  listening: 'listening',
  reading: 'reading',
  writing: 'writing',
  speaking: 'speaking',
  pronunciation: 'sounds',
};

const REMEMBERING = ['recall', 'use']; // choosing the answer proves less than remembering it

function shareOfAnswer(result, mode) {
  if (result === 'right') return REMEMBERING.includes(mode) ? 1 : 0.85;
  return result === 'unsure' ? 0.4 : 0;
}

/** Each answer about a word counts for its area and for its topic. */
function evidenceOfWord(word) {
  const area = isGrammar(word) ? 'grammar' : 'words';
  return (word.history || []).flatMap(([date, result, , mode]) => {
    const answer = { area, date, share: shareOfAnswer(result, mode), n: mode === 'taught' ? 0.3 : 1 }; // just after the lesson it proves little
    return [
      { ...answer, sub: null },
      { ...answer, sub: word.topic || 'other' },
    ];
  });
}

/** The mark of a whole practice or exam: a band, or right answers of a total. */
function evidenceOfMark({ date, topic = '', skill, band, correct, total, skills }, text, isMini) {
  const out = [];
  if (total && /capitals and punctuation/.test(topic)) {
    out.push({ area: 'sentences', sub: null, date, share: correct / total, n: total });
  }
  const area = SKILL[skill];
  if (!area || /Numbers and names/.test(topic)) return out; // the drill has its own part
  if (band) {
    out.push({ area, sub: null, date, share: BANDS[area] ? shareOf(area, band) : band / 9, n: isMini ? 2 : 8 });
  } else if (total) {
    const share = fair(correct / total, text.band);
    const sub = `part ${text.part}`;
    out.push({ area, sub: null, date, share, n: Math.min(total, 40) });
    if (text.part && !skills?.[area]?.[sub]) out.push({ area, sub, date, share, n: total });
  }
  return out;
}

/** How each part of a skill went, inside a mark: [right, total] or a band. */
function evidenceOfParts({ date, topic = '', skill, skills = {} }, text, isMini) {
  const isOnPaper = !/^app: /.test(topic); // a test on paper: its answers are not in the words
  return Object.entries(skills || {}).flatMap(([area, parts]) =>
    Object.entries(parts).flatMap(([sub, value]) => {
      if (!Array.isArray(value)) return [{ area, sub, date, share: value / 9, n: isMini ? 2 : 6 }];
      const [right, total] = value;
      const share = right / total;
      const out = [{ area, sub, date, share: fair(share, area === SKILL[skill] ? text.band : 0), n: total }];
      if (isOnPaper && ['grammar', 'words'].includes(area)) out.push({ area, sub: null, date, share, n: total });
      return out;
    }),
  );
}

/** For each kind of mistake, in how many of his texts he did not make it. */
function evidenceOfWritings(writings) {
  const kindsOf = (writing) => (writing.errors || []).map((error) => error.kind);
  const kinds = [...new Set(writings.flatMap(kindsOf))];
  return writings
    .filter((writing) => (writing.text || '').split(/\s+/).length > 3)
    .flatMap((writing) => {
      const made = kindsOf(writing);
      return kinds.map((sub) => ({
        area: 'sentences',
        sub,
        date: writing.date,
        share: made.includes(sub) ? 0 : 1,
        n: 1,
      }));
    });
}

/**
 * Turns what is saved into evidence: {area, sub, date, share, n}. Without "sub", it counts for the whole area.
 * @param {object} data
 * @param {object[]} data.rows   words with their history
 * @param {object[]} data.marks  sessions. A mark can say how each part went: skills: {listening: {"part 3": [4, 8]}, writing: {coherence: 6}}
 * @param {object[]} data.wrote  texts with their mistakes
 * @param {object} data.texts    listenings and readings: id → {part, band}
 */
export function evidence({ rows = [], marks = [], wrote = [], texts = {} }) {
  const ofMarks = marks.flatMap((mark) => {
    const topic = mark.topic || '';
    const text = texts[topic.split(' ').at(-1)] || {};
    const isMini = /Ten questions/.test(topic);
    return [...evidenceOfMark(mark, text, isMini), ...evidenceOfParts(mark, text, isMini)];
  });
  return [...rows.flatMap(evidenceOfWord), ...ofMarks, ...evidenceOfWritings(wrote)].filter((one) => one.n > 0);
}
const shareOf = (area, band) => {
  const table = BANDS[area];
  const i = Math.max(
    1,
    table.findIndex(([, bandLimit]) => bandLimit >= band),
  );
  const [lowMarks, lowBand] = table[i - 1];
  const [highMarks, highBand] = table[i];
  return (lowMarks + ((highMarks - lowMarks) * (band - lowBand)) / (highBand - lowBand)) / 40;
};

/** The mean of some evidence, with a prior. */
function measure(list, today, prior, { halfLife = HALF_LIFE, trust = PRIOR } = {}) {
  let good = 0;
  let count = 0;
  let last = '';
  let asked = 0;
  for (const answer of list) {
    const weight = answer.n * 0.5 ** (Math.max(0, days(answer.date, today)) / halfLife);
    good += weight * answer.share;
    count += weight;
    asked += answer.n;
    if (answer.date > last) last = answer.date;
  }
  // Time makes us less sure of a result, but it does not make the result better: the old marks keep their mean, and the doubt grows.
  return {
    mean: (trust * prior + asked * (count ? good / count : 0)) / (trust + asked),
    doubt: Math.sqrt(PRIOR / (PRIOR + count)),
    asked: Math.round(asked),
    last,
    ago: last ? days(last, today) : null,
  };
}
/** How much he has trained it today and yesterday: 1 is a normal round of eight answers. A long test does not hide its own result. */
const tiredness = (list, today) => {
  const on = (day) => list.reduce((total, answer) => total + (days(answer.date, today) === day ? answer.n : 0), 0) / 8;
  return Math.min(1.5, on(0)) + Math.min(0.5, on(1) / 2);
};

/**
 * The map: every area with its parts, the most urgent first.
 * @returns {{area, sub, mean, doubt, ready, priority, share, asked, last, ago, parts}[]}
 */
export function skillMap(list, { today, goal = 7, known = {}, model } = {}) {
  const score = (measured, weight, tired) => weight * (1 - measured.ready + DOUBT * measured.doubt) * TIRED ** tired;
  const out = Object.entries(AREAS)
    .map(([area, weight]) => {
      const mine = list.filter((answer) => answer.area === area);
      const all = mine.filter((answer) => !answer.sub);
      const whole = measure(all, today, startOf(area, goal), model);
      const subs = {};
      for (const name of known[area] || []) subs[name] = [];
      for (const answer of mine) if (answer.sub) (subs[answer.sub] ??= []).push(answer);
      whole.ready = readiness(area, whole.mean, goal);
      const parts = Object.entries(subs)
        .map(([sub, answers]) => {
          const part = { area, sub, ...measure(answers, today, whole.mean, model) };
          part.ready = readiness(area, part.mean, goal);
          part.priority = score(part, 1, tiredness(answers, today));
          return part;
        })
        .sort((a, b) => b.priority - a.priority);
      return { area, ...whole, priority: score(whole, weight, tiredness(all, today)), parts };
    })
    .sort((a, b) => b.priority - a.priority);
  const sum = out.reduce((total, part) => total + part.priority ** 1.5, 0) || 1;
  for (const part of out) part.share = part.priority ** 1.5 / sum; // not flat: the weak ones get clearly more time, and nothing gets zero
  return out;
}

/**
 * Shares the time of a day between the areas, in proportion to their need.
 * @param {(area: string, n: number) => ({m: number}|null)} activity what to do in an area the n-th time, with its minutes; null if there is nothing
 */
export function spread(map, minutes, activity) {
  const given = {};
  const count = {};
  const out = [];
  let left = minutes;
  for (let i = 0; i < 24 && left > 0; i++) {
    const owed = (area) => area.share * minutes - (given[area.area] || 0);
    const best = map
      .map((area) => [owed(area), area, activity(area.area, count[area.area] || 0)])
      .filter(([, , activityNow]) => activityNow && activityNow.m <= left + 1)
      .sort((a, b) => b[0] - a[0])[0];
    if (!best || (out.length && best[0] <= -best[2].m)) break;
    const [, chosen, next] = best;
    out.push({ ...next, area: chosen.area });
    given[chosen.area] = (given[chosen.area] || 0) + next.m;
    count[chosen.area] = (count[chosen.area] || 0) + 1;
    left -= next.m;
  }
  return out;
}

/**
 * Deals the questions of a short round: 10 can be 3 of listening, 3 of speaking, 2 of reading... The largest remainder decides the last ones.
 * @param {string[]} areas the ones that can be asked now
 */
export function deal(map, total, areas = map.map((area) => area.area)) {
  const wanted = map.filter((area) => areas.includes(area.area));
  const sum = wanted.reduce((before, area) => before + area.share, 0) || 1;
  const out = wanted.map((area) => ({ area: area.area, exact: (area.share / sum) * total }));
  for (const area of out) area.n = Math.floor(area.exact);
  for (let left = total - out.reduce((dealt, area) => dealt + area.n, 0); left > 0 && out.length; left--) {
    const most = out.reduce((a, b) => (b.exact - b.n > a.exact - a.n ? b : a));
    most.n++;
  }
  return Object.fromEntries(out.filter((area) => area.n).map((area) => [area.area, area.n]));
}

/**
 * The part that learns. It goes back day by day, guesses each answer of that day with only what was known before, and keeps
 * the memory and the trust that would have guessed best. With few answers, or if nothing is clearly better, the usual values stay.
 * @returns {{halfLife, trust, answers, error, usual, learnt}} error: how wrong the guesses are (log loss: less is better)
 */
export const ENOUGH = 200;
export function tune(list, { goal = 7 } = {}) {
  const parts = list
    .filter((answer) => answer.sub)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(-1500);
  const groups = {};
  let answers = 0;
  for (const answer of parts) (groups[`${answer.area}|${answer.sub}`] ??= []).push(answer);
  const error = (model) => {
    let loss = 0;
    let count = 0;
    for (const group of Object.values(groups)) {
      for (const day of new Set(group.map((answer) => answer.date))) {
        const before = group.filter((answer) => answer.date < day);
        if (!before.length) continue;
        const guess = clamp(measure(before, day, startOf(group[0].area, goal), model).mean, 0.02, 0.98);
        for (const answer of group) {
          if (answer.date === day) {
            loss -= answer.n * (answer.share * Math.log(guess) + (1 - answer.share) * Math.log(1 - guess));
            count += answer.n;
          }
        }
      }
    }
    answers = count;
    return count ? loss / count : 0;
  };
  const usual = error({});
  const out = { halfLife: HALF_LIFE, trust: PRIOR, answers: Math.round(answers), error: usual, usual, learnt: false };
  if (answers < ENOUGH) return out;
  for (const halfLife of [10, 20, 45, 90, 180]) {
    for (const trust of [2, 4, 8, 16]) {
      const mistake = error({ halfLife, trust });
      if (mistake < out.error - 0.002) Object.assign(out, { halfLife, trust, error: mistake, learnt: true });
    }
  }
  return out;
}

/** How many of ten questions should be new: more if everything goes well, fewer if he is fighting, and never zero. */
export function newOfTen(rows, today) {
  const recent = rows
    .flatMap((word) => word.history || [])
    .filter((entry) => days(entry[0], today) <= 10)
    .slice(-40);
  const accuracy = recent.length < 10 ? 0.7 : recent.filter((entry) => entry[1] === 'right').length / recent.length;
  return accuracy >= 0.85 ? 4 : accuracy >= 0.6 ? 3 : 2;
}

/** The reason in a form that the page can put into words. */
export function reasonOf(area) {
  if (!area.asked) return 'never';
  if (area.ago > 21) return 'old';
  if (area.ready >= 0.98) return 'fine';
  return area.asked < 8 ? 'few' : 'low';
}
