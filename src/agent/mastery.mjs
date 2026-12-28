// How well he knows each thing, and what he should do next. Arithmetic only: no AI, no page, no network.
//
// Each answer is one piece of evidence. For each area (listening, grammar...) and each part of it (part 3, conditionals...):
//   mean     Beta-Bernoulli: the right answers over all of them, plus a small prior, so three answers never decide anything
//   memory   each answer loses half of its weight in HALF_LIFE days: what he did yesterday says more than what he did in August
//   doubt    from 1 (nothing measured) to 0. What nobody has measured goes up, because it can hide something
//   ready    from 0 to 1, where 1 is his goal: band 7 in the four skills, 85% in words and grammar
//   priority importance × (distance to the goal + doubt), lower for a while after he trains it, so one weakness does not eat the week
export const HALF_LIFE = 45, PRIOR = 4, DOUBT = 0.4, TIRED = 0.55, TARGET = 0.85, UNKNOWN = 0.5;

/** The areas, with how much each one counts for the exam. */
export const AREAS = {listening: 1, reading: 1, writing: 1, speaking: 1, grammar: 0.75, words: 0.75, sentences: 0.65, sounds: 0.55};
const EXAM = ['listening', 'reading', 'writing', 'speaking'];

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const days = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
const logit = p => Math.log(p / (1 - p)), sigmoid = x => 1 / (1 + Math.exp(-x));

// Right answers of 40, and their band: the usual tables, joined with straight lines.
const BANDS = {listening: [[0, 1], [6, 3.5], [10, 4], [13, 4.5], [16, 5], [18, 5.5], [23, 6], [26, 6.5], [30, 7], [32, 7.5], [35, 8], [37, 8.5], [40, 9]], reading: [[0, 1], [8, 3.5], [10, 4], [13, 4.5], [15, 5], [19, 5.5], [23, 6], [27, 6.5], [30, 7], [33, 7.5], [35, 8], [37, 8.5], [40, 9]]};
export function bandOf(area, share) {
  const x = share * 40, t = BANDS[area], i = Math.max(1, t.findIndex(([n]) => n >= x)), [a, A] = t[i - 1], [b, B] = t[i];
  return A + (B - A) * (x - a) / (b - a);
}
/** From the mean of an area to how near his goal is: 0 is far, 1 is there. */
export function readiness(area, mean, goal = 7) {
  if (area === 'listening' || area === 'reading') return clamp((bandOf(area, mean) - 3) / (goal - 3));
  if (area === 'writing' || area === 'speaking') return clamp((mean * 9 - 3) / (goal - 3));
  return clamp(mean / TARGET);
}
const startOf = (area, goal) => { const band = 3 + UNKNOWN * (goal - 3); return BANDS[area] ? shareOf(area, band) : EXAM.includes(area) ? band / 9 : UNKNOWN * TARGET + 0.2; };

/** A right answer in a hard text shows more than in an easy one. */
const fair = (share, band) => band ? sigmoid(logit(clamp(share, 0.03, 0.97)) + (band - 6.5) * 0.5) : share;

const isGrammar = r => r.type === 'grammar' || r.type === 'connector';
const SKILL = {listening: 'listening', reading: 'reading', writing: 'writing', speaking: 'speaking', pronunciation: 'sounds'};

/**
 * Turns what is saved into evidence: {area, sub?, date, share, n}. Without "sub", it counts for the whole area.
 * @param {object} d rows (words with their history), marks (sessions), wrote (texts with their mistakes) and texts (id → {part, band}).
 *   A mark can say how each part went: skills: {listening: {"part 3": [4, 8]}, writing: {coherence: 6}}, with right answers and total, or with a band.
 */
