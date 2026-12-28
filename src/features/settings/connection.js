// The key of his repository: it stays on this device, and it is all that the app needs to work.
import { loadDemo } from '../demo/demo.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { localStore } from '../../lib/local-store.js';
import { escapeHtml } from '../../lib/text.js';
import { explainGithubError, pagesOwner } from '../../services/github.js';
import { loadMemory } from '../../services/memory.js';
import { forgetAllCopies } from '../../services/offline-copy.js';
import { sendOutbox } from '../../services/outbox.js';
import { state } from '../../store/state.js';
import { drawBar, setStatus } from '../../ui/header.js';
import { goHome, openLink, openSettings } from '../../ui/navigation.js';

export function connectionView(typedRepository) {
  const suggested = pagesOwner ? `${pagesOwner}/obsidian-estudio` : '';
  const repository = typedRepository || state.connection?.repo || suggested;
  return html`<form id="c">
      <label for="repo">Your repository</label
      ><input
        id="repo"
        value="${escapeHtml(repository)}"
        name="username"
        placeholder="user/repository"
        autocomplete="username"
        autocapitalize="off"
        spellcheck="false"
      /><label for="tk">Your GitHub key</label
      ><input id="tk" name="password" type="password" placeholder="github_pat_…" autocomplete="current-password" />
      <p class="small soft">
        You do this once on each device. If your browser offers to save it, accept: it can then fill it in on your other
        devices. Use a key that opens just this repository, never your password.
      </p>
      <button class="go">Connect</button>
    </form>
    <div class="row" style="margin-top:12px">
      <button id="dm">Try the demo</button>
      ${state.connection ? '<button id="out">Forget the key on this device</button>' : ''}
    </div>`;
}

/** "https://github.com/me/notes/" and "me/notes" are the same. */
const repositoryName = (text) =>
  text
    .trim()
    .replace(/^https:\/\/github\.com\//, '')
    .replace(/\/$/, '');

/** Asks the browser not to clear this page's data, and offers to save the key in the password manager. */
function rememberKey({ repo, token }) {
  navigator.storage?.persist?.().catch(() => {});
  if (!window.PasswordCredential) return;
  try {
    const credential = new PasswordCredential({ id: repo, password: token, name: 'Word gym' });
    navigator.credentials.store(credential).catch(() => {});
  } catch {
    // some browsers have it but do not allow it: he can still save it by hand
  }
}

async function connect(event) {
  event.preventDefault();
  const previous = state.connection;
  const button = $('#c .go');
  state.connection = { repo: repositoryName($('#repo').value), token: $('#tk').value.trim() || previous?.token || '' };
  button.textContent = 'Connecting…';
  button.disabled = true;
  try {
    if (previous && previous.repo !== state.connection.repo) await forgetAllCopies();
    state.isDemo = false;
    state.pausedRounds = localStore.get('paused', { at: 0, list: [] });
    await loadMemory();
    localStore.set('cfg', state.connection);
    rememberKey(state.connection);
    if (state.outbox.length) await sendOutbox().catch(() => {});
    openLink();
  } catch (error) {
    const typed = state.connection.repo;
    state.connection = previous;
    openSettings(explainGithubError(error), typed);
  }
}

export function connectConnection() {
  $('#c').onsubmit = connect;
  $('#dm').onclick = () => {
    loadDemo();
    goHome();
  };
  if (!$('#out')) return;
  $('#out').onclick = () => {
    localStore.del('cfg');
    forgetAllCopies();
    state.connection = null;
    openSettings();
  };
}

/** GitHub did not answer, but the key is still here: never ask for it again because of the connection. */
export function offlineScreen(error) {
  $('#quit').hidden = true;
  $('#title').textContent = 'Word gym';
  state.plates = [];
  drawBar();
  setStatus('No connection');
  document.body.classList.remove('home');
  app.innerHTML = html`<p class="err">${escapeHtml(explainGithubError(error))}</p>
    <p>Your key is still saved on this device.</p>
    <button class="go" id="re">Try again</button>`;
  $('#re').onclick = () => location.reload();
}
