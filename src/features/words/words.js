// All his words and sentences: save something new, look one up or see the ones of each state.
import { coreOf, STATE_LABELS, stateOf, TUTOR_SAYS } from '../../core/word-state.js';
import { $, onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { editDistance, escapeHtml, lower, normalize, tidy } from '../../lib/text.js';
import { saveAndReport } from '../../services/outbox.js';
import { addToList } from '../../services/saved-list.js';
import { findWord } from '../../store/answers.js';
import { isFavourite, starOf } from '../../store/favourites.js';
import { state } from '../../store/state.js';
import { openLessons, openSentence, openWordCard } from '../../ui/navigation.js';
import { copyForTutor } from '../../ui/page.js';
import { connectStars, starButton, starFilter } from '../../ui/star.js';

const FILTERS = {
  all: 'All',
  sentences: 'Sentences',
  hard: 'Hard',
  'getting there': 'Getting there',
  mastered: 'Mastered',
  new: 'New',
};
const MAX_WORDS = 60;
const MAX_SENTENCES = 30;
const MAX_SIMILAR = 4;

// they stay while the app is open, so he comes back to the same search
let lookUp = '';
let filter = 'all';
let onlyStars = false;

// ---------- what he sees ----------

function savedBox() {
  const { savedWords } = state;
  if (!savedWords.length) return '';
  const isOne = savedWords.length === 1;
  return html`<section class="pause" id="sb">
    <p><b>${savedWords.length} ${isOne ? 'thing' : 'things'} to learn</b></p>
    <p class="soft small">${savedWords.slice(0, 8).map(escapeHtml).join(' · ')}${savedWords.length > 8 ? ' …' : ''}</p>
    <button class="go" id="s1" style="margin-top:12px">Explain ${isOne ? 'it' : 'them'} to me</button>
    <button id="s2" style="width:100%;text-align:center;margin-top:10px">Or copy it for my tutor</button>
  </section>`;
}

const filtersView = () =>
  starFilter(onlyStars) +
  Object.entries(FILTERS)
    .map(([name, label]) => html`<button data-only="${name}" aria-pressed="${name === filter}">${label}</button>`)
    .join('');

export const wordsTab = () =>
  html`<h2 style="margin-top:14px">Save a word or a sentence</h2>
    <form id="w">
      <textarea
        id="wi"
        rows="2"
        aria-label="Word, phrase or sentence you want to learn"
        placeholder="true madness, to get rid of, or a whole sentence"
        maxlength="300"
        autocomplete="off"
      ></textarea>
      <div class="row"><button class="go">Save it</button><button type="button" id="now">Explain it now</button></div>
    </form>
    <p class="small soft" id="wm" role="status">
      Save what you find during the day, and learn it all together when you want.
    </p>
    <div id="sbx"></div>
    <h2>Your words</h2>
    <input
      id="ws"
      type="search"
      aria-label="Search your words and sentences"
      placeholder="Search any word"
      value="${escapeHtml(lookUp)}"
      autocapitalize="off"
      autocomplete="off"
    />
    <div class="pills">${filtersView()}</div>
    <div class="list" id="wl"></div>`;

const wordRow = (word) =>
  html`<div class="starred">
    <button data-w="${escapeHtml(word.item)}">
      <i class="${STATE_LABELS[stateOf(word)][0]}"></i><b>${escapeHtml(word.item)}</b
      ><small>${escapeHtml(word.meaning)}</small></button
    >${starButton(starOf.word(word), word.item)}
  </div>`;

const sentenceRow = ({ text, idea }) =>
  html`<div class="starred">
    <button data-s="${escapeHtml(text)}">
      <i class="s-sent"></i><b>${escapeHtml(text)}</b><small>${escapeHtml(idea)}</small></button
    >${starButton(starOf.sentence({ text }), text)}
  </div>`;

function emptyText(query) {
  if (onlyStars) {
    return query ? 'No favourite with that.' : 'No favourites here yet. Press the star of a word to keep it close.';
  }
  if (query) return `"${escapeHtml(lookUp.trim())}" is not in your words yet.`;
  return filter === 'sentences' ? 'The sentences that you save and learn appear here.' : 'Nothing here yet.';
}

const newWordButtons = () =>
  html`<div class="row" style="margin-top:12px">
    <button class="go" id="x1">Explain "${escapeHtml(lookUp.trim().slice(0, 40))}"</button
    ><button id="x2">Save it for later</button>
  </div>`;

function resultsView({ query, words, sentences, similar, isExact }) {
  const isNew = query && !isExact && !onlyStars;
  return [
    sentences.slice(0, MAX_SENTENCES).map(sentenceRow).join(''),
    words.slice(0, MAX_WORDS).map(wordRow).join(''),
    words.length > MAX_WORDS
      ? html`<p class="soft small">And ${words.length - MAX_WORDS} more. Search to find them.</p>`
      : '',
    words.length || sentences.length ? '' : html`<p class="soft">${emptyText(query)}</p>`,
    isNew && similar.length
      ? html`<p class="soft small">Did you mean…</p>
          ${similar.map(wordRow).join('')}`
      : '',
    isNew ? newWordButtons() : '',
  ].join('');
}

// ---------- the search ----------

const SAME = 0;
const STARTS = 1;

/** How close a word is to what he looks for: 0 is the same word, and 4 that it is only in its meaning. */
function distanceTo(query, word) {
  const item = lower(word.item);
  const core = lower(coreOf(word));
  if (core === normalize(query)) return SAME;
  if (item.startsWith(query) || core.startsWith(query)) return STARTS;
  if (item.includes(query)) return 2;
  return (word.also || []).some((other) => lower(other.answer).includes(query)) ? 3 : 4;
}

function passesFilter(word) {
  if (onlyStars && !isFavourite(starOf.word(word))) return false;
  const name = stateOf(word);
  if (filter === 'hard') return ['not clear', 'struggling'].includes(name);
  return filter === 'all' || filter === name;
}

const allTextOf = (word) =>
  lower([word.item, word.meaning, ...(word.also || []).map((other) => other.answer)].join(' '));

/** Words with one or two different letters: he wrote it as he heard it. */
function similarWords(all, query) {
  if (query.length <= 3) return [];
  const maxDistance = query.length > 6 ? 2 : 1;
  const isSimilar = (word) =>
    !lower(`${word.item} ${word.meaning}`).includes(query) &&
    coreOf(word)
      .split(' ')
      .some((part) => editDistance(lower(part), query) <= maxDistance);
  return all.filter(isSimilar).slice(0, MAX_SIMILAR);
}

function findSentences(query) {
  if (filter !== 'sentences' && !(filter === 'all' && (query || onlyStars))) return [];
  const all = state.sentences.toReversed().filter((one) => !onlyStars || isFavourite(starOf.sentence(one)));
  return all.filter(({ text, idea }) => lower(`${text} ${idea}`).includes(query));
}

function search() {
  const query = lower(tidy(lookUp));
  const all = [...state.words, ...state.waitingWords];
  const words =
    filter === 'sentences' ? [] : all.filter((word) => passesFilter(word) && allTextOf(word).includes(query));
  if (query) words.sort((a, b) => distanceTo(query, a) - distanceTo(query, b));
  return {
    query,
    words,
    sentences: findSentences(query),
    similar: similarWords(all, query),
    isExact: words.some((word) => distanceTo(query, word) <= STARTS),
  };
}

// ---------- what each button does ----------

function drawSaved() {
  $('#sbx').innerHTML = savedBox();
  onClick('#s1', () => openLessons(state.savedWords));
  onClick('#s2', (_, button) => copyForTutor(button, TUTOR_SAYS));
}

async function saveWord(text) {
  const message = $('#wm');
  if (!addToList(text)) {
    message.textContent = `"${text}" was already on your list.`;
    return;
  }
  drawSaved();
  message.textContent = 'Saving…';
  await saveAndReport(message);
  if (message.textContent.startsWith('Saved')) message.textContent = `"${text}" is on your list.`;
}

function drawResults() {
  const list = $('#wl');
  list.innerHTML = resultsView(search());
  connectStars(list);
  onClick('[data-w]', ({ w: item }) => openWordCard(findWord(item)), list);
  onClick('[data-s]', ({ s: text }) => openSentence(state.sentences.find((one) => one.text === text)), list);
  onClick('#x1', () => openLessons([lookUp.trim()]), list);
  onClick(
    '#x2',
    (_, button) => {
      saveWord(lookUp.trim());
      button.disabled = true;
      button.textContent = 'On your list';
    },
    list,
  );
}

function connectForm() {
  const box = $('#wi');
  /** What he wrote, or nothing and the cursor in the box. */
  const read = () => {
    const text = box.value.trim().replace(/\s+/g, ' ');
    if (!text) box.focus();
    return text;
  };
  box.onkeydown = (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    $('#w').requestSubmit();
  };
  $('#w').onsubmit = (event) => {
    event.preventDefault();
    const text = read();
    if (!text) return;
    box.value = '';
    saveWord(text);
  };
  onClick('#now', () => {
    const text = read();
    if (text) openLessons([text]);
  });
}

export function wordEvents() {
  drawSaved();
  drawResults();
  connectForm();
  $('#ws').oninput = (event) => {
    lookUp = event.target.value;
    drawResults();
  };
  onClick('[data-stars]', (_, button) => {
    onlyStars = !onlyStars;
    button.setAttribute('aria-pressed', onlyStars);
    drawResults();
  });
  onClick('[data-only]', ({ only }) => {
    filter = only;
    for (const button of document.querySelectorAll('[data-only]')) {
      button.setAttribute('aria-pressed', button.dataset.only === filter);
    }
    drawResults();
  });
}
