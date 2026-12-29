// The tab Practise: build a session, or go straight to a skill, a section of his notes or a topic.
import { TOPIC_LEVELS } from '../../core/leveling.js';
import { STATE_SCORE, stateOf } from '../../core/word-state.js';
import { notesList } from './notes.js';
import { builderView } from './session-builder.js';
import { sessionView } from './session.js';
import { html } from '../../lib/html.js';
import { capitalize, escapeHtml, slug } from '../../lib/text.js';
import { canSpeak } from '../../services/speech.js';
import { isListeningDone, isReadingDone } from '../../store/exam-progress.js';
import { savedSession } from '../../store/flow.js';
import { topicLevel } from '../../store/selection.js';
import { state } from '../../store/state.js';
import { weakMap } from '../../store/weak-points.js';
import { lessonsList } from '../../ui/growth.js';
import { icon, topicIcon } from '../../ui/icons.js';
import { levelBadge } from '../../ui/word-parts.js';

const VIEWS = {
  build: ['Session', buildView],
  skills: ['Skills', skillsView],
  notes: ['Notes', notesView],
  topics: ['Topics', topicsView],
};
const FIRST_TOPICS = 12;

const viewButtons = () =>
  html`<div class="pills" role="group" aria-label="What to practise">
    ${Object.entries(VIEWS)
      .map(
        ([name, [label]]) =>
          html`<button data-view="${name}" aria-pressed="${state.practiseView === name}">${label}</button>`,
      )
      .join('')}
  </div>`;

/** weak: how many of his words are hard now. */
export function practiseTab({ weak }) {
  const [, view] = VIEWS[state.practiseView];
  return viewButtons() + view(weak);
}

export function sessionTab() {
  const session = savedSession();
  return session ? sessionView(session) : practiseTab({ weak: 0 });
}

function buildView() {
  return html`<section class="coach1 full1">
      <h2>Everything, weakest first</h2>
      <p>A bit of each thing, with more time for what you need most, and always something new.</p>
      <button class="go" data-m="ten">Ten questions, about 10 min</button>
      <button class="wide1" data-allweak="1">A whole session, about ${state.sessionSpec.min} min</button>
    </section>
    ${builderView()}`;
}

function notesView() {
  return html`<p>
      The sections of your notebooks, your classes and your tests. Open one to read it or to practise only that.
    </p>
    ${state.shelves.length ? notesList() : '<p class="soft">Your notes are not here yet. Try in a minute.</p>'}`;
}

// ---------- the skills ----------

const newOnes = (count, name) =>
  count ? `${count} new ${count === 1 ? name : `${name}s`}` : 'All done. More are coming';

/** [tab, icon, label, details], the weakest first. */
function skills() {
  const newListenings = state.listenings.filter((listening) => !isListeningDone(listening)).length;
  const newReadings = state.readings.filter((text) => !isReadingDone(text)).length;
  const list = [
    ['listening', 'ear', 'Listening', newOnes(newListenings, 'audio')],
    ['speaking', 'chat', 'Speaking', 'Your voice, corrected'],
    ['ielts', 'book', 'Reading', newOnes(newReadings, 'text')],
    ['writing', 'pen', 'Writing', 'With the four bands'],
    ['sounds', 'sound', 'Pronunciation', 'Sounds, stress and linking'],
  ];
  const order = weakMap().map(({ area }) => (area === 'reading' ? 'ielts' : area));
  list.sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
  list[0][3] = 'Your weakest now';
  return list;
}

const modes = (weak) => [
  ['new', 'plus', 'New words', `${state.waitingWords.length} waiting`],
  ['weak', 'bell', 'Hard ones', `${weak} to train`],
  ['listen', 'sound', 'Listen and write', 'Different voices'],
  ['check', 'ask', 'What do I know?', 'Finds your level'],
  ['lab', 'branch', 'Grammar lab', 'Structures and connectors'],
  ['write', 'wrench', 'Repair shop', 'Verbs, spelling, commas'],
];

const modeButton = (attributes, picture, label, details) =>
  html`<button ${attributes}>
    ${icon(picture, 1)}<span><b>${label}</b><small>${details}</small></span>
  </button>`;

function skillsView(weak) {
  const isOff = (mode) => (mode === 'listen' && !canSpeak ? 'disabled' : '');
  return html`<h2 style="margin-top:10px">The four skills</h2>
    <div class="modes">
      ${skills()
        .map(([tab, ...rest]) => modeButton(`data-go="${tab}"`, ...rest))
        .join('')}
    </div>
    <h2>Words and grammar</h2>
    <div class="modes">
      ${modes(weak)
        .map(([mode, ...rest]) => modeButton(`data-m="${mode}" ${isOff(mode)}`, ...rest))
        .join('')}
      ${modeButton('data-m="fresh" class="wide"', 'spark', 'Fresh round', 'Gemini writes new exercises for your hard words')}
    </div>
    ${lessonsList('repair', 'lab')}`;
}

// ---------- the topics ----------

/** How each topic goes: the ones that he has started, the weakest first, and then the new ones. */
function topicSummaries() {
  const topics = {};
  const topicOf = (word) => (topics[word.topic || 'other'] ??= { seen: [], waiting: 0 });
  for (const word of state.words) topicOf(word).seen.push(STATE_SCORE[stateOf(word)]);
  for (const word of state.waitingWords) topicOf(word).waiting++;
  return Object.entries(topics)
    .map(([name, { seen, waiting }]) => ({
      name,
      waiting,
      seen: seen.length,
      score: seen.length ? Math.round(seen.reduce((a, b) => a + b, 0) / seen.length) : 0,
    }))
    .sort((a, b) => (b.seen > 0) - (a.seen > 0) || a.score - b.score || b.waiting - a.waiting);
}

function topicButton({ name, seen, waiting }) {
  const level = topicLevel(name);
  const details = seen ? `${TOPIC_LEVELS[level - 1]}. ${seen} seen, ${waiting} waiting` : `${waiting} to discover`;
  return html`<button class="tp" data-t="${slug(name)}">
    ${topicIcon(name)}
    <div>
      <span>${escapeHtml(capitalize(name))}${seen ? levelBadge(level) : '<em>New</em>'}</span><small>${details}</small>
    </div>
  </button>`;
}

const lessonButton = ({ guide, level, intro }) =>
  html`<button class="tp" data-t="${slug(guide)}">
    ${icon('book', 1)}
    <div>
      <span>${escapeHtml(capitalize(guide))}<em>${level}</em></span
      ><small>${escapeHtml(intro.slice(0, 70))}${intro.length > 70 ? '…' : ''}</small>
    </div>
  </button>`;

function topicsView() {
  const lessons = Object.values(state.guides).filter((guide) => guide.level);
  const topics = topicSummaries();
  const buttons = topics.map(topicButton);
  return html`${
      lessons.length
        ? html`<h2 style="margin-top:10px">Lessons</h2>
            <p class="soft small">Short and clear: how it works, with examples, and then practice.</p>
            <div class="topics">${lessons.map(lessonButton).join('')}</div>`
        : ''
    }
    <h2>Topics, weakest first</h2>
    <p class="soft small">Each topic has four levels. It goes up when you do well, and down when it is too hard.</p>
    <div class="topics">${buttons.slice(0, FIRST_TOPICS).join('')}</div>
    ${
      topics.length > FIRST_TOPICS
        ? html`<details>
            <summary>All the topics (${topics.length})</summary>
            <div class="topics" style="margin-top:8px">${buttons.slice(FIRST_TOPICS).join('')}</div>
          </details>`
        : ''
    }`;
}
