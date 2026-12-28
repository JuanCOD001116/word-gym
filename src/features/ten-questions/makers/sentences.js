// A sentence to repair, with the tenses that he fails most.
import { pickByScore } from '../../../core/areas.js';
import { canBeRepaired, fullSentence, VERB } from '../../../core/exercises.js';
import { closestVersion, rightVersions } from '../../../core/sentence-check.js';
import { tensesOf } from '../../../core/verb-tenses.js';
import { writtenBox } from './answer-boxes.js';
import { html } from '../../../lib/html.js';
import { shuffle } from '../../../lib/random.js';
import { bareText, escapeHtml } from '../../../lib/text.js';
import { exercisesOf, lastSeen } from '../../../store/bank.js';
import { sentenceTasks, tenseNeed } from '../../../store/selection.js';
import { state } from '../../../store/state.js';
import { sentenceWithIpa } from '../../../ui/pronunciation.js';
import { mistakeList } from '../../../ui/word-parts.js';

/** versions: the ways of writing it that are right. start: the text that he has to repair. */
function repairQuestion({ sentence, versions, start, item, why = '' }) {
  const question = { tag: 'Repair the sentence', sub: [] };
  const check = (text) => {
    const errors = closestVersion(text, versions, item, false).er.filter((error) => error.wrong !== error.right);
    question.lost = errors.filter((error) => error.kind === 'verb tense').map((error) => error.v);
    question.form = {
      text,
      errors: errors.map(({ v: _verb, ...error }) => error),
      exercise: 'Fix the sentence',
    };
    const reason = why ? html`<p>${escapeHtml(why)}</p>` : '';
    return [!errors.length, mistakeList(errors) + sentenceWithIpa(sentence) + reason];
  };
  question.draw = writtenBox({
    intro: '<p class="soft">Put the verbs in the right form, and write the capitals and the punctuation.</p>',
    check,
    rows: 3,
    start: bareText(start),
  });
  return question;
}

/** Without exercises of verbs: a sentence with no capitals and no punctuation. */
function plainSentence() {
  const task = sentenceTasks(1, 'fix')[0];
  const exercise = task && exercisesOf(task.r).find((one) => one.k === 's' && canBeRepaired(fullSentence(one)));
  if (!exercise) return null;
  const sentence = fullSentence(exercise);
  return repairQuestion({ sentence, versions: [sentence], start: sentence, item: task.r.item });
}

export function makeSentence(used) {
  const candidates = shuffle(state.words.filter((word) => word.history.length)).flatMap((word) =>
    exercisesOf(word)
      .filter((exercise) => exercise.k === 'v' && !used.has(exercise.id))
      .map((exercise) => ({ word, exercise })),
  );
  const chosen = pickByScore(candidates, ({ exercise }) => tenseNeed(exercise) - (lastSeen(exercise.id) ? 1 : 0));
  if (!chosen) return plainSentence();
  const { word, exercise } = chosen;
  used.add(exercise.id);
  return Object.assign(
    repairQuestion({
      sentence: fullSentence(exercise),
      versions: rightVersions(exercise),
      start: exercise.s.replace(VERB, (_, verb) => verb),
      item: word.item.slice(0, 60),
      why: exercise.why,
    }),
    { tenses: tensesOf(exercise), x: exercise.id, kind: 'verbs' },
  );
}
