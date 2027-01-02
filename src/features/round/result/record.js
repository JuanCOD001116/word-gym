// What each answer changes in the round: what is saved, what comes back later and how hard the next ones are.
import { ANSWER_MODE, RETRY_KINDS } from '../../../core/exercises.js';
import { feedbackCard } from '../../../core/feedback-card.js';
import { app } from '../../../lib/dom.js';
import { newId } from '../../../lib/ids.js';
import { findWord } from '../../../store/answers.js';
import { markSeen } from '../../../store/bank.js';
import { adjustRepairLevel } from '../../../store/selection.js';
import { state } from '../../../store/state.js';

const MAX_RETRIES = 3;

/** The same word again, in another sentence. */
export const retry = ({ step, word, isSentence }, more) => ({
  r: word,
  kinds: isSentence && step.kind === 'verbs' ? ['verbs', 'fix'] : RETRY_KINDS[step.kind],
  not: step.x,
  again: true,
  ...(step.lock && { lock: step.lock }),
  ...more,
});

/** An answer that nobody can judge now. The morning review or his tutor decides it. */
export function waitingAnswer({ word, given, want, details, isSentence }, { forTutor = false } = {}) {
  const { gap, wantFull, hisFull, task, no } = details;
  return {
    item: word.item,
    of: word.item,
    result: 'wait',
    given,
    want,
    wait: 1,
    pend: {
      id: newId(),
      at: new Date().toISOString(),
      item: word.item,
      typed: hisFull || given,
      gap: gap && !wantFull ? { before: gap.before, answer: gap.answer, after: gap.after } : null,
      then: null,
      ...(wantFull && { want: wantFull, task: task || '', counts: !isSentence }),
      ...(forTutor && { tutor: true, note: no || '' }),
    },
  };
}

/** The exam gives no help and no answers until the end, and any mistake counts, as in the real one. */
export function recordExamAnswer(outcome) {
  const { step, word, result, details, given, want, form, errors, isSentence, isOtherValid, sentence } = outcome;
  const onlyCapitals = errors.length && errors.every((error) => error.kind === 'capital letter');
  const isRight = isOtherValid || result === 'right' || (result === 'unsure' && onlyCapitals);
  state.activity.answers.push({
    item: isSentence ? sentence || want : word.item,
    of: word.item,
    result: isRight ? 'right' : 'wrong',
    mode: ANSWER_MODE[step.kind],
    given,
    want,
    full: sentence,
    why: details.why,
    ...(outcome.measured && { det: outcome.measured }),
    task: details.task,
    hisFull: details.hisFull,
    wantFull: details.wantFull,
    noAsk: details.noAsk,
    reasons: details.reasons,
    ask1: app.querySelector('.ask')?.textContent.trim() || '',
    ...(isSentence && { fix: 1 }),
    ...(outcome.log && !isRight && { log: outcome.log }),
    ...(errors.length && !details.silent && { form }),
  });
  markSeen(step, isRight ? 'right' : 'wrong');
}

function recordWaiting(outcome) {
  const answer = waitingAnswer(outcome);
  state.activity.answers.push(answer);
  state.plates.push('wait');
  state.activity.steps.push(retry(outcome, { goal: true, waits: answer.pend.id }));
}

/** The word of the lesson, after an answer that waits: how he does now travels with it. */
function recordAfterWaiting(outcome) {
  const { step, result, errors, alt, given } = outcome;
  const { answers, sent, steps } = state.activity;
  const then = result === 'right' ? 'right' : 'unsure';
  const i = answers.findIndex((answer) => answer.pend?.id === step.waits);
  if (i >= sent) answers[i].pend.then = then;
  else answers.push({ bonus: 1, then: { id: step.waits, result: then } });
  const tries = step.n || 0;
  if ((result === 'wrong' || errors.length || alt) && tries < MAX_RETRIES) {
    steps.push(retry(outcome, { goal: true, counted: true, n: tries + 1, was: given || undefined }));
  }
}

/** The word that he used, ready for his vocabulary. Only if it is not more basic than the word of the lesson. */
function learnedWord({ word, alt, details, isPractice, levelsUp }) {
  const his = alt.a;
  if (isPractice || (levelsUp ?? 0) < 0 || !his.note) return null;
  const { sentence, target } = details;
  return {
    item: his.answer,
    type: word.type,
    meaning: word.meaning,
    example: sentence || '',
    topic: word.topic || '',
    cefr: his.cefr || '',
    watch_out: his.note,
    also: [{ answer: word.item, cefr: word.cefr || his.cefr || 'B2', gap: sentence ? target : '', note: his.note }],
  };
}