export function evidence({rows = [], marks = [], wrote = [], texts = {}}) {
  const out = [], add = (area, sub, date, share, n) => { if (n > 0) out.push({area, sub, date, share, n}); };
  for (const r of rows) for (const [date, result, , mode] of r.history || []) {
    const area = isGrammar(r) ? 'grammar' : 'words', share = result === 'right' ? (mode === 'recall' || mode === 'use' ? 1 : 0.85) : result === 'unsure' ? 0.4 : 0, n = mode === 'taught' ? 0.3 : 1; // choosing the answer proves less than remembering it, and just after the lesson it proves little
    add(area, null, date, share, n); add(area, r.topic || 'other', date, share, n);
  }
  for (const m of marks) {
    const area = SKILL[m.skill], topic = m.topic || '', text = texts[topic.split(' ').at(-1)] || {}, mini = /Ten questions/.test(topic), part = 'part ' + text.part;
    if (m.total && /capitals and punctuation/.test(topic)) add('sentences', null, m.date, m.correct / m.total, m.total);
    if (area && !/Numbers and names/.test(topic)) {
      if (m.band) add(area, null, m.date, BANDS[area] ? shareOf(area, m.band) : m.band / 9, mini ? 2 : 8);
      else if (m.total) { const share = fair(m.correct / m.total, text.band); add(area, null, m.date, share, Math.min(m.total, 40)); if (text.part && !m.skills?.[area]?.[part]) add(area, part, m.date, share, m.total); }
    }
    for (const [of, parts] of Object.entries(m.skills || {})) for (const [k, v] of Object.entries(parts)) {
      if (!Array.isArray(v)) { add(of, k, m.date, v / 9, mini ? 2 : 6); continue; }
      add(of, k, m.date, fair(v[0] / v[1], of === area ? text.band : 0), v[1]);
      if (!/^app: /.test(topic) && (of === 'grammar' || of === 'words')) add(of, null, m.date, v[0] / v[1], v[1]); // a test on paper: its answers are not in the words
    }
  }
  const kinds = new Set(wrote.flatMap(x => (x.errors || []).map(e => e.kind))); // one kind of mistake: in how many texts he did not make it
  for (const x of wrote) if ((x.text || '').split(/\s+/).length > 3) for (const k of kinds) add('sentences', k, x.date, (x.errors || []).some(e => e.kind === k) ? 0 : 1, 1);
  return out;
}
const shareOf = (area, band) => { const t = BANDS[area], i = Math.max(1, t.findIndex(([, b]) => b >= band)), [a, A] = t[i - 1], [b, B] = t[i]; return (a + (b - a) * (band - A) / (B - A)) / 40; };

/** The mean of some evidence, with a prior. */
function measure(list, today, prior, {halfLife = HALF_LIFE, trust = PRIOR} = {}) {
  let good = 0, n = 0, last = '', asked = 0;
  for (const e of list) { const w = e.n * 0.5 ** (Math.max(0, days(e.date, today)) / halfLife); good += w * e.share; n += w; asked += e.n; if (e.date > last) last = e.date; }
  // Time makes us less sure of a result, but it does not make the result better: the old marks keep their mean, and the doubt grows.
  return {mean: (trust * prior + asked * (n ? good / n : 0)) / (trust + asked), doubt: Math.sqrt(PRIOR / (PRIOR + n)), asked: Math.round(asked), last, ago: last ? days(last, today) : null};
}
/** How much he has trained it today and yesterday: 1 is a normal round of eight answers. A long test does not hide its own result. */
const tiredness = (list, today) => { const on = d => list.reduce((a, e) => a + (days(e.date, today) === d ? e.n : 0), 0) / 8; return Math.min(1.5, on(0)) + Math.min(0.5, on(1) / 2); };

/**
 * The map: every area with its parts, the most urgent first.
 * @returns {{area, sub, mean, doubt, ready, priority, share, asked, last, ago, parts}[]}
 */
export function skillMap(list, {today, goal = 7, known = {}, model} = {}) {
  const score = (m, weight, tired) => weight * (1 - m.ready + DOUBT * m.doubt) * TIRED ** tired;
  const out = Object.entries(AREAS).map(([area, weight]) => {
    const mine = list.filter(e => e.area === area), all = mine.filter(e => !e.sub), m = measure(all, today, startOf(area, goal), model), subs = {};
    for (const k of known[area] || []) subs[k] = [];
    for (const e of mine) if (e.sub) (subs[e.sub] ??= []).push(e);
    m.ready = readiness(area, m.mean, goal);
    const parts = Object.entries(subs).map(([sub, l]) => { const s = {area, sub, ...measure(l, today, m.mean, model)}; s.ready = readiness(area, s.mean, goal); s.priority = score(s, 1, tiredness(l, today)); return s; }).sort((a, b) => b.priority - a.priority);
    return {area, ...m, priority: score(m, weight, tiredness(all, today)), parts};
  }).sort((a, b) => b.priority - a.priority);
  const sum = out.reduce((a, x) => a + x.priority ** 1.5, 0) || 1;
  for (const x of out) x.share = x.priority ** 1.5 / sum; // not flat: the weak ones get clearly more time, and nothing gets zero
  return out;
}

