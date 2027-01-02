// My feedback: everything that the agents have told him about how to say it better, to read it at any moment.
import { cardView, dayText, PLACES } from './card-view.js';
import { habitsView, portraitView } from './habits-view.js';
import { connectPlan } from '../debrief/debrief-box.js';
import { reportsView } from './reports-view.js';
import { changesOf } from '../../core/feedback-card.js';
import { $, app, onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { sendOutbox } from '../../services/outbox.js';
import { addToList } from '../../services/saved-list.js';
import {
  dueCards,
  cardsToWarmUp,
  findFeedback,
  habitDrills,
  learntCards,
  placesWithFeedback,
} from '../../store/feedback.js';
import { newestReports } from '../../store/reports.js';
import { icon } from '../../ui/icons.js';
import { goHome, openCoach } from '../../ui/navigation.js';
import { connectStars, starFilter } from '../../ui/star.js';

const PAGE = 12; // cards at once

const filter = { place: '', habit: '', search: '', stars: false };
let shown = PAGE;

const BACK = html`<button data-go="progress" class="back1">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7" /></svg>Progress
</button>`;

/** What waits for him today, in words. null: there is nothing to practise yet. */
function practiceText() {
  const due = dueCards().length;
  if (due) return `${due} ${due === 1 ? 'sentence of yours comes' : 'sentences of yours come'} back today`;
  if (habitDrills().length) return 'New sentences about what you repeat';
  return cardsToWarmUp().length ? 'Nothing waits today, but you can warm up' : null;
}

/** The button that trains his own sentences. Other screens use it too. */
export function trainCard() {
  const text = practiceText();
  return text
    ? html`<button class="tutor1 train1" data-m="better">
        ${icon('swap', 1)}<span><b>Say it better</b><small>${text}</small></span>
      </button>`
    : '';
}

/** The chat trains the coach, but it is not an exercise. */
const countExercises = (counts) =>
  Object.entries(counts).reduce((sum, [place, count]) => sum + (place === 'chat' ? 0 : count), 0);

/** The way in from other screens. */
export function feedbackLink() {
  const count = countExercises(placesWithFeedback());
  return html`<button class="tutor1" data-go="feedback">
    ${icon('spark', 1)}<span
      ><b>My feedback</b
      ><small
        >${count ? `${count} corrections, with how it sounds better` : 'Every correction will be here'}</small
      ></span
    >
  </button>`;
}

function placesView() {
  const counts = placesWithFeedback();
  const { chat = 0 } = counts;
  const all = countExercises(counts);
  const names = Object.keys(PLACES).filter((place) => counts[place] && place !== 'chat');
  const pill = (place, label, count) =>
    html`<button data-place="${place}" aria-pressed="${filter.place === place}">
      ${label} <small>${count}</small>
    </button>`;
  return html`<div class="pills">
    ${starFilter(filter.stars)}${pill('', 'All exercises', all)}${names.map((place) => pill(place, PLACES[place][0], counts[place])).join('')}${chat ? pill('chat', PLACES.chat[0], chat) : ''}
  </div>`;
}

/** The cards, by day. */
function listView() {
  const cards = findFeedback(filter);
  if (!cards.length) {
    const isNew = filter.stars && !filter.search;
    return html`<p class="soft">
      ${isNew ? 'No favourites here yet. Press the star of a correction to keep it close.' : 'Nothing with that. Try other words.'}
    </p>`;
  }
  let day = '';
  const rows = cards.slice(0, shown).map((card) => {
    const title = card.date === day ? '' : html`<h3 class="day1">${dayText(card.date)}</h3>`;
    day = card.date;
    return title + cardView(card);
  });
  const left = cards.length - shown;
  return rows.join('') + (left > 0 ? html`<button class="wide1" id="fm">Show more (${left})</button>` : '');
}

const emptyView = () =>
  html`${BACK}
    <h2 style="margin-top:10px">My feedback</h2>
    <p>
      Here you will find every correction: what you said, how it sounds better and why. Say or write something in an
      exercise, and it starts.
    </p>
    <button class="go" data-m="ten">Ten questions, weakest first</button>
    <div class="row" style="margin-top:10px">
      <button data-go="speaking">Speaking</button><button data-go="writing">Writing</button>
    </div>`;

export function feedbackTab() {
  if (!Object.keys(placesWithFeedback()).length && !newestReports(1).length) return emptyView();
  const learnt = learntCards().length;
  return html`${BACK}
    <h2 style="margin-top:10px">My feedback</h2>
    <p>
      What you said, how it sounds better and
      why.${learnt ? ` You already say ${learnt} of these well without help.` : ''}
    </p>
    ${trainCard()}
    <h2>Your reports</h2>
    ${reportsView()}${portraitView()}
    <div id="fh">${habitsView(filter.habit)}</div>
    <h2 id="fl">Every correction</h2>
    <input
      id="fs"
      type="search"
      aria-label="Search your feedback"
      placeholder="Search a word, a topic or a reason"
      value="${escapeHtml(filter.search)}"
      autocapitalize="off"
      autocomplete="off"
    />
    ${placesView()}
    <div id="fc" class="cards1">${listView()}</div>`;
}

// ---------- what each button does ----------

function learn(target, button) {
  const [id, i] = target.split('|');
  const card = findFeedback({ ...filter }).find((one) => one.id === id);
  const isNew = addToList(changesOf(card)[i].better);
  sendOutbox().catch(() => {}); // it stays on this device and goes with the next round
  button.disabled = true;
  button.textContent = isNew ? 'On your list' : 'You had it already';
}

function askAbout(id) {
  const card = findFeedback({ ...filter }).find((one) => one.id === id);
  const [change] = changesOf(card);
  const about = change ? `"${change.said}" and "${change.better}"` : `"${card.said.slice(0, 120)}"`;
  openCoach(
    `Look at my feedback about ${about}. Explain me the difference in a simple way, and ask me to say it in a new situation.`,
  );
}

function drawList() {
  const list = $('#fc');
  list.innerHTML = listView();
  onClick('[data-learn]', ({ learn: target }, button) => learn(target, button), list);
  connectStars(list);
  onClick('[data-askcard]', ({ askcard }) => askAbout(askcard), list);
  onClick(
    '#fm',
    () => {
      shown += PAGE;
      drawList();
    },
    list,
  );
}

function change(what) {
  Object.assign(filter, what);
  shown = PAGE;
  for (const button of app.querySelectorAll('[data-place]')) {
    button.setAttribute('aria-pressed', button.dataset.place === filter.place);
  }
  for (const button of app.querySelectorAll('[data-habit]')) {
    button.setAttribute('aria-pressed', button.dataset.habit === filter.habit);
  }
  drawList();
}

export function feedbackEvents() {
  if (!$('#fc')) return;
  drawList();
  connectPlan(app);
  $('#fs').oninput = (event) => change({ search: event.target.value });
  onClick('[data-place]', ({ place }) => change({ place }));
  onClick('[data-stars]', (_, button) => {
    change({ stars: !filter.stars });
    button.setAttribute('aria-pressed', filter.stars);
  });
  onClick('[data-habit]', ({ habit }) => {
    const isSame = filter.habit === habit;
    change({ habit: isSame ? '' : habit, place: '' });
    if (!isSame) $('#fl').scrollIntoView({ behavior: 'smooth' });
  });
}

/** From another screen: the section, with only the cards of one place or of one habit. */
export function openFeedback(what = {}) {
  Object.assign(filter, { place: '', habit: '', search: '', stars: false }, what);
  shown = PAGE;
  goHome(null, '', 'feedback');
}
