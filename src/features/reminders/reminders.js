// The reminders: GitHub writes to his phone and his computer, also with the app closed.
import { today } from '../../lib/dates.js';
import { $ } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { localStore } from '../../lib/local-store.js';
import { noteError } from '../../services/error-log.js';
import { explainGithubError } from '../../services/github.js';
import { queueRound, sendOutbox } from '../../services/outbox.js';
import { areRemindersOn, calendarLink, pushSupported, turnRemindersOff, turnRemindersOn } from '../../services/push.js';
import { state } from '../../store/state.js';
import { goHome, openSettings } from '../../ui/navigation.js';

export function remindersView() {
  if (!state.connection || state.isDemo) return '';
  const on = areRemindersOn();
  return html`<h2 id="rem">Reminders</h2>
    <p>
      One at 9 every morning. Then every three hours until you finish an activity, and every half an hour from 9 at
      night to midnight. When the day counts, only a word to do a bit more, at 12, 3, 6 and 9. And at 10:30 and 4:30, a
      question with two buttons: you answer it without opening the app. Your computer can be off.
    </p>
    <p id="rs" role="status" class="soft">${on ? 'They are on, on this device.' : 'They are off, on this device.'}</p>
    <div class="row">
      <button type="button" id="r1" class="${on ? '' : 'go'}">${on ? 'Turn them off here' : 'Turn them on here'}</button
      ><button type="button" id="r2" ${on ? '' : 'disabled'}>Send me a test</button>
    </div>
    <details>
      <summary>I want it at another hour</summary>
      <p>This opens Google Calendar with a daily event, and you only press Save.</p>
      <label for="ct1">Hour</label><input id="ct1" type="time" value="09:00" /><a
        class="btn"
        id="cg"
        target="_blank"
        rel="noopener"
        style="text-align:center;margin-top:10px"
        >Add it to my calendar</a
      >
    </details>`;
}

export function reminderEvents() {
  if (!$('#r1')) return;
  const message = $('#rs');
  const show1 = (text, bad) => {
    message.className = bad ? 'err' : 'soft';
    message.textContent = text;
  };
  $('#r1').onclick = async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    show1('One moment…');
    try {
      if (areRemindersOn()) {
        await turnRemindersOff();
        openSettings();
        $('#rem')?.scrollIntoView();
        return;
      }
      const result = await turnRemindersOn();
      if (result) show1(result, true);
      else {
        openSettings();
        $('#rem')?.scrollIntoView();
      }
    } catch (error) {
      noteError(error);
      show1(error.status ? explainGithubError(error) : 'It did not work. Try again.', true);
    }
    button.disabled = false;
  };
  $('#r2').onclick = async (event) => {
    event.currentTarget.disabled = true;
    queueRound({ date: today(), round: 'test of the reminders', answers: [], push_test: true });
    try {
      await sendOutbox();
      show1('GitHub is sending it. It arrives in one or two minutes, also if you close the app.');
    } catch (error) {
      show1(explainGithubError(error), true);
    }
  };
  const link = () => ($('#cg').href = calendarLink($('#ct1').value || '09:00'));
  link();
  $('#ct1').onchange = link;
}

export const reminderCard = () =>
  !state.isDemo &&
  state.connection &&
  pushSupported() &&
  state.pushInfo?.key &&
  !areRemindersOn() &&
  !localStore.get('noRemind', false)
    ? html`<section class="pause">
        <header>
          <p>
            <b>Do you want a reminder?</b><br /><span class="soft"
              >Your phone tells you when the task of the day is ready.</span
            >
          </p>
          <button id="rno" aria-label="Do not ask again">×</button>
        </header>
        <button class="go" id="ryes" style="margin-top:12px">Turn it on</button>
        <p id="rmsg" class="small" role="status"></p>
      </section>`
    : '';

export function reminderCardEvents() {
  if ($('#rno')) {
    $('#rno').onclick = () => {
      localStore.set('noRemind', true);
      goHome();
    };
  }
  if ($('#ryes')) {
    $('#ryes').onclick = async (event) => {
      const button = event.currentTarget;
      button.disabled = true;
      button.textContent = 'One moment…';
      let result;
      try {
        result = await turnRemindersOn();
      } catch (error) {
        result = error.status ? explainGithubError(error) : 'It did not work. Try again.';
      }
      if (!$('#rmsg')) return;
      if (result) {
        button.disabled = false;
        button.textContent = 'Try again';
        $('#rmsg').textContent = result;
      } else goHome('Reminders are on. The next one arrives when your task is ready.', 'fb ok');
    };
  }
}
