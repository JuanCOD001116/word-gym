// Shows the question that comes now in the round. Each kind of question has its own file in questions/.
import { finishRound } from './finish.js';
import { drawProgress } from './progress-line.js';
import { askMeaning, askWhatToSay, askWhichFits, askWhichWord, askWhyWrong } from './questions/choices.js';
import { askDictation } from './questions/dictation.js';
import { askGap } from './questions/gap.js';
import { showNewWord } from './questions/new-word.js';
import { askOrder } from './questions/order.js';
import { askOwnSentence } from './questions/own-sentence.js';
import { askRepair } from './questions/repair.js';
import { chooseExercise } from '../../store/selection.js';
import { state } from '../../store/state.js';

const QUESTIONS = {
  card: showNewWord,
  meaning: askMeaning,
  choose: askWhichWord,
  say: askWhatToSay,
  pick: askWhichFits,
  why: askWhyWrong,
  order: askOrder,
  fix: askRepair,
  verbs: askRepair,
  dictate: askDictation,
  use: askOwnSentence,
  gap: askGap,
  turn: askGap, // say it another way
  listen: askGap,
  recall: askGap,
};

export function showQuestion() {
  const step = state.activity.steps[state.activity.i];
  if (!step) return finishRound();
  chooseExercise(step); // it can change the kind of the question
  state.activity.answered = false;
  state.activity.shownAt = Date.now();
  drawProgress();
  scrollTo(0, 0);
  (QUESTIONS[step.kind] || askGap)(step);
}
