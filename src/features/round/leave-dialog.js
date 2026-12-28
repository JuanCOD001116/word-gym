// What happens when he leaves in the middle of a round.
import { askToLeave } from './lifecycle.js';
import { packRound } from './pack.js';
import { today } from '../../lib/dates.js';
import { $, app } from '../../lib/dom.js';
import { recordRound, saveAndReport, savePausedRounds } from '../../services/outbox.js';
import { minutesSpent, snapshot } from '../../store/activity.js';
import { state } from '../../store/state.js';
import { goHome } from '../../ui/navigation.js';
import { guardBackButton } from '../../ui/page.js';

// The three ways out of a round: keep playing, save and leave, or leave without saving.
export function connectLeaveDialog() {
  addEventListener('popstate', () => {
    if (state.activity) {
      guardBackButton();
      askToLeave();
    }
  });
  $('#lstay').onclick = () => $('#leave').close();
  $('#lsave').onclick = async () => {
    $('#leave').close();
    const round = snapshot();
    const part = state.activity.answers.slice(state.activity.sent);
    round.i = state.activity.i + (state.activity.answered ? 1 : 0);
    if (part.length) {
      const data = packRound(today(), state.activity.title, minutesSpent(), part);
      recordRound(data);
    }
    round.sent = round.answers.length;
    savePausedRounds(
      round.i < round.steps.length
        ? [round, ...state.pausedRounds.list.filter((one) => one.id !== round.id)]
        : state.pausedRounds.list.filter((one) => one.id !== round.id),
      true,
    );
    goHome(null, '', 'today');
    const el = document.createElement('p');
    el.className = 'fb';
    el.setAttribute('role', 'status');
    el.textContent = 'Saving…';
    app.prepend(el);
    await saveAndReport(el);
  };
  $('#llose').onclick = () => {
    $('#leave').close();
    const round = { ...snapshot(), steps: state.activity.plan, i: 0, answers: [], sent: 0 };
    savePausedRounds([round, ...state.pausedRounds.list.filter((one) => one.id !== round.id)], true);
    goHome(null, '', 'today');
  };
}
