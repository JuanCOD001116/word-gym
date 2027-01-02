// Compares what he wrote with the right sentence, and gives a name to each mistake.
import { VERB } from './exercises.js';
import { coreOf } from './word-state.js';
import { changesOnlyItsEnd, isMisspelt } from '../lib/spelling.js';
import { bareText, lower, tidy } from '../lib/text.js';

export const MISTAKE_KINDS = [
  'capital letter',
  'punctuation',
  'spelling',
  'word order',
  'verb tense',
  'verb form',
  'agreement',
  'article',
  'preposition',
  'plural or uncountable',
  'pronoun',
  'word choice',
  'missing word',
  'extra word',
  'sentence structure',
];

const bareWord = (word) => lower(word).replace(/[^a-z0-9]/g, '');
const withoutEnd = (word) => word.replace(/[.,?!;:]+$/, '');
const countPieces = (text, separator) => text.split(separator).length;

/** One written word against the correct one, when only the form changes. */
function wordErrors(typed, want, first) {
  const errors = [];
  const add = (rule, kind) => errors.push({ rule, kind, wrong: typed, right: want });
  if (bareWord(typed) !== bareWord(want)) return null;
  const typedLetters = typed.replace(/[^A-Za-z0-9]/g, '');
  const wantLetters = want.replace(/[^A-Za-z0-9]/g, '');
  if (typedLetters !== wantLetters) {
    if (/^I('|$)/.test(want.replace(/[.,?!]/g, ''))) add('capital I', 'capital letter');
    if (first && !errors.length && typedLetters[0] !== wantLetters[0]) {
      add('capital at the start of a sentence', 'capital letter');
    } else if (!errors.length) {
      add(
        wantLetters !== lower(wantLetters)
          ? 'capitals in names, days, languages and initials'
          : 'capital letter where it does not go',
        'capital letter',
      );
    }
  }
  if (countPieces(typed, "'") !== countPieces(want, "'")) add('apostrophes', 'punctuation');
  if (countPieces(typed, '-') !== countPieces(want, '-')) add('hyphens', 'punctuation');
  if (countPieces(typed, ',') !== countPieces(want, ',')) {
    add(
      countPieces(typed, ',') < countPieces(want, ',') ? 'missing comma' : 'comma where it does not go',
      'punctuation',
    );
  }
  if ((typed.match(/[.?!]+$/) || [''])[0] !== (want.match(/[.?!]+$/) || [''])[0]) {
    add('full stop or question mark at the end', 'punctuation');
  }
  return errors;
}

/** I'd, haven't: every way to write them in full. */
export function longForms(sentence) {
  let versions = [
    sentence
      .replace(/\bwon't\b/g, 'will not')
      .replace(/\bWon't\b/g, 'Will not')
      .replace(/\b(c|C)an't\b/g, '$1annot')
      .replace(/\bcan not\b/g, 'cannot')
      .replace(/n't\b/g, ' not')
      .replace(/'ve\b/g, ' have')
      .replace(/'ll\b/g, ' will')
      .replace(/'re\b/g, ' are')
      .replace(/\bI'm\b/g, 'I am'),
  ];
  versions = versions.flatMap((version) =>
    /\w'd\b/.test(version) ? [version.replace(/'d\b/g, ' had'), version.replace(/'d\b/g, ' would')] : [version],
  );
  return versions.flatMap((version) =>
    /\b(he|she|it|that|there|what|who)'s\b/i.test(version)
      ? [
          version.replace(/\b(he|she|it|that|there|what|who)'s\b/gi, '$1 is'),
          version.replace(/\b(he|she|it|that|there|what|who)'s\b/gi, '$1 has'),
        ]
      : [version],
  );
}

// Two characters that no sentence has: after each word of a verb they keep the number of that verb.
const MARK_START = '\u0001';
const MARK_END = '\u0002';
const VERB_MARK = new RegExp(`${MARK_START}(\\d+)${MARK_END}`);
const VERB_MARKS = new RegExp(VERB_MARK, 'g');

/** Every right version, with the number of the verb on each of its words. */
export function rightVersions(exercise) {
  let versions = [''];
  let count = 0;
  let at = 0;
  for (const match of exercise.s.matchAll(VERB)) {
    const pre = exercise.s.slice(at, match.index);
    const verb = count++;
    versions = versions.flatMap((start) =>
      match[2].split('/').map(
        (option) =>
          start +
          pre +
          option
            .trim()
            .split(' ')
            .map((word) => word + MARK_START + verb + MARK_END)
            .join(' '),
      ),
    );
    at = match.index + match[0].length;
  }
  return versions.map((version) => version + exercise.s.slice(at)).slice(0, 12);
}

export const tokenize = (sentence) =>
  sentence
    .split(' ')
    .filter(Boolean)
    .map((word) => {
      const mark = word.match(VERB_MARK);
      return { w: word.replaceAll(VERB_MARKS, ''), v: mark ? +mark[1] : -1 };
    });

/** Pairs of words, with the fewest changes. */
function alignWords(typed, want) {
  const costs = Array.from({ length: typed.length + 1 }, (_, i) =>
    Array.from({ length: want.length + 1 }, (_, j) => (i && j ? 0 : i + j)),
  );
  const sub = (mine, right) => {
    const typedWord = bareWord(mine);
    const wantWord = bareWord(right.w);
    return typedWord === wantWord ? 0 : isMisspelt(typedWord, wantWord) ? 0.7 : 1.3;
  };
  for (let i = 1; i <= typed.length; i++) {
    for (let j = 1; j <= want.length; j++) {
      costs[i][j] = Math.min(
        costs[i - 1][j - 1] + sub(typed[i - 1], want[j - 1]),
        costs[i - 1][j] + 1,
        costs[i][j - 1] + 1,
      );
    }
  }
  const out = [];
  let i = typed.length;
  let j = want.length;
  while (i || j) {
    if (i && j && Math.abs(costs[i][j] - costs[i - 1][j - 1] - sub(typed[i - 1], want[j - 1])) < 1e-9) {
      out.unshift([--i, --j]);
    } else if (i && Math.abs(costs[i][j] - costs[i - 1][j] - 1) < 1e-9) out.unshift([--i, -1]);
    else out.unshift([-1, --j]);
  }
  return out;
}

/** When he only heard the sentence, capitals and commas do not count. null: it is another word. */
function heardErrors(typed, want) {
  if (bareWord(typed) !== bareWord(want)) return null;
  if (countPieces(typed, "'") === countPieces(want, "'")) return [];
  return [{ rule: 'apostrophes', kind: 'punctuation', wrong: withoutEnd(typed), right: withoutEnd(want) }];
}

function otherWordError(typed, want) {
  const words = { wrong: withoutEnd(typed), right: withoutEnd(want) };
  if (changesOnlyItsEnd(bareWord(typed), bareWord(want))) {
    return { rule: 'the -s at the end', kind: 'plural or uncountable', ...words };
  }
  if (isMisspelt(bareWord(typed), bareWord(want))) {
    return { rule: `spelling: ${lower(words.right)}`, kind: 'spelling', ...words };
  }
  return { rule: 'word choice', kind: 'word choice', ...words };
}

/** Shows the missing word next to the word that he wrote there. */
function missingWordError(want, neighbour, isLast) {
  const word = withoutEnd(want);
  const near = withoutEnd(neighbour || '');
  return {
    rule: 'missing word',
    kind: 'missing word',
    wrong: near,
    right: isLast ? `${near} ${word}` : `${word} ${near}`,
  };
}

/**
 * The mistakes between what he wrote and one right version. A mistake inside a verb counts once for the whole verb.
 * ear: he heard the sentence. Returns er: the mistakes, and odd: the words that do not fit.
 */
function compareSentences(given, want, rule, ear) {
  const typed = given.split(' ').filter(Boolean);
  const wanted = tokenize(want);
  const pairs = alignWords(typed, wanted);
  const er = [];
  const odd = [];
  const wrongVerbs = new Set();
  const verbNextTo = (n) =>
    [pairs[n - 1], pairs[n + 1]].map((pair) => wanted[pair?.[1]]?.v ?? -1).find((verb) => verb >= 0);

  const comparePair = (word, right) => {
    const errors = ear ? heardErrors(word, right.w) : wordErrors(word, right.w, right === wanted[0]);
    if (errors) er.push(...errors);
    else if (right.v >= 0) wrongVerbs.add(right.v);
    else {
      const error = otherWordError(word, right.w);
      er.push(error);
      if (error.kind === 'word choice') odd.push(word);
    }
  };
  const noteMissing = (right, n) => {
    if (right.v >= 0) return wrongVerbs.add(right.v);
    const place = pairs.slice(n + 1).find(([i]) => i >= 0)?.[0] ?? typed.length - 1;
    er.push(missingWordError(right.w, typed[place], n === pairs.length - 1));
    odd.push(right.w);
  };
  const noteExtra = (word, n) => {
    const verb = verbNextTo(n);
    if (verb !== undefined) return wrongVerbs.add(verb);
    er.push({ rule: 'extra word', kind: 'extra word', wrong: withoutEnd(word), right: '(nothing)' });
    odd.push(word);
  };
  const verbError = (verb) => {
    const isOfVerb = ([, j]) => wanted[j]?.v === verb;
    const belongs = (pair, n) =>
      pair[0] >= 0 &&
      (isOfVerb(pair) || (pair[1] < 0 && [pairs[n - 1], pairs[n + 1]].some((near) => near && isOfVerb(near))));
    const wrong = pairs.filter(belongs).map(([i]) => withoutEnd(typed[i]));
    const right = wanted.filter((token) => token.v === verb).map((token) => withoutEnd(token.w));
    return {
      rule,
      kind: 'verb tense',
      wrong: wrong.join(' ') || withoutEnd(typed[0]),
      right: right.join(' '),
      v: verb,
    };
  };

  pairs.forEach(([i, j], n) => {
    if (i < 0) noteMissing(wanted[j], n);
    else if (j < 0) noteExtra(typed[i], n);
    else comparePair(typed[i], wanted[j]);
  });
  return { er: [...er, ...[...wrongVerbs].map(verbError)], odd };
}

/** The closest right version. Short and long forms are the same. */
export function closestVersion(given, list, rule, ear) {
  let best = null;
  for (const version of list) {
    for (const [mine, right] of [
      [given, version],
      ...(/'/.test(given + version)
        ? longForms(given).flatMap((mine) => longForms(version).map((right) => [mine, right]))
        : []),
    ]) {
      const result = compareSentences(mine, right, rule, ear);
      if (!best || result.er.length < best.er.length) best = { ...result, want: version.replaceAll(VERB_MARKS, '') };
      if (!result.er.length) return best;
    }
  }
  return best;
}

const stemWord = (word) => {
  word = lower(word).replace(/[^a-z']/g, '');
  for (const ending of ['ing', 'ed', 'es', 's']) {
    if (word.endsWith(ending) && word.length - ending.length > 2) {
      word = word.slice(0, -ending.length);
      break;
    }
  }
  if (word.length > 3 && word.at(-1) === word.at(-2)) word = word.slice(0, -1);
  return word.length > 3 ? word.replace(/[ey]$/, '').replace(/i$/, '') : word;
};

export const isSameWord = (typed, want, word) => {
  const typedWords = typed.split(' ');
  const wantWords = want.split(' ');
  return (
    lower(typed) === lower(coreOf(word)) ||
    (typedWords.length === wantWords.length && typedWords.every((one, i) => stemWord(one) === stemWord(wantWords[i])))
  );
};

export const IRREGULAR_PAST = {
  get: 'got',
  cut: 'cut',
  make: 'made',
  take: 'took',
  give: 'gave',
  go: 'went',
  hold: 'held',
  set: 'set',
  put: 'put',
  leave: 'left',
  find: 'found',
  keep: 'kept',
  have: 'had',
  do: 'did',
  bring: 'brought',
  think: 'thought',
  buy: 'bought',
  see: 'saw',
  come: 'came',
  run: 'ran',
  fall: 'fell',
  lose: 'lost',
  tell: 'told',
  say: 'said',
  feel: 'felt',
  begin: 'began',
  become: 'became',
  hit: 'hit',
  let: 'let',
  deal: 'dealt',
};

/** Another valid word, in the same form as the target in this sentence. */
export function inflectLike(alt, gap, word) {
  const words = alt.replace(/^(to|a|an|the) /i, '').split(' ');
  const base = coreOf(word).split(' ')[0];
  const answer = gap.answer.split(' ')[0];
  const verb = words[0];
  if (!/^to /i.test(alt) || lower(answer) === lower(base)) return words.join(' ');
  const ending = /ing$/.test(answer) && !/ing$/.test(base) ? 'ing' : /s$/.test(answer) && !/s$/.test(base) ? 's' : 'ed';
  const dbl = /^[^aeiou]*[aeiou][^aeiouwxy]$/.test(verb);
  words[0] =
    ending === 's'
      ? verb + (/(s|x|ch|sh|o)$/.test(verb) ? 'es' : 's')
      : ending === 'ing'
        ? `${dbl ? verb + verb.at(-1) : verb.replace(/([^e])e$/, '$1')}ing`
        : IRREGULAR_PAST[verb] ||
          (/e$/.test(verb)
            ? `${verb}d`
            : /[^aeiou]y$/.test(verb)
              ? `${verb.slice(0, -1)}ied`
              : `${dbl ? verb + verb.at(-1) : verb}ed`);
  return words.join(' ');
}

/** What is wrong in the way he wrote a word that is right. Alone, with no sentence, a first capital is fine. */
export function formErrors(typed, want, starts, alone) {
  const cut = (text) => text.replace(/^(to|a|an|the) /i, '');
  let mine = cut(typed);
  let good = cut(tidy(want));
  const er = [];
  if (/^be /.test(good) && !/^be /i.test(mine)) good = good.slice(3);
  if (alone && mine[0] !== good[0] && lower(mine[0] || '') === good[0]) mine = good[0] + mine.slice(1);
  if (mine === good) return er;
  const mineWords = mine.split(' ');
  const goodWords = good.split(' ');
  if (mineWords.length !== goodWords.length) {
    return [{ rule: `spelling: ${lower(good)}`, kind: 'spelling', wrong: mine, right: good }];
  }
  goodWords.forEach((word, i) =>
    er.push(
      ...(wordErrors(mineWords[i], word, starts && i === 0) || [
        { rule: `spelling: ${lower(word)}`, kind: 'spelling', wrong: mineWords[i], right: word },
      ]),
    ),
  );
  return er;
}

export const validErrors = (list, text, spoken1) =>
  (list || [])
    .map((error) => ({
      wrong: tidy(error.wrong || ''),
      right: tidy(error.right || ''),
      rule: tidy(error.rule || ''),
      kind: MISTAKE_KINDS.includes(error.kind) ? error.kind : 'word choice',
      why: tidy(error.why || ''),
    }))
    .filter(
      (error) =>
        error.wrong &&
        error.right &&
        error.rule &&
        error.wrong !== error.right &&
        text.includes(error.wrong) &&
        !(
          spoken1 &&
          (['capital letter', 'punctuation', 'spelling'].includes(error.kind) ||
            bareText(error.wrong) === bareText(error.right))
        ),
    );

/** How a text with its mistakes is saved, so the list of mistakes and the tutor can use it. */
export const correctedText = (text, where, errors) => ({
  text,
  ...(where && { where }),
  errors: errors.map(({ rule, kind, wrong, right }) => ({ rule, kind, wrong, right })),
  now_right: [],
});
