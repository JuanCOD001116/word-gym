// Where the app starts: it connects the screens, the page and the saved memory.
import { flushChat } from './features/coach/chat-memory.js';
import { openCoach } from './features/coach/chat.js';
import { openFullPart } from './features/exam/full-exam.js';
import { goHome, refreshHome } from './features/home/home.js';
import { openLink } from './features/home/route.js';
import { showStreakNews } from './features/home/streak-news.js';
import { wakeWaitingWords } from './features/home/today.js';
import { openLessons } from './features/lessons/lessons.js';
import { deepenWord, openSentence } from './features/lessons/sentence.js';
import { openListening } from './features/listening/listening.js';
import { openNumbers } from './features/listening/numbers.js';
import { openSessionStep } from './features/practise/session.js';
import { trainWeakest } from './features/practise/weakest.js';
import { openReading } from './features/reading/reading.js';
import { connectLeaveDialog } from './features/round/leave-dialog.js';
import { askToLeave, beginRound } from './features/round/lifecycle.js';
import { packRound } from './features/round/pack.js';
import { showQuestion } from './features/round/question.js';
import { startActivity } from './features/round/start.js';
import { offlineScreen } from './features/settings/connection.js';
import { openSettings } from './features/settings/settings.js';
import { openSoundsRound } from './features/sounds/sounds.js';
import { openSpeaking } from './features/speaking/speaking.js';
import { openBox } from './features/story/box.js';
import { openChapter } from './features/story/chapter.js';
import { openTenQuestions } from './features/ten-questions/ten-questions.js';
import { connectPickBar } from './features/touch/pick-bar.js';
import { openWordCard } from './features/words/word-card.js';
import { openEssayPlan } from './features/writing/essay-plan.js';
import { openDesk } from './features/writing/writing.js';
import { drawBar, setStatus } from './ui/header.js';
import { watchDock } from './ui/dock-space.js';
import { openHelp } from './ui/help.js';
import { registerScreens } from './ui/navigation.js';
import { playOnClick } from './ui/pronunciation.js';
import { setTone, tone } from './ui/theme.js';
import { listenToErrors, noteError } from './services/error-log.js';
import { isGeminiResting } from './services/gemini.js';
import { explainGithubError } from './services/github.js';
import { loadMemory, onBankLoaded, openCopy, refreshMemory } from './services/memory.js';
import { takeMessageAnswers } from './services/message-answers.js';
import { queueRound, savePausedRounds, sendOutbox, sendTheRest, syncPausedRounds } from './services/outbox.js';
import { checkReminders } from './services/push.js';
import { canWorkOffline, serviceWorkerReady } from './services/service-worker.js';
import { canSpeak, startVoices } from './services/speech.js';
import { abilities } from './store/abilities.js';
import { state } from './store/state.js';
import { $, app } from './lib/dom.js';
import { localStore } from './lib/local-store.js';

// Everything the page listens to, whatever screen is open.
function connectPage() {
  watchDock();
  connectPickBar();
  app.addEventListener('click', playOnClick);
  app.addEventListener('click', (event) => {
    if (event.target.closest('#how') && state.activity) openHelp(state.activity.steps[state.activity.i]);
  });
  $('#wd').addEventListener('click', (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
    else playOnClick(event);
  });
  $('#set').onclick = () => openSettings();
  $('#quit').onclick = () => askToLeave();
  addEventListener('keydown', (event) => {
    if (/^[1-4]$/.test(event.key) && !/INPUT|TEXTAREA/.test(event.target.tagName) && !$('#leave').open) {
      app.querySelector(`.opts [data-n="${event.key}"]:not(:disabled)`)?.click();
    }
  });
  addEventListener('visibilitychange', () => {
    if (!document.hidden || !state.connection) return;
    flushChat();
    sendTheRest();
  });
  // he pressed a reminder and the app was already open
  navigator.serviceWorker?.addEventListener('message', ({ data }) => {
    if (data?.open && !state.activity) location.hash = data.open;
    if (data?.hasAnswers && state.isUpToDate) sendAll();
  });
  addEventListener('online', reconnect);
  addEventListener('hashchange', () => {
    if (!state.activity && location.hash && (state.connection || state.isDemo) && state.words.length) openLink();
  });
}

