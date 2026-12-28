// The session that is open: its list of parts, and what each part starts.
import { TALK_KIND, weakestPart } from '../../core/areas.js';
import { isStructure, isTypable } from '../../core/word-state.js';
import { SAMPLE_MINE } from '../../demo/samples.js';
import { SESSION_LEVELS, SESSION_SOURCES } from './session-builder.js';
import { filterFor, planSession, SESSION_SKILLS, wordsOf } from './session-plan.js';
import { today } from '../../lib/dates.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { pickOne, shuffle } from '../../lib/random.js';
import { escapeHtml } from '../../lib/text.js';
import { noteError } from '../../services/error-log.js';
import { team } from '../../services/coach-team.js';
import { sampleAnswer } from '../../services/examiner.js';
import { explainGeminiError } from '../../services/gemini.js';
import { exercisesOf } from '../../store/bank.js';
import { keepSession, savedSession } from '../../store/flow.js';
import { shelfById } from '../../store/notes.js';
import { byUrgency } from '../../store/selection.js';
import { state } from '../../store/state.js';
import { areaOf, nextListening, nextReading } from '../../store/weak-points.js';
import { icon } from '../../ui/icons.js';
import { kilo } from '../../ui/kilo.js';
import {
  goHome,
  openDesk,
  openListening,
  openReading,
  openSpeaking,
  startActivity,
  trainWeakest,
} from '../../ui/navigation.js';
import { BACK_TO_PRACTISE, openPage, thinkingScreen } from '../../ui/page.js';

// ---------- the list ----------

function sourceName({ src: source, shelves }) {
  if (source !== 'notes') return SESSION_SOURCES.find(([name]) => name === source)[1];
  const titles = shelves.map((id) => shelfById(id)?.title).filter(Boolean);
  return shelves.length ? titles.join(', ') : 'All my notes';
}

function stepView({ t: title, m: minutes, skill, done }, i, isNext) {
  const [, picture] = SESSION_SKILLS.find(([name]) => name === skill);
  const result = done === true ? 'Done' : done; // "7 of 10 right"
  return html`<li class="${done ? 'done' : isNext ? 'now' : ''}">
    <span class="dot">${icon(done ? 'check' : picture)}</span>
    <button data-step="${i}">
      <b>${escapeHtml(title)}</b><small>${done ? escapeHtml(result) : `${minutes} min`}</small>
    </button>
  </li>`;
}

const finishedView = (count) =>
  html`<div class="end">
      ${kilo('cheer')}
      <h2>Session finished</h2>
      <p>${count} ${count === 1 ? 'part' : 'parts'}. What you failed comes back in the next days by itself.</p>
    </div>
    <button class="go" data-m="coach">Talk about it with the coach</button>
    <button data-go="practise" class="wide1">Build another one</button>`;

export function sessionView({ spec, steps }) {
  const next = steps.findIndex((step) => !step.done);
  const level = spec.push ? SESSION_LEVELS.find(([value]) => value === spec.push)[1] : 'At your level';
  return html`${BACK_TO_PRACTISE}
    <h2 style="margin-top:10px">Your session</h2>
    <p class="soft">${escapeHtml(sourceName(spec))}. ${level}.</p>
    <ol class="path">
      ${steps.map((step, i) => stepView(step, i, i === next)).join('')}
    </ol>
    ${next < 0 ? finishedView(steps.length) : '<button data-end="1" class="wide1">Leave this session</button>'}`;
}

// ---------- the parts ----------

export function startSession(spec) {
  const steps = planSession(spec);
  if (!steps.length) return goHome('There is nothing to practise with these options yet.', 'fb mid', 'practise');
  keepSession({ date: today(), spec: { ...spec }, steps });
  goHome(null, '', 'session');
  scrollTo(0, 0);
}

/** A round with the words of the session. more: whole sentences to write. */
function startSet(spec, { title, test = () => true, n, kinds = null, more }) {
  const isWanted = filterFor(spec);
  const filter = (word) => isWanted(word) && test(word);
  startActivity('set', { title: `My session: ${title}`, f: filter, n, kinds, more }, spec.push);
}

