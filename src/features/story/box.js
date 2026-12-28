// The box of the day and the chest of a lock: he presses it, it opens, and what is inside is his.
import { today } from '../../lib/dates.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml, lower } from '../../lib/text.js';
import { queueRound, recordRound, saveAndReport, sendOutbox } from '../../services/outbox.js';
import { playEffect } from '../../services/sound-effects.js';
import { findOfToday, isBoxOpenToday, todaysFind } from '../../store/rewards.js';
import { state } from '../../store/state.js';
import { dropPlates } from '../../ui/header.js';
import { goHome } from '../../ui/navigation.js';
import { openPage } from '../../ui/page.js';
import { hearSentence, soundLine } from '../../ui/pronunciation.js';
import { chestArt } from '../../ui/story-art.js';

const RARITY = { 1: 'Useful', 2: 'Rare', 3: 'A page of the story' };

export const findView = (find) =>
  find.r === 3
    ? html`<div class="find r3">
        <p class="kind">${RARITY[3]}</p>
        <h2>${escapeHtml(find.title)}</h2>
        <p>${escapeHtml(find.page).replace(/\*([^*]+)\*/g, '<em>$1</em>')}</p>
      </div>`
    : html`<div class="find r${find.r}">
        <p class="kind">${RARITY[find.r]}</p>
        <h2>${escapeHtml(find.text)}</h2>
        ${soundLine(find.text)}
        <p>${escapeHtml(find.meaning)}</p>
        <p class="ask">${escapeHtml(find.example)}</p>
        ${hearSentence(find.example)}
      </div>`;

const isSaved = (find) => state.savedWords.some((saved) => lower(saved) === lower(find.text));

function connectInside(find) {
  if ($('#keep')) {
    $('#keep').onclick = ({ currentTarget: button }) => {
      button.disabled = true;
      button.textContent = 'It is on your list';
      queueRound({ date: today(), round: 'word saved', answers: [], wanted: [find.text] });
      state.savedWords.push(find.text);
      if (!state.isDemo) sendOutbox().catch(() => {});
    };
  }
  $('#hm').onclick = () => {
    goHome(null, '', 'today');
    scrollTo(0, 0);
  };
}

const insideView = (find, isGold) =>
  html`<div class="end">${chestArt(true, isGold)}</div>
    ${findView(find)}
    <p id="sv" role="status" class="small soft"></p>
    ${find.text && !isSaved(find) ? '<button id="keep">Add it to my words</button>' : ''}
    <button id="hm" class="go" style="width:100%;margin-top:12px">Back to today</button>
    <p class="soft small">
      It is in your collection, with the story. There is one box each day, so see you tomorrow.
    </p>`;

/** find and kind: only for the chest of a lock. Without them, the box of today. */
export function openBox(find, kind = 'Box') {
  const isGold = kind === 'Chest';
  const isRepeated = !isGold && isBoxOpenToday();
  const inside = isGold ? find : isRepeated ? findOfToday() : todaysFind();
  openPage(isGold ? 'The chest' : "Today's box", () => goHome(null, '', 'today'));
  if (!inside) return goHome('You have everything that was in the boxes.', 'fb ok');
  const show = async () => {
    app.innerHTML = insideView(inside, isGold || inside.r > 1);
    connectInside(inside);
    if (isRepeated) return;
    recordRound({ date: today(), round: `${kind} ${inside.id}`, answers: [], reward: true });
    playEffect(inside.r > 1 ? 'end' : 'combo');
    if (inside.r > 1) dropPlates();
    await saveAndReport($('#sv'));
  };
  if (isRepeated) return show();
  app.innerHTML = html`<div class="end">
    <button id="open" class="closed" aria-label="Open it">${chestArt(false, isGold)}</button>
    <h2>${isGold ? 'Behind the door there is a chest' : 'You have done the three missions'}</h2>
    <p>Press it to open it.</p>
  </div>`;
  $('#open').onclick = show;
}
