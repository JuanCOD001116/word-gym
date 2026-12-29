// What he picks while he reads: the AI reads the sentence, finds the whole expression and it goes to his vocabulary.
import { team } from './coach-team.js';
import { noteError } from './error-log.js';
import { queueRound, recordRound } from './outbox.js';
import { addToList } from './saved-list.js';
import { today } from '../lib/dates.js';
import { applyRound } from '../store/apply-round.js';
import { findWord } from '../store/answers.js';
import { state } from '../store/state.js';

const TOPIC = 'found while reading';

const answers = new Map(); // the same touch is never asked twice

/** { item, type, cefr, meaning, pieces }: the expression, with its meaning in that sentence. */
export function findExpression(picked) {
  const name = `${picked.start} ${picked.end} ${picked.sentence}`;
  if (!answers.has(name)) {
    const answer = team.find(picked);
    answers.set(name, answer);
    answer.catch(() => answers.delete(name));
  }
  return answers.get(name);
}

export const canFind = () => !state.isDemo && !!state.geminiKey;

const wordOf = ({ item, type, cefr, meaning }, sentence) => ({
  ...{ item, type, meaning, topic: TOPIC, example: sentence, seen_in: sentence },
  ...(cefr && { cefr }),
});

/** It has its meaning and its example, so it is in his vocabulary now. */
export function learn(found, sentence) {
  recordRound({ date: today(), round: 'word saved', answers: [], learned: [wordOf(found, sentence)] });
}

/** The expression takes the place of the words that he picked. */
function clean(picked, found) {
  const round = { date: today(), round: 'word saved', answers: [], unwanted: [picked.text] };
  if (!findWord(found.item)) round.learned = [wordOf(found, picked.sentence)];
  queueRound(round);
  applyRound(round);
}

/**
 * His words go to his list now, as he picked them, so nothing is lost. Then the AI cleans them, without telling him
 * anything. Returns { text, found }, where found is a promise: the expression, or null if they stay on the list.
 */
export function keepForLater(picked) {
  addToList(picked.text);
  const found = !canFind()
    ? Promise.resolve(null)
    : findExpression(picked)
        .then((expression) => {
          clean(picked, expression);
          return expression;
        })
        .catch((error) => {
          noteError(error);
          return null;
        });
  return { text: picked.text, found };
}
