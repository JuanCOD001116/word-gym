// A round begins, continues another day or is left.
import { $ } from '../../lib/dom.js';
import { autosave, savePausedRounds } from '../../services/outbox.js';
import { countedAnswers } from '../../store/activity.js';
import { findWord } from '../../store/answers.js';
import { state } from '../../store/state.js';
import { goHome, showQuestion } from '../../ui/navigation.js';
import { confirmLeaving, guardBackButton, RETURN_TABS } from '../../ui/page.js';

export function beginRound(round) {
  document.body.classList.remove('home', 'setup');
  state.activity = {
    id: Math.random().toString(36).slice(2),
    kinds: [],
    heat: 0,
    flow: state.flow,
    ...round,
    t: Date.now(),
  };
  state.flow = state.activity.flow || null;
  state.plates = state.activity.exam ? [] : countedAnswers().map((answer) => answer.result);
  document.body.classList.toggle('exam', !!state.activity.exam);
  document.body.classList.add('playing');
  $('#quit').hidden = false;
  $('#set').hidden = true;
  $('#title').textContent = state.activity.title;
  guardBackButton();
  showQuestion();
}

// A round he left. From the beginning: the same questions, nothing answered.
export function resumeRound(paused, restart) {
  const get = (saved) => saved.map(({ item, ...rest }) => ({ ...rest, r: findWord(item) }));
  const all = get(restart ? paused.plan : paused.steps);
  const at = restart ? 0 : paused.i;
  const steps = all.filter((step) => step.r);
  const i = all.slice(0, at).filter((step) => step.r).length;
  if (!steps.length || i >= steps.length) {
    savePausedRounds(
      state.pausedRounds.list.filter((one) => one.id !== paused.id),
      true,
    );
    return goHome('The words of that round have changed, so I took it off the list.');
  }
  beginRound({ ...paused, steps, i, answers: restart ? [] : paused.answers, sent: restart ? 0 : paused.sent });
  autosave(0);
}

function hasAnswersInText() {
  const written = [...document.querySelectorAll('#rq input[type=text]')].some((input) => input.value.trim());
  return !!$('#rq :checked') || written;
}

function askToLeaveText() {
  const leave = () => goHome(null, '', RETURN_TABS[state.activity.how] || 'ielts');
  if (state.activity.answered || !hasAnswersInText()) return leave();
  confirmLeaving('Leave this text?', 'Your answers here are not saved.', 'Leave', leave, 'Keep reading');
}

/** The Back button, on the screen or on the phone. */
export function askToLeave() {
  const { page, quit, reading, practice, i, answers, sent, title } = state.activity;
  if (page) return quit();
  if (reading) return askToLeaveText();
  if (practice || (!i && !answers.length)) return goHome();
  const unsaved = answers.slice(sent).filter((answer) => !answer.bonus).length;
  $('#lm').textContent = unsaved
    ? `You have ${unsaved} new ${unsaved === 1 ? 'answer' : 'answers'} in "${title}".`
    : `You have no new answers in "${title}".`;
  if (!$('#leave').open) $('#leave').showModal();
}
