// Which tense a verb is in, from its form in the sentence: "had left" is the past perfect.
import { VERB } from './exercises.js';
import { lower } from '../lib/text.js';

const PARTICIPLE = /(ed|en|t|d|wn|ne|un|ung|ade|ept|ut)$/;
const BE = /^(is|are|am|was|were)\b/;
const MODAL = '(would|could|should|might|must|may|can|ought to|need)';

const isBe = (verb) => BE.test(verb);
const isIng = (verb) => /ing$/.test(verb);
const isParticiple = (verb) => PARTICIPLE.test(verb);

/** Is it a verb in the third person ("goes") and not another word that ends in s? */
const hasFinalS = (verb, base) => /s$/.test(verb) && !/(ss|was)$/.test(verb) && verb.startsWith(base.slice(0, 2));

/** In order: the first one that fits is the name. */
const RULES = [
  ['would / should have done', (verb) => new RegExp(`^${MODAL} have\\b`).test(verb)],
  ['future perfect', (verb) => /^will have\b/.test(verb)],
  ['future continuous', (verb) => /^will be .*ing$/.test(verb)],
  ['passive', (verb) => / be \w+$/.test(` ${verb}`) && isParticiple(verb)],
  ['passive', (verb) => / (been|being) \w+$/.test(verb) && isParticiple(verb) && !isIng(verb)],
  ['would + verb', (verb) => /^would\b/.test(verb)],
  ['future', (verb) => /^will\b/.test(verb)],
  ['modals', (verb) => /^(could|should|might|must|may|can)\b/.test(verb)],
  ['past perfect continuous', (verb) => /^had\b./.test(verb) && isIng(verb)],
  ['past perfect', (verb) => /^had\b./.test(verb)],
  ['present perfect continuous', (verb) => /^(has|have)\b./.test(verb) && isIng(verb)],
  ['present perfect', (verb) => /^(has|have)\b./.test(verb)],
  ['-ing form', (verb) => /^having\b/.test(verb)],
  ['used to', (verb) => isBe(verb) && / used to$/.test(verb)],
  ['past continuous', (verb) => /^(was|were)/.test(verb) && isBe(verb) && / \w+ing$/.test(verb)],
  ['present continuous', (verb) => isBe(verb) && / \w+ing$/.test(verb)],
  ['passive', (verb) => isBe(verb) && / \w/.test(verb) && isParticiple(verb)],
  ['past simple', (verb) => /^did\b./.test(verb)],
  ['present simple', (verb) => /^(do|does)\b./.test(verb)],
  ['to + verb', (verb) => /^to /.test(verb)],
  ['-ing form', (verb, base) => isIng(verb) && !isIng(base)],
  ['base form', (verb, base) => verb === base],
  ['present simple', (verb, base) => /^(is|are|am)$/.test(verb) || hasFinalS(verb, base)],
];

/** Only the verb: "hadn't already left" is "had left". */
const onlyVerb = (text) =>
  lower(text)
    .replace(/n't\b/g, ' not')
    .replace(/^(not|never) /, '')
    .replace(/ (not|never|already|just|always|still|also|you|i|he|she|it|we|they)(?= )/g, '')
    .trim();

/** base: "leave". right: the form of the sentence, or several of them with "/". */
export function tenseOf(base, right) {
  const verb = onlyVerb(right.split('/')[0]);
  const infinitive = lower(base)
    .replace(/^(not|never) /, '')
    .replace(/^to /, '');
  return RULES.find(([, fits]) => fits(verb, infinitive))?.[0] || 'past simple';
}

/** The tenses of an exercise of verbs, in the order of the sentence. */
export const tensesOf = (exercise) =>
  exercise.k === 'v' ? [...exercise.s.matchAll(VERB)].map(([, base, right]) => tenseOf(base, right)) : [];
