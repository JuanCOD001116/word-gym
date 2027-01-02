// The report at the end of a practice. The code has already counted and compared everything (core/debrief-facts.js):
// here it is asked to explain it like somebody who knows him, and what cannot be proved is thrown away.
import { instructions, schemaOf, tidy } from './prompts.js';

const MOST = { costly: 3, valuable: 3, plan: 2 };
const LONGEST = { text: 420, why: 260, quote: 14 };

/** His mistakes with a number, so the model points at one of them and never invents another. */
export const numberedMistakes = ({ mistakes, misses }) => [
  ...mistakes.flatMap(({ kind, name, lowers, before, examples }) =>
    examples.map(({ said, better, why }) => ({ kind, name, lowers, before, said, better, why })),
  ),
  ...misses.map(({ item, exercise, question, given, want, again }) => ({
    ...{ name: item, kind: exercise, question, said: given || '(nothing)', better: want },
    ...(again && { before: { last: again } }),
  })),
];

export const aspectName = ({ skill, name }) => `${skill}: ${name}`;

export function debriefRequest({ coachText, contract, facts, portrait }) {
  const { mistakes, misses, texts, ...numbers } = facts;
  const list = numberedMistakes(facts).map((mistake, i) => ({ n: i + 1, ...mistake }));
  const counted = mistakes.map(({ name, times, before }) => ({ name, times, before }));
  return {
    system: instructions(coachText, 'debrief'),
    input: [
      `FACTS:\n${JSON.stringify({ ...numbers, failed_questions: misses.length, mistakes_by_kind: counted })}`,
      `MISTAKES:\n${JSON.stringify(list)}`,
      `HIS TEXTS:\n${JSON.stringify(texts)}`,
      ...(portrait ? [`HOW HE SOUNDS, from other days:\n${JSON.stringify(portrait.voice)}`] : []),
    ].join('\n\n'),
    schema: schemaOf(contract, 'debrief'),
    temperature: 0.5,
  };
}

const numbersIn = (text) => text.match(/\d+(?:[.,]\d+)?/g) || [];

/** A sentence with a number that nobody calculated is not true until somebody proves it. */
function provenText(text, known, most = LONGEST.text) {
  return tidy(text)
    .split(/(?<=[.!?]["”’)]*)\s+(?=\p{Lu}|["“‘(])/u)
    .filter((sentence) => numbersIn(sentence).every((number) => known.has(number)))
    .join(' ')
    .slice(0, most);
}

/** Only his words, letter by letter, and without any of his mistakes inside. */
function goodQuote(quote, { texts, mistakes }) {
  const words = tidy(quote).replace(/^["“'(]+|["”'),.]+$/g, '');
  const wrong = mistakes.flatMap((mistake) => mistake.examples.map((example) => example.said));
  const isHis = words && texts.some(({ said }) => tidy(said).toLowerCase().includes(words.toLowerCase()));
  const count = words.split(' ').length;
  if (!isHis || count > LONGEST.quote || wrong.some((piece) => words.includes(piece) || piece.includes(words))) {
    return '';
  }
  return words;
}

/** Throws if nothing that can be believed is left. */
export function readDebrief(data, facts, contract) {
  const known = new Set(numbersIn(JSON.stringify(facts)));
  const say = (text, most) => provenText(text || '', known, most);
  const mistakes = numberedMistakes(facts);
  const first = (list, i) => list.findIndex((other) => other.n === list[i].n) === i;
  const costly = (data?.costly || [])
    .filter((one, i, all) => mistakes[one.n - 1] && first(all, i) && say(one.why))
    .slice(0, MOST.costly)
    .map(({ n, why }) => {
      const { said, better, name, kind, before } = mistakes[n - 1];
      return { said, better, name, kind, why: say(why, LONGEST.why), ...(before && { again: before.last }) };
    });
  const valuable = (data?.valuable || [])
    .map(({ quote, why }) => ({ quote: goodQuote(quote, facts), why: say(why, LONGEST.why) }))
    .filter(({ quote, why }, i, all) => quote && why && all.findIndex((one) => one.quote === quote) === i)
    .slice(0, MOST.valuable);
  const names = facts.criteria.map(aspectName);
  const aspects = (data?.aspects || [])
    .filter(({ name }, i, all) => names.includes(name) && all.findIndex((one) => one.name === name) === i)
    .map(({ name, text }) => ({ name, text: say(text, LONGEST.why) }))
    .filter(({ text }) => text);
  const plan = (data?.plan || [])
    .filter(({ activity }, i, all) => {
      const isKnown = contract.activities[activity];
      return isKnown && all.findIndex((one) => one.activity === activity) === i;
    })
    .slice(0, MOST.plan)
    .map(({ activity, why }) => ({ activity, why: say(why, LONGEST.why) }));
  const opening = say(data?.opening);
  if (!opening) throw new Error('a report without a beginning');
  return {
    opening,
    ...{ costly, valuable, aspects, plan },
    compared: say(data.compared),
    remember: say(data.remember, LONGEST.why),
    focus: facts.mistakes.some(({ kind }) => kind === data.focus) ? data.focus : facts.mistakes[0]?.kind || '',
  };
}