// The page was closed in the middle of a round: what he answered counts, and he can continue it.
function recoverLastRound() {
  const left = localStore.get('round', null);
  if (left?.answers?.length) {
    queueRound(packRound(left.date, left.title, null, left.answers));
    localStore.del('round');
  }
  for (const round of state.pausedRounds.list) {
    if (round.answers.length > round.sent) {
      queueRound(packRound(round.date, round.title, null, round.answers.slice(round.sent)));
      round.sent = round.answers.length;
      savePausedRounds(state.pausedRounds.list);
    }
  }
}

/** What needs the real memory, and not the copy. */
/** What he answered in the messages goes with the rest. */
const sendAll = () =>
  takeMessageAnswers()
    .catch(noteError)
    .then(() => state.outbox.length && sendOutbox())
    .catch(() => {}); // it stays on this device, and it goes later

function afterLoading() {
  state.isUpToDate = true;
  if (document.body.classList.contains('home')) showStreakNews();
  flushChat();
  sendTheRest();
  state.bankReady.then(checkReminders).catch(noteError);
  sendAll();
  syncPausedRounds();
  wakeWaitingWords();
}

const showKeyProblem = (error) => openSettings(explainGithubError(error));

/** The copy is on the screen, and GitHub brings what is new. */
const refresh = () =>
  refreshMemory()
    .then(() => state.isOffline || afterLoading())
    .catch((error) => (state.activity ? noteError(error) : showKeyProblem(error)));

/** The connection is back: what waits goes to GitHub, and the copy gives way to the real memory. */
async function reconnect() {
  if (state.isDemo || !state.connection) return;
  if (state.outbox.length) await sendOutbox().catch(() => {});
  if (state.isOffline) await refresh();
}

const MANY_SECONDS = 5000;

/** The first time on a device there is no copy: his words have to arrive. */
async function openWithoutCopy() {
  const slow = setTimeout(() => setStatus('Your connection is slow. Your words are still on their way…'), MANY_SECONDS);
  try {
    await loadMemory();
    openLink();
    afterLoading();
  } catch (error) {
    [401, 403, 404].includes(error.status) ? showKeyProblem(error) : offlineScreen(error);
  } finally {
    clearTimeout(slow);
  }
}

async function openApp() {
  if (!state.connection) return openSettings();
  const start = performance.now();
  if (await openCopy()) {
    openLink();
    refresh();
  } else await openWithoutCopy();
  await state.bankReady;
  const times = [...localStore.get('opens', []), Math.round(performance.now() - start)];
  localStore.set('opens', times.slice(-10));
}

listenToErrors();
registerScreens({
  goHome,
  startActivity,
  showQuestion,
  trainWeakest,
  openSettings,
  openCoach,
  openListening,
  openReading,
  openDesk,
  openSpeaking,
  openSoundsRound,
  openTenQuestions,
  beginRound,
  openLessons,
  openWordCard,
  openSentence,
  deepenWord,
  openLink,
  openNumbers,
  openEssayPlan,
  openSessionStep,
  openFullPart,
  openChapter,
  openBox,
  reconnect,
});
Object.assign(abilities, {
  canSpeak,
  canAskGemini: () => !!state.geminiKey && !state.isDemo && !isGeminiResting(),
});
onBankLoaded(refreshHome);
setTone(tone);
startVoices();
connectPage();
connectLeaveDialog();
drawBar();
recoverLastRound();
openApp();
if (canWorkOffline) serviceWorkerReady().catch(() => {}); // some browsers do not allow it in private windows
