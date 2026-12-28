// Without a connection: how old the copy is, and what can wait.
import { html } from '../../lib/html.js';
import { localStore } from '../../lib/local-store.js';
import { state } from '../../store/state.js';

const timeOf = (moment) =>
  new Date(moment).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function offlineNote() {
  if (!state.isOffline) return '';
  const moment = localStore.get('syncedAt', 0);
  const waiting = state.outbox.length;
  return html`<section class="coach1 offline" role="status">
    <b>No connection</b>
    <p>
      This is the copy of this device${moment ? `, from ${timeOf(moment)}` : ''}. Study as always: your answers wait
      here and go to GitHub by themselves later. Only the coach and the correction of speaking and writing need the
      internet.
    </p>
    ${waiting ? html`<p class="soft small">${waiting} ${waiting === 1 ? 'round is' : 'rounds are'} waiting.</p>` : ''}
    <button id="again">Try again</button>
  </section>`;
}
