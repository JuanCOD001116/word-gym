// Every button that starts something arrives here, with the name of what it starts.
import { freshRound } from './fresh-round.js';
import { planRound, stepsOf } from './rounds.js';
import { openSayItBetter } from '../feedback/train.js';
import { openStory } from '../story/story.js';
import { $, app, element } from '../../lib/dom.js';
import { pickOne } from '../../lib/random.js';
import { serializeSteps } from '../../store/activity.js';
import { state } from '../../store/state.js';
import { nextListening } from '../../store/weak-points.js';
import {
  beginRound,
  goHome,
  openBox,
  openCoach,
  openDesk,
  openLessons,
  openListening,
  openNumbers,
  openSpeaking,
  openTenQuestions,
  trainWeakest,
} from '../../ui/navigation.js';
import { closeActivity } from '../../ui/page.js';

const MAIN_SCREENS = [
  'ielts',
  'listening',
  'speaking',
  'writing',
  'weekly',
  'practise',
  'exam',
  'words',
  'progress',
  'session',
  'full',
  'sounds',
  'mistakes',
  'feedback',
  'plan',
];

const isInRound = () => !!state.activity && !state.activity.page;

async function waitForExercises() {
  if (Object.keys(state.bank).length || state.isDemo) return;
  const note = $('#wait1') || element('p', { id: 'wait1', className: 'soft' });
  note.textContent = 'Getting your exercises…';
  app.prepend(note);
  await state.bankReady;
  note.remove();
}

async function startListening() {
  await state.bankReady;
  const listening = nextListening() || pickOne(state.listenings);
  if (listening) return openListening(listening);
  goHome('The listenings are not here yet. Try in a minute.', 'fb mid');
}

async function startTalkOrDesk(mode) {
  await state.bankReady;
  if (!state.prompts.part1.length) return goHome('The topics are not here yet. Try in a minute.', 'fb mid');
  return mode === 'desk' ? openDesk('para') : openSpeaking(mode.slice('talk-'.length));
}

function startRound(mode, topic, push) {
  const plan = planRound(mode, topic, push);
  const total = plan.list.length + plan.cards.length + plan.sentences.length;
  if (mode === 'test' && plan.list.length < 6) {
    return goHome('The test needs six words that you have already practised. Do a few rounds first.', 'fb mid');
  }
  if (!total) {
    return goHome(mode === 'weak' ? 'Nothing is hard right now. Learn some new words.' : 'There is nothing here yet.');
  }
  const steps = stepsOf(mode, plan);
  beginRound({
    mode,
    title: plan.title,
    exam: plan.exam,
    push,
    steps,
    plan: serializeSteps(steps),
    i: 0,
    answers: [],
    sent: 0,
    total,
  });
}

export async function startActivity(mode, topic, push = 0) {
  if (mode === 'coach') return openCoach();
  await waitForExercises();
  if (mode === 'fresh') return freshRound();
  if (isInRound()) return; // he pressed twice
  if (mode.startsWith('best:')) {
    const [, area, minutes] = mode.split(':');
    return trainWeakest(area, Number(minutes) || 0);
  }
  if (state.activity) closeActivity();
  if (MAIN_SCREENS.includes(mode)) {
    scrollTo(0, 0);
    return goHome(null, '', mode);
  }
  if (mode === 'ten') return openTenQuestions();
  if (mode === 'better') return openSayItBetter();
  if (mode === 'story') return openStory();
  if (mode === 'box') return openBox();
  if (mode === 'learn') return openLessons(state.savedWords, 'words');
  if (mode === 'numbers') return openNumbers();
  if (mode === 'hear') return startListening();
  if (mode === 'desk' || mode.startsWith('talk-')) return startTalkOrDesk(mode);
  startRound(mode, topic, push);
}
