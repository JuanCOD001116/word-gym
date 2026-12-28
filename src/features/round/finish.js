// The end of a round: it is saved, and he sees what to review and what comes next.
import { kilosFor } from '../../core/leveling.js';
import { coachBox } from '../coach/diagnosis.js';
import { dayPath } from '../home/day-path.js';
import { missionsLeft, nextReward } from '../home/rewards.js';
import { finishLock } from '../story/lock.js';
import { packRound } from './pack.js';
import { reviewView } from './review.js';
import { connectSecondLook } from './second-look.js';
import { $, app } from '../../lib/dom.js';
import {
  recordActivity,
  recordRound,
  saveAndReport,
  savePausedRounds,
  syncPausedRounds,
} from '../../services/outbox.js';
import { playEffect } from '../../services/sound-effects.js';
import { activityDay, countedAnswers, minutesSpent } from '../../store/activity.js';
import { findWord } from '../../store/answers.js';
import { finishFlowStep, nextInFlow } from '../../store/flow.js';
import { state } from '../../store/state.js';
import { currentLevel, newStreakDays, totalKilos } from '../../store/streak.js';
import { drawBar, dropPlates, setStatus } from '../../ui/header.js';
import { beginRound, goHome, startActivity } from '../../ui/navigation.js';
import { closeActivity } from '../../ui/page.js';

const isRight = (answer) => answer.result === 'right';

/** The kilos of these answers. Another valid word (bonus) can win, but it never loses. */
const kilosOf = (answers) =>
  kilosFor(
    answers.filter((answer) => answer.item && isRight(answer)).length,
    answers.filter((answer) => answer.item && !answer.bonus && !isRight(answer)).length,
  );

const SHORTEST_ACTIVITY = 5; // looking at one word is not yet an activity

function saveNewAnswers({ title, answers, sent, t: startedAt }, minutes) {
  const fresh = answers.slice(sent);
  const save = answers.length >= SHORTEST_ACTIVITY ? recordActivity : recordRound;
  if (fresh.length) save(packRound(activityDay(startedAt), title, minutes, fresh), startedAt);
  return fresh;
}

function whatComesNext(title) {
  const step = nextInFlow();
  if (step) return step;
  if (title === 'Sunday language') return { m: 'weekly', t: 'back to the Sunday exam' };
  const steps = dayPath();
  return nextReward(steps) || steps.find((option) => !option.done && option.m);
}

/** The same mistakes again, now. They do not change his progress: he has just seen the answers. */
function practiseMistakes(mistakes) {
  const steps = mistakes
    .map((answer) => ({
      r: findWord(answer.of || answer.item),
      ...(answer.fix && { kinds: ['fix', 'verbs'] }),
      again: true,
      practice: true,
    }))
    .filter((step) => step.r);
  beginRound({
    mode: 'practice',
    practice: true,
    title: 'Practice',
    steps,
    plan: [],
    i: 0,
    answers: [],
    sent: 0,
    total: 0,
  });
}

function connectReview({ answers, bad, next }) {
  $('#again').onclick = () => startActivity(next ? next.m : 'today');
  $('#hm').onclick = () => {
    goHome(null, '', 'today');
    scrollTo(0, 0);
  };
  app.querySelectorAll('[data-ap]').forEach((button) => connectSecondLook(button, answers[button.dataset.ap]));
  if ($('#re')) $('#re').onclick = () => practiseMistakes(bad);
}

export async function finishRound() {
  const activity = state.activity;
  const answers = countedAnswers();
  const minutes = minutesSpent();
  savePausedRounds(state.pausedRounds.list.filter((round) => round.id !== activity.id));
  closeActivity();
  if (activity.practice) {
    return goHome(
      'Practice finished. It does not change your progress, because you had just seen the answers.',
      'fb ok',
    );
  }
  if (!answers.length) return goHome();

  const good = answers.filter(isRight);
  const waiting = answers.filter((answer) => answer.wait);
  const bad = answers.filter((answer) => !isRight(answer) && answer.result !== 'wait');
  const decided = answers.length - waiting.length;
  const fresh = saveNewAnswers(activity, minutes);
  finishFlowStep(`${good.length} of ${decided} right`);
  if (activity.locks) return finishLock(activity.locks);
  const streakDays = state.isDemo ? 0 : newStreakDays();
  const round = {
    answers,
    good,
    bad,
    waiting,
    decided,
    isTest: activity.mode === 'test',
    levelBefore: currentLevel(totalKilos() - (fresh.length ? kilosOf(fresh) : 0)),
    level: currentLevel(),
    kilosWon: kilosFor(good.length, answers.length - good.length),
    bestRow: activity.best || 0,
    streakDays,
    isDayDone: !!streakDays || dayPath().every((step) => step.done),
    next: whatComesNext(activity.title),
    left: missionsLeft(dayPath()),
  };

  state.plates = answers.map((answer) => answer.result);
  drawBar(answers.length, false, good.length >= answers.length * 0.5 ? 'cheer' : 'happy');
  setStatus(`${good.length} of ${decided} right${waiting.length ? `, ${waiting.length} to decide` : ''}`);
  scrollTo(0, 0);
  document.body.classList.remove('home');
  app.innerHTML = reviewView(round);
  connectReview(round);
  playEffect('end');
  const isPerfect = good.length === answers.length && answers.length > 4;
  if (streakDays || round.level > round.levelBefore || isPerfect) dropPlates();

  const bonusLogs = activity.answers.filter((answer) => answer.bonus).map((answer) => answer.log);
  coachBox($('#cb'), [...answers.map((answer) => answer.log), ...bonusLogs].filter(Boolean));
  await saveAndReport($('#sv'));
  syncPausedRounds();
}