/** Four words to talk about: better the hard ones that he has already met. */
function wordsToSay(spec) {
  const words = wordsOf(spec).filter(isTypable);
  const met = shuffle(byUrgency(words.filter((word) => word.history?.length))).slice(0, 4);
  return met.length > 1 ? met : shuffle(words).slice(0, 4);
}

function wordsForText(spec) {
  const words = wordsOf(spec).map((word) => ({ next: today(), level: 0, history: [], ...word }));
  return shuffle(byUrgency(words)).slice(0, 9);
}

const PARTS = {
  words: (spec) =>
    startSet(spec, {
      title: 'words',
      test: (word) => !spec.skills.includes('grammar') || !isStructure(word),
      n: 10,
    }),
  grammar: (spec) =>
    startSet(spec, {
      title: 'grammar',
      test: (word) => isStructure(word) && exercisesOf(word).length > 0,
      n: 9,
      kinds: ['order', 'turn', 'pick', 'why', 'gap', 'verbs', 'use'],
    }),
  sentences: (spec) => startSet(spec, { title: 'sentences', test: () => false, n: 0, more: [{ n: 7 }] }),
  dictation: (spec) =>
    startSet(spec, {
      title: 'listen and write',
      test: isTypable,
      n: 5,
      kinds: ['listen'],
      more: [{ n: 4, kind: 'dictate' }],
    }),
  audio() {
    const listening = nextListening() || pickOne(state.listenings);
    if (listening) return openListening(listening, 'session');
    goHome('The listenings are not here yet. Try in a minute.', 'fb mid', 'session');
  },
  text() {
    const text = nextReading() || pickOne(state.readings);
    if (text) return openReading(text, 'session');
    goHome('The texts are not here yet. Try in a minute.', 'fb mid', 'session');
  },
  mytext: (spec) => openCustomText(wordsForText(spec), 7 + spec.push * 0.5),
  talk: (spec) => openSpeaking('words', 'session', wordsToSay(spec)),
  'talk-p2'() {
    const part = weakestPart(areaOf('speaking'))?.sub;
    openSpeaking(['part 1', 'part 3'].includes(part) ? TALK_KIND[part] : 'p2', 'session');
  },
  desk(spec) {
    const words = spec.src === 'all' ? [] : wordsOf(spec).filter((word) => word.type !== 'concept');
    openDesk('para', null, 'session', shuffle(words).slice(0, 5));
  },
  sounds: () => trainWeakest('sounds'),
};

export function openSessionStep(i) {
  const { spec, steps } = savedSession();
  state.flow = { type: 'session', i };
  return PARTS[steps[i].k](spec);
}

// ---------- a text made with his words ----------

const writingScreen = (words) => {
  const names = words.slice(0, 3).map((word) => html`<b>${escapeHtml(word.item)}</b>`);
  return thinkingScreen(
    'Writing a text for you',
    `With ${names.join(', ')} and more. A second reader answers the questions first, to be sure that they are fair. Less than a minute.`,
  );
};

const notWrittenView = (error) =>
  html`<div class="end">
      ${kilo('oops')}
      <h2>The text did not come out well</h2>
      <p>${explainGeminiError(error)}</p>
    </div>
    <button class="go" id="r1">Try again</button>
    <button id="r2" class="wide1">Read an IELTS text instead</button>`;

/** The writer makes the text and the reviewer solves it, before he sees it. */
async function openCustomText(words, level) {
  const page = openPage('Your text', () => goHome(null, '', 'session'));
  app.innerHTML = writingScreen(words);
  try {
    const text = state.isDemo
      ? await sampleAnswer(SAMPLE_MINE)
      : await team.composeText({ targets: words, level, id: `mine-${Date.now().toString(36)}` });
    if (state.activity === page) openReading(text, 'session');
  } catch (error) {
    noteError(error);
    if (state.activity !== page) return;
    app.innerHTML = notWrittenView(error);
    $('#r1').onclick = () => openCustomText(words, level);
    $('#r2').onclick = PARTS.text;
  }
}
