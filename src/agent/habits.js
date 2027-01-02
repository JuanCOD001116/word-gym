// What he repeats when he speaks and writes, counted from his cards of feedback. Arithmetic only: no AI, no page, no network.
//
// A habit is a kind of mistake, or a kind of "right, but nobody says it like that". What decides is not how many times it
// happened, but what he has done since: a habit is closed when his own words have been clean many times, on different days.

/** Each kind with the name that he reads. written: nobody can hear it, so speaking does not prove anything about it. */
export const HABITS = {
  'capital letter': { name: 'Capital letters', written: true },
  punctuation: { name: 'Punctuation', written: true },
  spelling: { name: 'Spelling', written: true },
  'word order': { name: 'Word order' },
  'verb tense': { name: 'Verb tenses' },
  'verb form': { name: 'The form of the verb' },
  agreement: { name: 'The verb and its subject' },
  article: { name: 'A, an, the' },
  preposition: { name: 'Prepositions' },
  'plural or uncountable': { name: 'Plurals and uncountable nouns' },
  pronoun: { name: 'Pronouns' },
  'word choice': { name: 'The right word' },
  'missing word': { name: 'Words that you leave out' },
  'extra word': { name: 'Words that you add' },
  'sentence structure': { name: 'How you build sentences' },
  'from Spanish': { name: 'Translating from Spanish' },
  'word partners': { name: 'Words that go together' },
  'too long': { name: 'Saying it in more words than you need' },
  'too simple': { name: 'Playing it safe with simple words' },
  'too formal': { name: 'Too formal for the moment' },
  'too informal': { name: 'Too informal for the moment' },
  'linking ideas': { name: 'Joining your ideas' },
  'vague words': { name: 'Words that say too little' },
};

const CLOSED_AFTER = { texts: 8, days: 3 };
const IMPROVING_AFTER = 3;
const FEWEST_TO_PROVE = 6; // words: "ok, thanks" has no mistakes, and it proves nothing
const EXAMPLES = 3;
const LAST_TEXTS = 10;
const ORDER = ['open', 'new', 'improving', 'closed'];

const byDate = (one, other) => (one.date < other.date ? -1 : one.date > other.date ? 1 : one.id < other.id ? -1 : 1);

const examplesOf = (card, kind) => [
  ...(card.fixes || [])
    .filter((fix) => fix.kind === kind)
    .map(({ wrong, right, why, rule }) => ({ said: wrong, better: right, why: why || rule || '', isWrong: true })),
  ...(card.natural || []).filter((one) => one.kind === kind).map(({ said, better, why }) => ({ said, better, why })),
];

function stateOfHabit(times, clean) {
  const days = new Set(clean.map((card) => card.date)).size;
  if (clean.length >= CLOSED_AFTER.texts && days >= CLOSED_AFTER.days) return 'closed';
  if (clean.length >= IMPROVING_AFTER) return 'improving';
  return times > 1 ? 'open' : 'new';
}

/**
 * @param {object[]} cards  his cards of feedback
 * @returns {{habit, name, state, times, clean, last, recent, examples}[]} the ones to work on first
 *   times: in how many texts. clean: how many texts since the last time. recent: his last texts, true if it happened there
 */
export function habitsOf(cards) {
  const all = cards.toSorted(byDate);
  const habits = Object.entries(HABITS).map(([habit, { name, written }]) => {
    const happened = (card) => examplesOf(card, habit).length > 0;
    const proves = (card) => countWords(card.said) >= FEWEST_TO_PROVE && !(written && card.from === 'speaking');
    const texts = all.filter((card) => happened(card) || proves(card));
    const marks = texts.map(happened);
    const where = texts.filter((_, i) => marks[i]);
    if (!where.length) return null;
    const clean = texts.slice(marks.lastIndexOf(true) + 1);
    return {
      habit,
      name,
      state: stateOfHabit(where.length, clean),
      times: where.length,
      clean: clean.length,
      last: where.at(-1).date,
      recent: marks.slice(-LAST_TEXTS),
      examples: where
        .toReversed()
        .flatMap((card) => examplesOf(card, habit).map((example) => ({ ...example, date: card.date, id: card.id })))
        .slice(0, EXAMPLES),
    };
  });
  return habits
    .filter(Boolean)
    .sort(
      (a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || b.times - a.times || (a.last < b.last ? 1 : -1) || 0,
    );
}

const countWords = (text) => text.split(/\s+/).filter(Boolean).length;
const wordsIn = (cards) => cards.reduce((sum, card) => sum + countWords(card.said), 0);
const mistakesIn = (cards) => cards.reduce((sum, card) => sum + (card.fixes || []).length, 0);
const FEWEST_WORDS = 60; // with fewer words, the number says nothing

/** Mistakes for each 100 words of his: in all the time before, and in his last days. null: there is not enough to say it. */
export function paceOf(cards, since) {
  const per100 = (list) =>
    wordsIn(list) >= FEWEST_WORDS ? Math.round((1000 * mistakesIn(list)) / wordsIn(list)) / 10 : null;
  const isNew = (card) => card.date >= since;
  return { before: per100(cards.filter((card) => !isNew(card))), now: per100(cards.filter(isNew)) };
}
