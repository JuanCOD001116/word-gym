// A round of new exercises: Gemini writes them, and a second reading checks each one.
import { BANK_KIND, buildExercise, exerciseId, fullSentence, GAP, PLAY_KIND, VERB } from '../../core/exercises.js';
import { today } from '../../lib/dates.js';
import { $, app } from '../../lib/dom.js';
import { BOOLEAN, listOfObjects, TEXT } from '../../lib/gemini-schema.js';
import { html } from '../../lib/html.js';
import { shuffle } from '../../lib/random.js';
import { escapeHtml, lettersOnly, normalize, tidy } from '../../lib/text.js';
import { askGemini } from '../../services/coach-team.js';
import { isGeminiResting } from '../../services/gemini.js';
import { queueRound, sendOutbox } from '../../services/outbox.js';
import { isOnHold } from '../../store/answers.js';
import { addToBank, exercisesOf } from '../../store/bank.js';
import { byUrgency, difficultyOf } from '../../store/selection.js';
import { state } from '../../store/state.js';
import { askForKey } from '../../ui/ask-for-key.js';
import { kilo } from '../../ui/kilo.js';
import { beginRound, goHome } from '../../ui/navigation.js';
import { closeActivity } from '../../ui/page.js';

const SOLVER_RULES =
  'You are a careful native English teacher. Solve each exercise. Give only what goes in the gap, exactly, or the full option. When the verbs are in [brackets], give their right forms separated by " / ". good: false if the English is unnatural or wrong, if the exercise makes no sense, or if a different answer or another of the options would also be possible there.';

const SOLVED = listOfObjects({ n: { type: 'INTEGER' }, answer: TEXT, good: BOOLEAN });
const NEW_EXERCISES = listOfObjects({
  item: TEXT,
  kind: { type: 'STRING', enum: Object.keys(BANK_KIND) },
  level: { type: 'INTEGER' },
  first: TEXT,
  sentence: TEXT,
  answer: TEXT,
  other: { type: 'ARRAY', items: TEXT },
  base: TEXT,
  wrong: listOfObjects({ text: TEXT, why: TEXT }),
  why: TEXT,
});

/** Gemini writes two exercises for each word. Only the ones that are well made go on. */
async function askWriter(words) {
  const request = words.map((word) => ({
    item: word.item,
    type: word.type,
    meaning: word.meaning,
    level: difficultyOf(word),
    avoid: exercisesOf(word).slice(-6).map(fullSentence).filter(Boolean),
  }));
  const written = await askGemini(
    'writer',
    state.exerciseRules,
    `Write 2 exercises for each item, of different kinds. For type grammar or connector use rephrase, choose, verbs and gap; for the rest, gap mostly, and rephrase or choose when it really fits. One at the level of the item and one a level above.\n${JSON.stringify(request)}`,
    NEW_EXERCISES,
    { temperature: 0.9, ms: 40000 },
  );
  return written.flatMap((draft) => {
    const word = words.find((one) => normalize(one.item) === normalize(String(draft.item)));
    if (!word) return [];
    try {
      return [{ word, exercise: { ...buildExercise(draft), by: 'gemini' } }];
    } catch {
      return []; // buildExercise says no to what is not complete
    }
  });
}

/** An exercise without its answer, for the second reader. */
function unsolved({ word, exercise }) {
  if (exercise.k === 'v') return exercise.s.replace(VERB, '[$1]');
  if (exercise.k === 'c') {
    const options = shuffle([exercise.a, ...exercise.no.map(([option]) => option)]);
    return `${exercise.s.replace('{}', '____')} OPTIONS: ${options.join('; ')}`;
  }
  const [, answer, clue] = exercise.s.match(GAP);
  const intro = exercise.k === 'r' ? `SAY THE SAME: ${exercise.from} > ` : `MEANING OF THE GAP: ${word.meaning}. `;
  return `${intro}${exercise.s.replace(GAP, '____')}${clue ? ` USE: ${clue}` : ` (starts with ${answer[0]})`}`;
}

