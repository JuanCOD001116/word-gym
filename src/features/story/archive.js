// The page of the story: the chapters, the trophies of the locks and what came out of the boxes.
import { findView } from './box.js';
import { $, onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { chaptersRead, findById, findsOwned, locksOpen, storyNow } from '../../store/rewards.js';
import { state } from '../../store/state.js';
import { icon } from '../../ui/icons.js';
import { openChapter } from '../../ui/navigation.js';
import { storyArt } from '../../ui/story-art.js';

function chapterRow(chapter, read, now) {
  const isRead = read.has(String(chapter.n));
  const isNow = now.kind === 'chapter' && now.chapter.n === chapter.n;
  if (!isRead && !isNow) {
    const isNext = now.chapter?.n === chapter.n; // the titles of the others would tell too much
    return html`<li class="shut">
      ${icon('lock')}<span>${chapter.n}. ${isNext ? escapeHtml(chapter.title) : '…'}</span>
    </li>`;
  }
  return html`<li>
    <button data-ch="${chapter.n}" class="${isNow ? 'go' : ''}">
      ${icon(isRead ? 'check' : 'tower')}${chapter.n}. ${escapeHtml(chapter.title)}
    </button>
  </li>`;
}

function partView(part, { read, locks, now }) {
  const isReached = part.chapters.some(({ n }) => read.has(String(n)) || now.chapter?.n === n);
  if (!isReached) return html`<p class="trophy">${icon('lock')}<span>Part ${part.part}</span></p>`;
  const isWon = locks.has(String(part.part));
  return html`<details ${isWon ? '' : 'open'}>
    <summary>Part ${part.part}: ${escapeHtml(part.title)}</summary>
    <ol class="chapters">
      ${part.chapters.map((chapter) => chapterRow(chapter, read, now)).join('')}
    </ol>
    <p class="trophy ${isWon ? 'got' : ''}">
      ${icon(isWon ? 'star' : 'lock')}<span>${isWon ? escapeHtml(part.trophy) : 'The lock of this part'}</span>
    </p>
  </details>`;
}

function collectionView() {
  const owned = [...findsOwned()].map(findById).filter(Boolean);
  const total = state.story.finds.length;
  return html`<h2>From the boxes</h2>
    <p class="soft small">${owned.length} of ${total}. The three missions of a day open one box.</p>
    ${owned.length ? html`<div class="finds">${owned.map((find) => html`<button data-find="${find.id}" class="r${find.r}">${escapeHtml(find.text || find.title)}</button>`).join('')}</div>` : ''}`;
}

export function storyTab() {
  const now = storyNow();
  if (!now) return '<h2>The story is not here yet</h2><p class="soft">Open the app again in a minute.</p>';
  const facts = { read: chaptersRead(), locks: locksOpen(), now };
  const { title, parts } = state.story.index;
  const part = now.part || parts.find((one) => one.chapters.some(({ n }) => n === now.chapter?.n)) || parts.at(-1);
  return html`<button data-go="today" class="back1">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7" /></svg>Today
    </button>
    <div class="tale">${storyArt(part.part)}</div>
    <h2>${escapeHtml(title)}</h2>
    <p class="soft small">
      ${facts.read.size} of ${parts.flatMap((one) => one.chapters).length} chapters. Each day that counts opens one, and
      each part ends with a lock.
    </p>
    ${now.kind === 'lock' ? html`<button class="go" data-m="story">Open the lock of part ${now.part.part}</button>` : ''}
    <div class="parts">${parts.map((one) => partView(one, facts)).join('')}</div>
    ${collectionView()}`;
}

export function storyEvents() {
  onClick('[data-ch]', ({ ch: number }) => openChapter(Number(number)));
  onClick('[data-find]', ({ find: id }) => {
    const dialog = $('#wd');
    dialog.innerHTML = html`${findView(findById(id))}<button id="wx" class="go">Close</button>`;
    $('#wx').onclick = () => dialog.close();
    dialog.showModal();
  });
}
