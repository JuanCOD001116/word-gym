// The Gemini key: optional, his own, and only on this device. Here he also sees and limits what he spends.
import { limitNote, speedNote } from './usage-notes.js';
import { $ } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { localStore } from '../../lib/local-store.js';
import { capitalize, escapeHtml } from '../../lib/text.js';
import { judgeAnswer } from '../../services/answer-judge.js';
import { dailyLimit, DEFAULT_LIMIT, gemini, isBackupWorking, isGeminiResting } from '../../services/gemini.js';
import { state } from '../../store/state.js';
import { openSettings } from '../../ui/navigation.js';

const LIMITS = { min: 10, max: 5000 };

const agentRow = ([name, agent]) =>
  html`<tr>
    <td><b>${capitalize(name)}</b></td>
    <td>${escapeHtml(agent.job)}</td>
    <td>${gemini.asked(name)} of ${agent.per_day}</td>
  </tr>`;

const teamTable = (agents) =>
  html`<p class="soft small">
      Each one does one job, with the smallest model that does it well. What the app knows by itself costs nothing.
    </p>
    <div class="tb">
      <table>
        <tr>
          <th>Agent</th>
          <th>What it does</th>
          <th>Today</th>
        </tr>
        ${Object.entries(agents).map(agentRow).join('')}
      </table>
    </div>`;

function limitView() {
  const agents = state.coachBook.config?.team;
  return html`<details>
    <summary>Your team of agents, and your daily limit</summary>
    ${agents ? teamTable(agents) : ''}
    <form id="lf">
      <label for="ln">Questions to Gemini in one day, at most</label
      ><input id="ln" type="number" min="${LIMITS.min}" max="${LIMITS.max}" value="${dailyLimit()}" />
      <p class="small soft" id="lm1" role="status">
        It protects you from surprises, also if one day you pay. It is only for this device.
      </p>
      <button class="go">Save my limit</button>
    </form>
  </details>`;
}

function statusText() {
  if (!state.geminiKey) return 'It is off.';
  if (isBackupWorking()) {
    return 'The free limit of Gemini is used up, and the backup is answering. It cannot hear your voice.';
  }
  return isGeminiResting() ? 'It is on, but the free limit is used up. New answers wait.' : 'It is on, on this device.';
}

export const geminiView = () =>
  html`<h2>Gemini</h2>
    <p>
      With your key, the app explains what you save, corrects your voice and your texts, writes new exercises and
      decides in a few seconds if another answer is also right. If its free limit ends, a backup in Cloudflare follows
      the same instructions, also free. Only your voice waits for Gemini.
    </p>
    <p id="am" role="status" class="soft">${statusText()}</p>
    ${
      state.geminiKey
        ? html`<p class="small soft">${limitNote()}</p>
            ${limitView()}`
        : ''
    }${speedNote()}
    <form id="af">
      <label for="ak">Google AI Studio key</label
      ><input
        id="ak"
        type="password"
        autocomplete="off"
        placeholder="${state.geminiKey ? 'Saved. Paste another one to change it' : 'Paste it here'}"
      />
      <p class="small soft">
        Get it free at
        <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a>, in a
        project without billing. It stays in this browser. On the free plan, Google can use what you send to improve its
        products: your answers, your texts and your voice when you record it.
      </p>
      <div class="row">
        <button class="go" style="margin:0">Try it and save</button>
        ${state.geminiKey ? '<button type="button" id="ao">Turn it off</button>' : ''}
      </div>
    </form>`;

function saveLimit(event) {
  event.preventDefault();
  const limit = Math.max(LIMITS.min, Math.min(LIMITS.max, Number($('#ln').value) || DEFAULT_LIMIT));
  localStore.set('budget', limit);
  $('#ln').value = limit;
  $('#lm1').textContent = `Saved. The app stops by itself at ${limit} questions a day.`;
}

function explainKeyError({ status }) {
  if ([400, 401, 403].includes(status)) return 'Google does not accept this key. Copy it again.';
  if (status === 429) return 'The free limit is used up for now. Try later.';
  return 'It did not answer. Check your connection and try again.';
}

/** The key is saved only if it answers a small question. */
async function tryKey(event) {
  event.preventDefault();
  const key = $('#ak').value.trim();
  const status = $('#am');
  if (!key) return;
  status.textContent = 'Trying it…';
  const example = { item: 'scarce', type: 'word', meaning: 'in very short supply; hard to find' };
  try {
    await judgeAnswer(example, 'limited', null, key);
    state.geminiKey = key;
    localStore.set('ai', key);
    $('#ak').value = '';
    status.className = '';
    status.textContent = 'It works. From now on, it checks your answers.';
  } catch (error) {
    status.className = 'err';
    status.textContent = explainKeyError(error);
  }
}

export function connectGemini() {
  if ($('#lf')) $('#lf').onsubmit = saveLimit;
  if ($('#af')) $('#af').onsubmit = tryKey;
  if (!$('#ao')) return;
  $('#ao').onclick = () => {
    state.geminiKey = '';
    localStore.del('ai');
    openSettings();
  };
}
