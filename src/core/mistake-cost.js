// How much each kind of mistake takes from the mark of the IELTS, and from which criterion.
// The weights are an estimate made from the public band descriptors: what breaks the meaning or the sentence costs most,
// and what the reader forgives costs least. They only put his mistakes in order; they never become a mark.

const [HEAVY, MIDDLE, LIGHT] = [3, 2, 1];
const [GRAMMAR, VOCABULARY, COHERENCE] = ['grammar', 'vocabulary', 'coherence'];

const COSTS = {
  'sentence structure': [HEAVY, GRAMMAR],
  'word order': [HEAVY, GRAMMAR],
  'verb tense': [HEAVY, GRAMMAR],
  'word choice': [HEAVY, VOCABULARY],
  'from Spanish': [HEAVY, VOCABULARY],
  'linking ideas': [HEAVY, COHERENCE],
  'verb form': [MIDDLE, GRAMMAR],
  agreement: [MIDDLE, GRAMMAR],
  'missing word': [MIDDLE, GRAMMAR],
  'plural or uncountable': [MIDDLE, GRAMMAR],
  punctuation: [MIDDLE, GRAMMAR],
  spelling: [MIDDLE, VOCABULARY],
  'word partners': [MIDDLE, VOCABULARY],
  'too simple': [MIDDLE, VOCABULARY],
  'vague words': [MIDDLE, VOCABULARY],
  pronoun: [MIDDLE, COHERENCE],
  article: [LIGHT, GRAMMAR],
  preposition: [LIGHT, GRAMMAR],
  'extra word': [LIGHT, GRAMMAR],
  'capital letter': [LIGHT, GRAMMAR],
  'too long': [LIGHT, COHERENCE],
  'too formal': [LIGHT, VOCABULARY],
  'too informal': [LIGHT, VOCABULARY],
};
const AGAIN = 1.5; // what comes back costs more, because in the exam it will come back too

export const criterionOf = (kind) => COSTS[kind]?.[1] || GRAMMAR;

export const costOf = (kind, times, isAgain) => (COSTS[kind]?.[0] || LIGHT) * times * (isAgain ? AGAIN : 1);