/**
 * Shares the time of a day between the areas, in proportion to their need.
 * @param {(area: string, n: number) => ({m: number}|null)} activity what to do in an area the n-th time, with its minutes; null if there is nothing
 */
export function spread(map, minutes, activity) {
  const given = {}, count = {}, out = []; let left = minutes;
  for (let i = 0; i < 24 && left > 0; i++) {
    const owed = x => x.share * minutes - (given[x.area] || 0), best = map.map(x => [owed(x), x, activity(x.area, count[x.area] || 0)]).filter(([, , a]) => a && a.m <= left + 1).sort((a, b) => b[0] - a[0])[0];
    if (!best || (out.length && best[0] <= -best[2].m)) break;
    const [, x, a] = best; out.push({...a, area: x.area}); given[x.area] = (given[x.area] || 0) + a.m; count[x.area] = (count[x.area] || 0) + 1; left -= a.m;
  }
  return out;
}

/**
 * Deals the questions of a short round: 10 can be 3 of listening, 3 of speaking, 2 of reading... The largest remainder decides the last ones.
 * @param {string[]} areas the ones that can be asked now
 */
export function deal(map, total, areas = map.map(x => x.area)) {
  const l = map.filter(x => areas.includes(x.area)), sum = l.reduce((a, x) => a + x.share, 0) || 1, out = l.map(x => ({area: x.area, exact: x.share / sum * total}));
  for (const x of out) x.n = Math.floor(x.exact);
  for (let left = total - out.reduce((a, x) => a + x.n, 0); left > 0 && out.length; left--) { const x = out.reduce((a, b) => b.exact - b.n > a.exact - a.n ? b : a); x.n++; }
  return Object.fromEntries(out.filter(x => x.n).map(x => [x.area, x.n]));
}

/**
 * The part that learns. It goes back day by day, guesses each answer of that day with only what was known before, and keeps
 * the memory and the trust that would have guessed best. With few answers, or if nothing is clearly better, the usual values stay.
 * @returns {{halfLife, trust, answers, error, usual, learnt}} error: how wrong the guesses are (log loss: less is better)
 */
export const ENOUGH = 200;
export function tune(list, {goal = 7} = {}) {
  const parts = list.filter(e => e.sub).sort((a, b) => a.date < b.date ? -1 : 1).slice(-1500), groups = {}; let answers = 0;
  for (const e of parts) (groups[`${e.area}|${e.sub}`] ??= []).push(e);
  const error = model => {
    let loss = 0, n = 0;
    for (const l of Object.values(groups)) for (const day of new Set(l.map(e => e.date))) {
      const before = l.filter(e => e.date < day); if (!before.length) continue;
      const p = clamp(measure(before, day, startOf(l[0].area, goal), model).mean, 0.02, 0.98);
      for (const e of l) if (e.date === day) { loss -= e.n * (e.share * Math.log(p) + (1 - e.share) * Math.log(1 - p)); n += e.n; }
    }
    answers = n; return n ? loss / n : 0;
  };
  const usual = error({}), out = {halfLife: HALF_LIFE, trust: PRIOR, answers: Math.round(answers), error: usual, usual, learnt: false};
  if (answers < ENOUGH) return out;
  for (const halfLife of [10, 20, 45, 90, 180]) for (const trust of [2, 4, 8, 16]) { const e = error({halfLife, trust}); if (e < out.error - 0.002) Object.assign(out, {halfLife, trust, error: e, learnt: true}); }
  return out;
}

/** How many of ten questions should be new: more if everything goes well, fewer if he is fighting, and never zero. */
export function newOfTen(rows, today) {
  const l = rows.flatMap(r => r.history || []).filter(h => days(h[0], today) <= 10).slice(-40), p = l.length < 10 ? 0.7 : l.filter(h => h[1] === 'right').length / l.length;
  return p >= 0.85 ? 4 : p >= 0.6 ? 3 : 2;
}

/** The reason in a form that the page can put into words. */
export function reasonOf(x) {
  if (!x.asked) return 'never';
  if (x.ago > 21) return 'old';
  if (x.ready >= 0.98) return 'fine';
  return x.asked < 8 ? 'few' : 'low';
}
