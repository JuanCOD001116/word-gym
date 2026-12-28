// The questions of reading and listening: their answers, their options and what each one measures.

export const optionsOf = (question, text) => text.lists?.[question.from] || [];

const optionName = (question, text, key) => {
  const option = optionsOf(question, text).find((option) => option.k === key);
  return option?.t ? `${option.k}. ${option.t}` : key;
};

export const truthOptions = (question) => (question.yn ? ['Yes', 'No', 'Not given'] : ['True', 'False', 'Not given']);

export const rightAnswers = (question) =>
  question.t === 'gap' ? question.s.match(/\{(.*?)\}/)[1].split('/') : [question.a];

export const answerText = (question, text, answer) =>
  question.t === 'opt' ? optionName(question, text, answer) : answer;

export const questionGroup = (question) =>
  question.t === 'opt' ? question.from : question.t === 'tfn' && question.yn ? 'yn' : question.t;

export const QUESTION_NAMES = {
  gap: 'gaps',
  mc: 'multiple choice',
  tfn: 'true, false, not given',
  yn: 'what the writer thinks',
  headings: 'headings',
  people: 'who says it',
  map: 'maps',
  words: 'summary with a box',
};

export const tally = (counts, key, ok) => {
  const count = (counts[key] ??= [0, 0]);
  count[0] += ok ? 1 : 0;
  count[1]++;
};

/** What an exercise of listening or reading says about each part of the skill: {"part 3": [4, 8], "gaps": [2, 3]}. */
export function marksByPart(text, right) {
  const counts = {};
  const add = (key, ok) => tally(counts, key, ok);
  text.q.forEach((question, i) => {
    if (text.part) add(`part ${text.part}`, right[i]);
    add(QUESTION_NAMES[questionGroup(question)], right[i]);
  });
  return counts;
}