/** Another valid word: that word goes up, and the word of the lesson comes back at the end. */
function recordOtherValid(outcome) {
  const { word, alt, details, errors, form, isPractice } = outcome;
  const known = findWord(alt.a.answer);
  const learned = known ? null : learnedWord(outcome);
  outcome.raised = learned ? 'new' : known ? 'up' : '';
  if (!isPractice && (outcome.raised || errors.length || details.also)) {
    state.activity.answers.push({
      ...(outcome.raised && {
        item: known ? known.item : alt.a.answer,
        result: errors.length ? 'unsure' : 'right',
        mode: 'recall',
      }),
      bonus: 1,
      ...(errors.length && { form }),
      ...(learned && { learned }),
      ...(details.also && { also: { item: word.item, also: details.also } }),
    });
  }
  state.activity.steps.push(retry(outcome, { goal: true, practice: isPractice }));
}

/** The line of this answer in the round. */
function answerToSave(outcome, result) {
  const { step, word, details, given, want, form, errors, isSentence, sentence, measured } = outcome;
  const written = details.own ? given : sentence || want;
  return {
    item: isSentence ? written : word.item,
    of: word.item,
    result,
    mode: step.first || step.goal ? 'taught' : ANSWER_MODE[step.kind],
    given,
    ...(want && { want }),
    ...(isSentence && { fix: 1 }),
    ...(errors.length && !details.silent && { form }),
    ...(details.also && { also: { item: word.item, also: details.also } }),
    full: sentence,
    why: details.why,
    ...(measured && { det: measured }),
    ...(details.own && { card: cardOfSentence(outcome) }),
  };
}

/** His own sentence, corrected by Gemini, for his memory of feedback. */
function cardOfSentence({ word, given, errors, details: { use } }) {
  const { better, natural, note } = use;
  return feedbackCard({
    from: 'sentence',
    ask: `A sentence with "${word.item}"`,
    text: given,
    errors,
    better,
    natural,
    next: note,
  });
}

/** After a mistake, the word comes back before the end. */
function planRetry(outcome) {
  const { step, result, details, given, errors, alt, isPractice } = outcome;
  const tries = step.n || 0;
  const needsMore = result === 'wrong' || (errors.length && !details.own) || alt;
  if (state.activity.mode === 'check' || !needsMore || tries >= MAX_RETRIES) return;
  state.activity.steps.push(
    retry(outcome, {
      n: tries + 1,
      was: given || undefined,
      practice: isPractice,
      ...(step.goal && { goal: true, counted: true }),
    }),
  );
}

function recordNormal(outcome) {
  const { step, result, isPractice } = outcome;
  const counts = !isPractice && (!step.again || (step.goal && !step.counted));
  if (counts) {
    const saved = step.goal && result === 'wrong' ? 'unsure' : result;
    state.activity.answers.push(answerToSave(outcome, saved));
    state.plates.push(saved);
  }
  planRetry(outcome);
}

/** The mistake travels with its answer, or alone if that answer does not count. */
function recordLog({ step, word, log }) {
  const { answers } = state.activity;
  const last = answers.at(-1);
  if (last && last.of === word.item && !last.log && !last.bonus && !step.again) last.log = log;
  else answers.push({ bonus: 1, log });
}

/** Several right answers in a row make the next ones harder, and several wrong ones make them easier. */
function adjustDifficulty({ step, result, isOtherValid }) {
  const isRight = isOtherValid || result === 'right';
  const heat = state.activity.heat || 0;
  if (isRight) state.activity.heat = Math.max(0, heat) + 1;
  else state.activity.heat = result === 'wrong' ? Math.min(0, heat) - 1 : heat;
  markSeen(step, isRight ? 'right' : result);
  if (['fix', 'verbs'].includes(step.kind)) adjustRepairLevel(isRight);
}

/** In a lock of the story, a mistake opens when he gets it right without help, also in another try. */
function openLock({ step, isPerfect }) {
  const { locks } = state.activity;
  if (locks && step.lock && isPerfect && !locks.open.includes(step.lock)) locks.open.push(step.lock);
}

export function recordAnswer(outcome) {
  openLock(outcome);
  if (outcome.isWaiting) recordWaiting(outcome);
  else if (outcome.step.waits) recordAfterWaiting(outcome);
  else if (outcome.isOtherValid) recordOtherValid(outcome);
  else recordNormal(outcome);
  if (outcome.log) recordLog(outcome);
  if (!outcome.isWaiting) adjustDifficulty(outcome);
}

/** How many he has right one after the other. */
export function countRow({ step, isPerfect }) {
  if (!step.again || step.goal) state.activity.row = isPerfect ? (state.activity.row || 0) + 1 : 0;
  state.activity.best = Math.max(state.activity.best || 0, state.activity.row || 0);
}
