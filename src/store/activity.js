// The round that is open: what counts, what comes back and what is saved to continue later.
import { studyDay } from '../core/study-day.js';
import { state } from './state.js';

export const serializeSteps = (steps) =>
  steps.map(({ r: word, ex: _exercise, ...rest }) => ({ ...rest, item: word.item }));

export const countedAnswers = () => state.activity.answers.filter((answer) => !answer.bonus);

export const snapshot = () => {
  const { id, mode, title, exam, push, plan, i, answers, sent, total, flow, locks } = state.activity;
  return {
    flow,
    id,
    mode,
    title,
    exam,
    push,
    plan,
    i,
    answers,
    sent,
    total,
    ...(locks && { locks }),
    steps: serializeSteps(state.activity.steps),
    date: activityDay(),
  };
};

/** The day of the activity that is open. startedAt: for one that has just closed. */
export const activityDay = (startedAt = state.activity?.t ?? Date.now()) => studyDay(startedAt, Date.now());

export const minutesSpent = () => Math.max(1, Math.min(60, Math.round((Date.now() - state.activity.t) / 6e4)));

export const stepsToRepeat = () =>
  state.activity.steps.slice(state.activity.i + (state.activity.answered ? 1 : 0)).filter((step) => step.again);