const comparable = (text) => lettersOnly(tidy(text));

function isSolvedBy(exercise, answer) {
  if (exercise.k === 'v') {
    const wanted = [...exercise.s.matchAll(VERB)].map(([, , forms]) => forms.split('/').map(comparable));
    const given = answer.split('/').map(comparable).filter(Boolean);
    return wanted.length === given.length && wanted.every((forms, i) => forms.includes(given[i]));
  }
  const wanted = exercise.k === 'c' ? [exercise.a] : exercise.s.match(GAP)[1].split('/');
  return wanted.map(comparable).includes(comparable(answer));
}

/** Two readings: one writes, and another solves without seeing the answers. If they do not agree, it is thrown away. */
async function writeExercises(words) {
  const drafts = await askWriter(words);
  if (!drafts.length) throw new Error('no exercise is well made');
  const questions = drafts.map((draft, i) => `${i + 1}. ${unsolved(draft)}`).join('\n');
  const solved = await askGemini('reviewer', SOLVER_RULES, questions, SOLVED, { ms: 30000 });
  return drafts.filter(({ exercise }, i) => {
    const solution = solved.find((one) => one.n === i + 1);
    return !!solution?.good && isSolvedBy(exercise, solution.answer);
  });
}

const waitingScreen = (words) =>
  html`<div class="end wait">
    ${kilo('think')}
    <h2>Writing new exercises</h2>
    <p role="status">
      For
      ${words
        .slice(0, 3)
        .map((word) => html`<b>${escapeHtml(word.item)}</b>`)
        .join(', ')}
      and ${words.length - 3} more. A second reading checks that each one has a clear answer. It takes less than a
      minute.
    </p>
  </div>`;

function saveExercises(exercises) {
  for (const { word, exercise } of exercises) addToBank({ item: word.item, ex: [exercise] });
  queueRound({
    date: today(),
    round: 'new exercises',
    answers: [],
    bank: exercises.map(({ word, exercise }) => ({ item: word.item, ex: exercise })),
  });
  sendOutbox().catch(() => {}); // it stays on this device and goes with the next round
}

let lastRequest; // if he asks twice, only the last one opens

export async function freshRound() {
  if (state.isDemo) return goHome('Fresh rounds need your own repository and a Gemini key.', 'fb mid');
  if (!state.geminiKey) return askForKey();
  await state.bankReady;
  const pool = byUrgency(
    state.words.filter((word) => word.history.length && !isOnHold(word) && word.type !== 'concept'),
  );
  const words = [...pool.slice(0, 4), ...shuffle(pool.slice(4)).slice(0, 2)];
  if (words.length < 3) return goHome('Do a few rounds first: I need to know which words are hard for you.', 'fb mid');
  closeActivity();
  document.body.classList.remove('home');
  $('#nav').hidden = false;
  app.innerHTML = waitingScreen(words);
  const request = (lastRequest = {});
  const isStillWaiting = () => lastRequest === request && !state.activity;
  try {
    const exercises = await writeExercises(words);
    if (!isStillWaiting()) return;
    if (exercises.length < 4) throw new Error('too few exercises');
    saveExercises(exercises);
    beginRound({
      mode: 'fresh',
      title: 'Fresh round',
      steps: shuffle(exercises).map(({ word, exercise }) => ({
        r: word,
        kind: PLAY_KIND[exercise.k],
        x: exerciseId(exercise),
        l: exercise.l,
      })),
      plan: [],
      i: 0,
      answers: [],
      sent: 0,
      total: exercises.length,
    });
  } catch {
    if (!isStillWaiting()) return;
    const reason = isGeminiResting()
      ? 'The free limit of Gemini is used up for now. The Grammar lab has new exercises without it.'
      : 'Gemini did not answer well this time. Try again, or go to the Grammar lab.';
    goHome(reason, 'fb mid', 'practise');
  }
}
