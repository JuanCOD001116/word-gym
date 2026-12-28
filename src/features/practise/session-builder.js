// The builder of sessions: he touches what he wants, and the button says what will come out.
import { planSession, SESSION_SKILLS, totalMinutes } from './session-plan.js';
import { $, onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { localStore } from '../../lib/local-store.js';
import { escapeHtml } from '../../lib/text.js';
import { currentSession } from '../../store/flow.js';
import { shelfGroups, shelfWords } from '../../store/notes.js';
import { state } from '../../store/state.js';
import { icon } from '../../ui/icons.js';
import { goHome } from '../../ui/navigation.js';

export const SESSION_SOURCES = [
  ['all', 'Everything'],
  ['notes', 'My notes'],
  ['hard', 'Hard ones'],
  ['new', 'New ones'],
  ['saved', 'What I saved'],
];

export const SESSION_LEVELS = [
  [-1, 'Easier'],
  [0, 'My level'],
  [1, 'Harder'],
];

const MINUTES = [10, 20, 30, 45, 60];
const ALL_SKILLS = SESSION_SKILLS.map(([name]) => name);

const openGroups = new Set(); // the groups of notes that he has opened, to draw them open again

const pill = (action, value, label, isOn) =>
  html`<button type="button" data-${action}="${escapeHtml(value)}" aria-pressed="${isOn}">${label}</button>`;

const pills = (content) => html`<div class="pills wrap">${content}</div>`;

function groupView(group) {
  const chosen = state.sessionSpec.shelves;
  const shelves = state.shelves.filter((shelf) => shelf.group === group);
  const count = shelves.filter((shelf) => chosen.includes(shelf.id)).length;
  const sections = shelves.map((shelf) => {
    const label = html`${escapeHtml(shelf.title)} <small>${shelfWords(shelf).length || ''}</small>`;
    return pill('sh', shelf.id, label, chosen.includes(shelf.id));
  });
  return html`<details data-g="${escapeHtml(group)}" ${openGroups.has(group) ? 'open' : ''}>
    <summary>${escapeHtml(group)}${count ? html` <b>${count}</b>` : ''}</summary>
    ${pills(pill('grp', group, 'All of it', count === shelves.length) + sections.join(''))}
  </details>`;
}

function notesView() {
  const count = state.sessionSpec.shelves.length;
  const groups = shelfGroups().map(groupView).join('');
  return html`<div class="shelf">
    ${state.shelves.length ? groups : '<p class="soft">Your notes are not here yet. Try in a minute.</p>'}
    <p class="soft small">
      ${
        count
          ? html`${count} ${count === 1 ? 'section' : 'sections'} chosen.
              <button type="button" class="link" id="sh0">Clear</button>`
          : 'Nothing chosen: all your notes, mixed.'
      }
    </p>
  </div>`;
}

function startLabel(plan) {
  if (plan.length) {
    return `Start: ${plan.length} ${plan.length === 1 ? 'part' : 'parts'}, about ${totalMinutes(plan)} min`;
  }
  return state.sessionSpec.skills.length ? 'There is nothing here with these options' : 'Choose at least one skill';
}

/** "Words, Listening, then Reading" */
const inOneLine = (titles) => titles.join(', ').replace(/, ([^,]*)$/, ', then $1');

function footerView() {
  const plan = state.sessionSpec.skills.length ? planSession(state.sessionSpec) : [];
  return html`<button class="go" id="b1" ${plan.length ? '' : 'disabled'}>${startLabel(plan)}</button>
    ${plan.length ? html`<p class="soft small">${inOneLine(plan.map((activity) => activity.t))}.</p>` : ''}
    ${currentSession() ? '<button id="b2" class="wide1">Continue my last session</button>' : ''}`;
}

export function builderView() {
  const { skills, src: source, push: level, min: minutes } = state.sessionSpec;
  const skillPills = SESSION_SKILLS.map(([name, picture, label]) =>
    pill('sk', name, icon(picture) + label, skills.includes(name)),
  );
  const mixPill = pill('mix', 1, `${icon('spark')}Mix it all`, skills.length === ALL_SKILLS.length);
  return html`<section class="build">
    <h2>Build your session</h2>
    <h3>Skills</h3>
    ${pills(skillPills.join('') + mixPill)}
    <h3>With</h3>
    ${pills(SESSION_SOURCES.map(([name, label]) => pill('src', name, label, source === name)).join(''))}
    ${source === 'notes' ? notesView() : ''}
    <h3>Level</h3>
    ${pills(SESSION_LEVELS.map(([value, label]) => pill('push', value, label, level === value)).join(''))}
    <h3>Time</h3>
    ${pills(MINUTES.map((value) => pill('min', value, `${value} min`, minutes === value)).join(''))}
    <div id="bd">${footerView()}</div>
  </section>`;
}

const toggle = (list, value) => (list.includes(value) ? list.filter((one) => one !== value) : [...list, value]);

/** What each button changes in the session. */
const CHANGES = {
  sk: (spec, skill) => {
    const chosen = toggle(spec.skills, skill);
    spec.skills = ALL_SKILLS.filter((name) => chosen.includes(name)); // always in the same order
  },
  mix: (spec) => {
    spec.skills = spec.skills.length === ALL_SKILLS.length ? ['words'] : [...ALL_SKILLS];
  },
  src: (spec, source) => {
    spec.src = source;
  },
  push: (spec, level) => {
    spec.push = Number(level);
  },
  min: (spec, minutes) => {
    spec.min = Number(minutes);
  },
  sh: (spec, shelf) => {
    spec.shelves = toggle(spec.shelves, shelf);
  },
  grp: (spec, group) => {
    const ids = state.shelves.filter((shelf) => shelf.group === group).map((shelf) => shelf.id);
    const others = spec.shelves.filter((id) => !ids.includes(id));
    spec.shelves = ids.every((id) => spec.shelves.includes(id)) ? others : [...others, ...ids];
  },
};

/** onStart gets the session that he has built. */
export function connectBuilder(onStart) {
  const box = $('.build');
  if (!box) return;
  const redraw = () => {
    localStore.set('spec', state.sessionSpec);
    const place = scrollY;
    box.outerHTML = builderView();
    connectBuilder(onStart);
    scrollTo(0, place);
  };
  for (const [action, change] of Object.entries(CHANGES)) {
    onClick(
      `[data-${action}]`,
      (data) => {
        change(state.sessionSpec, data[action]);
        redraw();
      },
      box,
    );
  }
  for (const group of box.querySelectorAll('[data-g]')) {
    group.ontoggle = () => (group.open ? openGroups.add(group.dataset.g) : openGroups.delete(group.dataset.g));
  }
  onClick(
    '#sh0',
    () => {
      state.sessionSpec.shelves = [];
      redraw();
    },
    box,
  );
  onClick('#b1', () => onStart(state.sessionSpec), box);
  onClick('#b2', () => goHome(null, '', 'session'), box);
}
