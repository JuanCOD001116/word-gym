// Screens that are not the main one: how they open, close and ask before leaving.
import { $ } from '../lib/dom.js';
import { html } from '../lib/html.js';
import { canSpeak } from '../services/speech.js';
import { state } from '../store/state.js';
import { currentLevel, newStreakDays } from '../store/streak.js';
import { setStatus } from './header.js';
import { kilo } from './kilo.js';

export const guardBackButton = () => {
  if (!history.state?.wg) history.pushState({ wg: 1 }, '');
};

export const closeActivity = () => {
  document.querySelectorAll('.bit').forEach((bit) => bit.remove());
  state.activity?.off?.();
  state.activity?.A?.stop();
  if (canSpeak) speechSynthesis.cancel();
  state.activity = null;
  document.body.classList.remove('playing', 'reading', 'exam');
  $('#seg').innerHTML = '';
  $('#quit').hidden = true;
  $('#title').textContent = 'Word gym';
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
};

// Where each activity returns.
export const RETURN_TABS = { sunday: 'weekly', full: 'full', session: 'session' };

export const RETURN_LABELS = { sunday: 'Back to the Sunday exam', session: 'Back to my session' };

export function openPage(title, quit, cls = 'reading') {
  const dialog = $('#wd');
  if (dialog.open) dialog.close();
  closeActivity();
  document.body.classList.remove('home', 'setup');
  document.body.classList.add('playing', ...cls.split(' '));
  $('#nav').hidden = false;
  $('#quit').hidden = false;
  $('#set').hidden = true;
  $('#title').textContent = title;
  setStatus('');
  guardBackButton();
  scrollTo(0, 0);
  return (state.activity = {
    page: true,
    quit,
    mode: 'page',
    title,
    steps: [],
    answers: [],
    i: 0,
    sent: 0,
    total: 0,
    t: Date.now(),
    kinds: [],
    heat: 0,
  });
}

export function confirmLeaving(title, text, leaveLabel, leave, stayLabel = 'Stay here') {
  const dialog = $('#wd');
  dialog.innerHTML = html`<h2>${title}</h2>
    <p>${text}</p>
    <div class="row" style="margin-top:14px">
      <button id="wx" class="go">${stayLabel}</button><button id="wl1">${leaveLabel}</button>
    </div>`;
  $('#wx').onclick = () => dialog.close();
  $('#wl1').onclick = () => {
    dialog.close();
    leave();
  };
  if (!dialog.open) dialog.showModal();
}

export const thinkingScreen = (title, text) =>
  html`<div class="end wait">
    ${kilo('think')}
    <h2>${title}</h2>
    <p role="status">${text}</p>
  </div>`;

export const copyForTutor = async (button, text) => {
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied. Paste it in Antigravity.';
  } catch {
    button.textContent = `Write in Antigravity: ${text}`;
  }
};

export const celebration = (lv0) => {
  const days = state.isDemo ? 0 : newStreakDays();
  return `${days ? html`<p class="party">Today counts. ${days === 1 ? 'Your streak starts now: 1 day.' : `${days} days in a row.`}</p>` : ''}${currentLevel() > lv0 ? html`<p class="party">Level ${currentLevel()}.</p>` : ''}`;
};

export const BACK_TO_PRACTISE = html`<button data-go="practise" class="back1">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7" /></svg>Practise
</button>`;
