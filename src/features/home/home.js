// The main screen: the five sections at the bottom, and what each button of them does.
import { formatKilos } from '../../core/leveling.js';
import { stateOf } from '../../core/word-state.js';
import { beginSuggested } from '../coach/diagnosis.js';
import { examEvents, examTab, fullTab } from '../exam/full-exam.js';
import { sundayPart, sundayTab } from '../exam/sunday-exam.js';
import { startCountdown } from './countdown.js';
import { feedbackEvents, feedbackTab } from '../feedback/feedback.js';
import { offlineNote } from './offline-note.js';
import { showStreakNews } from './streak-news.js';
import { todayTab } from './today.js';
import { listeningTab } from '../listening/listening.js';
import { planTab } from '../plan/plan.js';
import { shelfSheet } from '../practise/notes.js';
import { practiseTab, sessionTab } from '../practise/practise.js';
import { connectBuilder } from '../practise/session-builder.js';
import { startSession } from '../practise/session.js';
import { openLesson } from '../practise/lesson.js';
import { topicSheet } from '../practise/topic-sheet.js';
import { weakestEvents } from '../practise/weakest.js';
import { mistakesEvents, mistakesTab } from '../progress/mistakes.js';
import { skillEvents, skillTab } from '../progress/skill-page.js';
import { progressTab } from '../progress/progress.js';
import { readingTab } from '../reading/reading.js';
import { reminderCardEvents } from '../reminders/reminders.js';
import { resumeRound } from '../round/lifecycle.js';
import { soundsTab } from '../sounds/sounds.js';
import { speakingEvents, speakingTab } from '../speaking/speaking.js';
import { storyEvents, storyTab } from '../story/archive.js';
import { wordEvents, wordsTab } from '../words/words.js';
import { writingTab } from '../writing/writing.js';
import { today } from '../../lib/dates.js';
import { $, app, onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { localStore } from '../../lib/local-store.js';
import { escapeHtml } from '../../lib/text.js';
import { useNews } from '../../services/memory.js';
import { recordRound, savePausedRounds, sendOutbox } from '../../services/outbox.js';
import { findWord } from '../../store/answers.js';
import { keepSession } from '../../store/flow.js';
import { unreadDecisions } from '../../store/selection.js';
import { state } from '../../store/state.js';
import { currentLevel, streak, totalKilos } from '../../store/streak.js';
import { icon } from '../../ui/icons.js';
import {
  openDesk,
  openEssayPlan,
  openListening,
  openReading,
  openSessionStep,
  openSettings,
  openSoundsRound,
  openWordCard,
  reconnect,
  startActivity,
} from '../../ui/navigation.js';
import { closeActivity, copyForTutor } from '../../ui/page.js';

const SECTIONS = [
  ['today', 'Today', 'sun'],
  ['practise', 'Practise', 'bell'],
  ['exam', 'Exam', 'exam'],
  ['words', 'Words', 'cards'],
  ['progress', 'Progress', 'bars'],
];

/** Every screen that can be inside the main one. */
const TABS = {
  today: todayTab,
  practise: practiseTab,
  session: sessionTab,
  sounds: soundsTab,
  ielts: readingTab,
  listening: listeningTab,
  speaking: speakingTab,
  writing: writingTab,
  exam: examTab,
  weekly: sundayTab,
  full: fullTab,
  words: wordsTab,
  progress: progressTab,
  mistakes: mistakesTab,
  skill: skillTab,
  feedback: feedbackTab,
  plan: planTab,
  story: storyTab,
};

/** The section that is lit when he is in a screen that is not one of the five. */
const SECTION_OF = {
  weekly: 'exam',
  full: 'exam',
  mistakes: 'progress',
  skill: 'progress',
  feedback: 'progress',
  plan: 'progress',
  story: 'today',
};

const isSection = (tab) => SECTIONS.some(([name]) => name === tab);

function openTab(tab) {
  goHome(null, '', tab);
  scrollTo(0, 0);
}

function drawNavigation() {
  const current = isSection(state.tab) ? state.tab : SECTION_OF[state.tab] || 'practise';
  $('#nav').hidden = false;
  $('#nav div').innerHTML = SECTIONS.map(
    ([name, label, picture]) =>
      html`<button data-tab="${name}" ${name === current ? 'aria-current="page"' : ''}>
        ${icon(picture)}${label}
      </button>`,
  ).join('');
  onClick('button', ({ tab }) => openTab(tab), $('#nav'));
}

/** What the tabs draw first: his streak, his level and how many words he has in each state. */
function summary() {
  const count = (name) => state.words.filter((word) => stateOf(word) === name).length;
  const kilos = totalKilos();
  return {
    mastered: count('mastered'),
    improving: count('getting there'),
    weak: count('not clear') + count('struggling'),
    streak: streak(),
    kilos,
    level: currentLevel(kilos),
  };
}

const stripView = ({ streak: { days, isDoneToday }, kilos, level }) =>
  html`<h1 class="sr">Word gym</h1>
    <div class="strip">
      <button class="chip fire ${isDoneToday ? 'lit' : ''}" data-go="progress" aria-label="Streak: ${days} days">
        ${icon('flame')}${days}</button
      ><button class="chip" data-go="progress" aria-label="Level ${level}, ${formatKilos(kilos)}">
        ${icon('weight')}${level}</button
      ><button class="chip coach" data-m="coach">${icon('chat')}Coach</button
      ><button id="gear" aria-label="Settings">${icon('gear')}</button>
    </div>`;

function deletePaused(position) {
  savePausedRounds(
    state.pausedRounds.list.filter((_, i) => i !== position),
    true,
  );
  goHome();
}

function markNewsAsRead() {
  const read = [...localStore.get('read', []), ...unreadDecisions().map((decision) => decision.id)];
  localStore.set('read', read.slice(-120));
  goHome();
}

function saveExamDate(event) {
  event.preventDefault();
  const exam = $('#gd').value;
  if (!exam) return;
  const isNewPlan = !state.goal?.from || state.goal.exam < today();
  const goal = {
    exam,
    sure: $('#gs').checked,
    band: state.goal?.band || 7,
    minutes: Number($('#gm').value),
    from: isNewPlan ? today() : state.goal.from,
  };
  recordRound({ date: today(), round: 'exam date', answers: [], goal });
  if (!state.isDemo) sendOutbox().catch(() => {}); // it stays on this device and goes with the next round
  goHome(null, '', 'plan');
}

function endSession() {
  keepSession(null);
  goHome(null, '', 'practise');
}

/** The data-* of a button says what it does, so any tab can use any of these. */
const BUTTONS = {
  '#gear': () => openSettings(),
  '#again': () => reconnect(),
  '#rd': markNewsAsRead,
  '#tutor': ({ copy }, button) => copyForTutor($('small', button), copy),
  '[data-go]': ({ go }) => openTab(go),
  '[data-m]': ({ m: mode }) => startActivity(mode),
  '[data-t]': ({ t: topic }) => topicSheet(topic),
  '[data-r]': ({ r: id }) => openReading(state.readings.find((text) => text.id === id)),
  '[data-l]': ({ l: id }) => openListening(state.listenings.find((listening) => listening.id === id)),
  '[data-talk]': ({ talk }) => startActivity(`talk-${talk}`),
  '[data-desk]': ({ desk }) => state.prompts.task2.length && openDesk(desk),
  '[data-plan1]': () => state.prompts.task2.length && openEssayPlan(),
  '[data-lab]': ({ lab }) => openSoundsRound(lab),
  '[data-lesson]': ({ lesson }) => openLesson(lesson),
  '[data-sun]': ({ sun }) => sundayPart(sun),
  '[data-w0]': ({ w0: item }) => openWordCard(findWord(item)),
  '[data-shelf]': ({ shelf }) => shelfSheet(shelf),
  '[data-step]': ({ step }) => openSessionStep(Number(step)),
  '[data-end]': endSession,
  '[data-act1]': () => beginSuggested(state.dayPlan.pick.activity, state.dayPlan.pick.topic),
  '[data-view]': ({ view }) => {
    state.practiseView = view;
    goHome(null, '', 'practise');
  },
  // the rounds that he left: continue, from the beginning, delete
  '[data-c]': ({ c: i }) => resumeRound(state.pausedRounds.list[i]),
  '[data-b]': ({ b: i }) => resumeRound(state.pausedRounds.list[i], true),
  '[data-x]': ({ x: i }) => deletePaused(Number(i)),
};

function connectButtons() {
  for (const [selector, action] of Object.entries(BUTTONS)) onClick(selector, action);
  if ($('#gf')) $('#gf').onsubmit = saveExamDate;
  connectBuilder(startSession);
  examEvents();
  mistakesEvents();
  speakingEvents();
  skillEvents();
  feedbackEvents();
  storyEvents();
  weakestEvents();
  reminderCardEvents();
  if (state.tab === 'words') wordEvents();
}

/** note: a message over the screen, with the class "look". tab: the screen, or the same one if there is none. */
export function goHome(note, look = 'err', tab) {
  closeActivity();
  useNews();
  if (tab) state.tab = tab;
  if (!['session', 'full'].includes(tab)) state.flow = null;
  else if (note) state.tab = 'today';
  document.body.classList.add('home');
  document.body.classList.remove('setup');
  drawNavigation();
  const numbers = summary();
  app.innerHTML =
    stripView(numbers) +
    offlineNote() +
    (note ? html`<p class="${look}">${escapeHtml(note)}</p>` : '') +
    TABS[state.tab](numbers);
  connectButtons();
  startCountdown();
  showStreakNews();
}

/** New material arrived. The main screen is drawn again only if nothing is open and he is not writing. */
export function refreshHome() {
  const isAtHome = !state.activity && document.body.classList.contains('home') && !$('#nav').hidden;
  const isBusy = $('dialog[open]') || $('#wi')?.value || state.tab === 'words';
  if (isAtHome && !isBusy) goHome(null, '');
}
