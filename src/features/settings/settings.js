// The settings: how it looks and sounds, the reminders, his repository and his Gemini key.
import { reminderEvents, remindersView } from '../reminders/reminders.js';
import { connectConnection, connectionView } from './connection.js';
import { errorNotes } from './error-notes.js';
import { connectGemini, geminiView } from './gemini-key.js';
import { $, app, onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { localStore } from '../../lib/local-store.js';
import { escapeHtml } from '../../lib/text.js';
import { playEffect } from '../../services/sound-effects.js';
import { setAccent } from '../../services/speech.js';
import { state } from '../../store/state.js';
import { drawBar, setStatus } from '../../ui/header.js';
import { goHome } from '../../ui/navigation.js';
import { closeActivity } from '../../ui/page.js';
import { setTone, tone } from '../../ui/theme.js';

/** Pairs of buttons where one is on. */
const CHOICES = {
  tone: { buttons: { green: 'Green', blue: 'Blue' }, current: () => tone, choose: setTone },
  effects: {
    buttons: { on: 'On', off: 'Off' },
    current: () => (state.soundEffects ? 'on' : 'off'),
    choose(value) {
      state.soundEffects = value === 'on';
      localStore.set('sfx', state.soundEffects);
      playEffect('right');
    },
  },
  accent: { buttons: { us: 'American', uk: 'British' }, current: () => state.accent, choose: setAccent },
};

const choiceView = (name) =>
  html`<div class="row">
    ${Object.entries(CHOICES[name].buttons)
      .map(([value, label]) => html`<button data-choice="${name}" data-value="${value}">${label}</button>`)
      .join('')}
  </div>`;

function markChoices() {
  for (const button of app.querySelectorAll('[data-choice]')) {
    const isOn = CHOICES[button.dataset.choice].current() === button.dataset.value;
    button.classList.toggle('go', isOn);
    button.setAttribute('aria-pressed', isOn);
  }
}

const looksView = () =>
  html`<button id="bk0" style="margin-top:16px">Back to the gym</button>
    <h2>Colour</h2>
    ${choiceView('tone')}
    <h2>Sounds and vibration</h2>
    ${choiceView('effects')}`;

const accentView = () =>
  html`<h2>Pronunciation symbols</h2>
    <p class="soft">The word sounds with this accent. Sentences and listening use different accents, as in the exam.</p>
    ${choiceView('accent')}
    <h2>Connection</h2>`;

/** error and typedRepository: when he comes back here because the connection failed. */
export function openSettings(error, typedRepository) {
  closeActivity();
  document.body.classList.remove('home');
  document.body.classList.add('setup');
  $('#nav').hidden = true;
  state.plates = ['right', 'right'];
  drawBar();
  setStatus('Connect it to your study memory');
  const isConnected = !!state.connection;
  app.innerHTML = html`${error ? html`<p class="err">${escapeHtml(error)}</p>` : ''}
  ${isConnected || state.isDemo ? looksView() : ''}${remindersView()}${isConnected ? accentView() : ''}
  ${connectionView(typedRepository)}
  ${
    isConnected
      ? html`${geminiView()}${errorNotes()}
          <button id="bk" style="margin-top:20px;width:100%;text-align:center">Back to the gym</button>`
      : ''
  }`;
  reminderEvents();
  connectConnection();
  connectGemini();
  markChoices();
  onClick('[data-choice]', ({ choice, value }) => {
    CHOICES[choice].choose(value);
    markChoices();
  });
  onClick('#bk0, #bk', () => goHome());
}
