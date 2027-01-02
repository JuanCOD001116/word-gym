// What is saved of a round: words go to the vocabulary, and mistakes when writing go to his list of mistakes.
import { tally } from '../../core/ielts-questions.js';
import { attemptToSave, diagnosisToSave } from '../../store/attempts.js';

/** Several lists, without the empty ones. */
const onlyFull = (lists) => Object.fromEntries(Object.entries(lists).filter(([, list]) => list.length));

/** What each answer measured, together: {"sentences": {"past simple": [2, 3]}}. */
function sumParts(answers) {
  const skills = {};
  for (const [skill, part, isRight] of answers.flatMap((answer) => answer.det || [])) {
    tally((skills[skill] ??= {}), part, isRight);
  }
  return skills;
}

export function packRound(date, round, minutes, answers) {
  const all = (field) => answers.map((answer) => answer[field]).filter(Boolean);
  const sentences = answers.filter((answer) => answer.fix);
  const logs = all('log');
  const skills = sumParts(answers);
  return {
    date,
    round,
    minutes,
    answers: answers
      .filter((answer) => answer.item && !answer.fix && !answer.wait)
      .map(({ item, result, mode }) => ({ item, result, mode })),
    ...onlyFull({ written: all('form'), pending: all('pend') }),
    ...(logs.length && {
      attempts: logs.map(attemptToSave),
      diagnoses: logs.filter((log) => log.cause).map(diagnosisToSave),
    }),
    ...onlyFull({ then: all('then'), learned: all('learned'), also: all('also'), feedback: all('card') }),
    ...(Object.keys(skills).length && { skills }),
    ...(sentences.length && {
      sentences: { right: sentences.filter((answer) => answer.result === 'right').length, total: sentences.length },
    }),
  };
}
