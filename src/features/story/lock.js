// The lock at the end of each part: five of his own mistakes. Without hints, and with as many tries as he needs.
import { storyArt } from '../../ui/story-art.js';
import { today } from '../../lib/dates.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { localStore } from '../../lib/local-store.js';
import { escapeHtml } from '../../lib/text.js';
import { recordRound, saveAndReport } from '../../services/outbox.js';
import { playEffect } from '../../services/sound-effects.js';
import { serializeSteps } from '../../store/activity.js';
import { chooseLocks } from '../../store/locks.js';
import { findOfLock, partInfo } from '../../store/rewards.js';
import { state } from '../../store/state.js';
import { dropPlates } from '../../ui/header.js';
import { icon } from '../../ui/icons.js';
import { beginRound, goHome, openBox, startActivity } from '../../ui/navigation.js';
import { openPage } from '../../ui/page.js';

/** The ones that he opened today stay open if he tries again. */
const savedLock = (part) => {
  const saved = localStore.get('lock', null);
  return saved?.part === part && saved.date === today() ? saved.open : [];
};

const bolts = (labels, open) =>
  html`<ol class="bolts">
    ${labels.map((label, i) => html`<li class="${open.includes(i + 1) ? 'open' : ''}">${icon(open.includes(i + 1) ? 'check' : 'lock')}<span>${escapeHtml(label)}</span></li>`).join('')}
  </ol>`;

const paragraphs = (text) => html`<p>${escapeHtml(text).replace(/\*([^*]+)\*/g, '<em>$1</em>')}</p>`;

function begin(part, locks, open) {
  const steps = locks.map(({ step }, i) => ({ ...step, lock: i + 1 })).filter((step) => !open.includes(step.lock));
  beginRound({
    mode: 'lock',
    title: `The lock of part ${part.part}`,
    locks: { part: part.part, labels: locks.map((lock) => lock.label), open: [...open] },
    steps,
    plan: serializeSteps(steps),
    i: 0,
    answers: [],
    sent: 0,
    total: steps.length,
  });
}

export function openLock(part) {
  const locks = chooseLocks();
  const open = savedLock(part.part).filter((number) => number <= locks.length);
  openPage(`The lock of part ${part.part}`, () => goHome(null, '', 'today'));
  app.innerHTML = html`<article class="tale">
    ${storyArt(part.part)}
    <h2>The lock of part ${part.part}</h2>
    ${paragraphs(part.before)}
    <h2>${open.length ? 'What is still closed' : 'Your five mistakes'}</h2>
    ${bolts(
      locks.map((lock) => lock.label),
      open,
    )}
    <p class="soft small">
      Each one opens when you get it right, without hints. If you fail, it comes back with another sentence. You can try
      as many times as you want.
    </p>
    ${locks.length ? '<button id="lk" class="go">Speak to the door</button>' : '<p>Do one round of words first: the lock needs your mistakes.</p>'}
  </article>`;
  if ($('#lk')) $('#lk').onclick = () => begin(part, locks, open);
}

/** The round of a lock has finished. locks: { part, labels, open }. */
export async function finishLock({ part: number, labels, open }) {
  const part = partInfo(number);
  const isOpen = open.length === labels.length;
  if (isOpen) recordRound({ date: today(), round: `Lock ${number}`, answers: [], reward: true });
  else if (!state.isDemo) localStore.set('lock', { part: number, date: today(), open });
  const left = labels.length - open.length;
  openPage(`The lock of part ${number}`, () => goHome(null, '', 'today'));
  app.innerHTML = html`<article class="tale">
    ${storyArt(isOpen ? Math.min(8, number + 1) : number)}
    <h2>${isOpen ? 'It is open' : `${left} ${left === 1 ? 'bolt is' : 'bolts are'} still closed`}</h2>
    ${isOpen ? paragraphs(part.after) : '<p>The lamps that you have won stay green today. The others wait for another sentence.</p>'}
    ${bolts(labels, open)}
    <p id="sv" role="status">Saving to your progress…</p>
    ${isOpen ? html`<p class="party">Trophy: ${escapeHtml(part.trophy)}</p>` : ''}
    <button id="lk" class="go">${isOpen ? 'Open the chest behind the door' : 'Try again'}</button
    ><button id="hm" class="wide1">Back to today</button>
  </article>`;
  $('#lk').onclick = () => (isOpen ? openBox(findOfLock(number), 'Chest') : startActivity('story'));
  $('#hm').onclick = () => goHome(null, '', 'today');
  scrollTo(0, 0);
  playEffect('end');
  if (isOpen) dropPlates();
  await saveAndReport($('#sv'));
}
