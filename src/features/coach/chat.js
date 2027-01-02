// A conversation with somebody who has all his work in front: his words, his mistakes and his exam.
import { SAMPLE_CHAT } from '../../demo/samples.js';
import { applyEffects, flushChat, openChat, saveChat } from './chat-memory.js';
import { beginSuggested } from './diagnosis.js';
import { today } from '../../lib/dates.js';
import { $, app, onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { inlineMarkdown } from '../../lib/markdown.js';
import { capitalize, countWords, escapeHtml } from '../../lib/text.js';
import { noteError } from '../../services/error-log.js';
import { team } from '../../services/coach-team.js';
import { sampleAnswer } from '../../services/examiner.js';
import { explainGeminiError } from '../../services/gemini.js';
import { state } from '../../store/state.js';
import { askForKey } from '../../ui/ask-for-key.js';
import { icon } from '../../ui/icons.js';
import { kilo } from '../../ui/kilo.js';
import { goHome } from '../../ui/navigation.js';
import { closeActivity, copyForTutor, openPage } from '../../ui/page.js';
import { mistakeList } from '../../ui/word-parts.js';

/** What the button says, and what it asks. */
const QUICK_QUESTIONS = [
  ['Why do I fail?', 'What do I fail most, and why?'],
  ['Ask me something', 'Ask me three questions about my hard words, one at a time.'],
  [
    'How do I sound?',
    'How do I sound when I speak and write? Use my feedback, and tell me the one change that helps me most.',
  ],
  ['Plan my day', 'What should I do today, and why?'],
  ['Correct my English', 'I want to write you something, and you correct it.'],
  ['Explain a word', 'Explain the difference between two words that I mix up.'],
];
const MAX_TURN_SECONDS = 180;

// ---------- what he sees ----------

const PAGE = html`<div id="cl" aria-live="polite"></div>
  <form id="cf">
    <textarea
      id="ct"
      rows="1"
      aria-label="Your message"
      placeholder="Write in English. I correct it too."
      maxlength="1500"
    ></textarea
    ><button class="go" aria-label="Send">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
    </button>
  </form>`;

const coachSays = (content, mood = 'happy') => html`<div class="msg him">${kilo(mood)}${content}</div>`;

const greeting = () =>
  state.dayPlan?.date === today()
    ? state.dayPlan.message
    : `I have your ${state.words.length} words, your last ${state.attempts.length} mistakes and your exam in front of me. Ask me anything.`;

function correctionView({ errors, better }) {
  if (!errors.length) {
    const natural = better ? html` <span class="soft">More natural: ${escapeHtml(better)}</span>` : '';
    return html`<p class="pencil well">✓ Well written.${natural}</p>`;
  }
  return html`<div class="pencil">
    <b>Your English: ${errors.length} ${errors.length === 1 ? 'mistake' : 'mistakes'}</b>${mistakeList(errors)}
    ${better ? html`<p><b>Better:</b> ${escapeHtml(better)}</p>` : ''}
  </div>`;
}

function activityButton({ activity, topic, why }) {
  const name = topic ? capitalize(topic) : state.coachBook.contract.activities[activity];
  return html`<button class="act" data-act="${escapeHtml(activity)}" data-top="${escapeHtml(topic || '')}">
    ${icon('bell', 1)}<span><b>${escapeHtml(name)}</b><small>${escapeHtml(why)}</small></span>
  </button>`;
}

function messageView({ role, text, fix, act, said }) {
  if (role === 'user') {
    return html`<div class="msg me">${inlineMarkdown(text)}</div>
      ${fix ? correctionView(fix) : ''}`;
  }
  const done = said?.length ? html`<small class="done2">${said.map(escapeHtml).join(' · ')}</small>` : '';
  return coachSays(html`<div>${inlineMarkdown(text)}${act ? activityButton(act) : ''}${done}</div>`);
}

const quickQuestions = () =>
  html`<div class="pills wrap">
    ${QUICK_QUESTIONS.map(([label], i) => html`<button type="button" data-q="${i}">${label}</button>`).join('')}
  </div>`;

/** The chat did not answer. If he asked about his mistakes, the numbers do not need Gemini. */
function errorView(error, question) {
  const isAboutMistakes = /mistake|error|wrong|fail|how many/i.test(question);
  return html`<p class="err">${explainGeminiError(error)} Your message is still here.</p>
    ${
      isAboutMistakes
        ? '<p>Your numbers do not need Gemini. They are always here:</p><button class="go" id="cnum">Your mistakes, counted</button>'
        : ''
    }`;
}

function noKeyScreen() {
  openPage('Coach', () => goHome());
  app.innerHTML = html`<div class="end">
      ${kilo('think')}
      <h2>Your coach needs a key</h2>
      <p>
        It answers with your whole memory in front: your words, your mistakes and your exam. It uses your free Gemini
        key on this device.
      </p>
    </div>
    <button class="go" id="k1">Add my key</button>
    <button id="k2" style="width:100%;text-align:center;margin-top:10px">
      Or copy "study" for my tutor in Antigravity
    </button>`;
  $('#k1').onclick = askForKey;
  $('#k2').onclick = (event) => copyForTutor(event.currentTarget, 'study');
}

// ---------- the conversation ----------

class CoachChat {
  #isBusy = false;
  #lastTurnAt = Date.now();

  constructor() {
    this.chat = openChat();
  }

  open(firstQuestion) {
    this.page = openPage('Coach', () => this.leave(goHome), 'reading chat');
    app.innerHTML = PAGE;
    this.connectBox();
    this.draw();
    if (firstQuestion) this.send(firstQuestion, { isPrepared: true });
  }

  get isOpen() {
    return state.activity === this.page;
  }

  leave(then) {
    flushChat();
    closeActivity();
    then();
  }

  connectBox() {
    const box = $('#ct');
    box.oninput = () => {
      box.style.height = 'auto';
      box.style.height = `${Math.min(180, box.scrollHeight + 4)}px`;
    };
    // on a phone, Enter is a new line
    box.onkeydown = (event) => {
      const sends = event.key === 'Enter' && !event.shiftKey && !event.isComposing;
      if (!sends || !matchMedia('(hover:hover)').matches) return;
      event.preventDefault();
      $('#cf').requestSubmit();
    };
    $('#cf').onsubmit = (event) => {
      event.preventDefault();
      const text = box.value;
      box.value = '';
      box.style.height = 'auto';
      this.send(text);
    };
  }

  draw({ isWaiting = false } = {}) {
    const list = $('#cl');
    list.innerHTML =
      coachSays(html`<div>${inlineMarkdown(greeting())}</div>`) +
      this.chat.list.map(messageView).join('') +
      (isWaiting ? coachSays('<div class="soft" role="status">Thinking…</div>', 'think') : '') +
      (!isWaiting && this.chat.list.length < 2 ? quickQuestions() : '');
    onClick('[data-q]', ({ q: number }) => this.send(QUICK_QUESTIONS[number][1], { isPrepared: true }), list);
    onClick('[data-act]', ({ act, top }) => this.leave(() => beginSuggested(act, top)), list);
    list.lastElementChild.scrollIntoView({ block: 'end' });
  }

  /** The coach answers and, at the same time, another agent corrects his English. */
  async ask(text, isPrepared) {
    if (state.isDemo) return [await sampleAnswer(SAMPLE_CHAT(text)), null];
    const correction =
      isPrepared || countWords(text) <= 2
        ? null
        : team.correct(text).catch((error) => {
            noteError(error); // without the correction, the conversation goes on
            return null;
          });
    return Promise.all([team.chat(this.chat.list), correction]);
  }

  /** isPrepared: the question is of the app, so there is no English of his to correct. */
  async send(text, { isPrepared = false } = {}) {
    if (this.#isBusy || !text.trim()) return;
    this.#isBusy = true;
    this.chat.list.push({ role: 'user', text: text.trim() });
    this.draw({ isWaiting: true });
    try {
      const [answer, correction] = await this.ask(text, isPrepared);
      this.receive(answer, correction?.english ? correction : null);
    } catch (error) {
      noteError(error);
      this.chat.list.pop();
      if (this.isOpen) this.showError(error, text);
    }
    this.#isBusy = false;
  }

  receive({ text, effects }, correction) {
    const seconds = Math.min(MAX_TURN_SECONDS, Math.round((Date.now() - this.#lastTurnAt) / 1000));
    this.#lastTurnAt = Date.now();
    const all = correction ? [...effects, { ...correction, type: 'writing' }] : effects;
    const said = applyEffects(all, this.chat, seconds);
    if (correction) this.chat.list.at(-1).fix = { errors: correction.errors, better: correction.better };
    const activity = effects.find((effect) => effect.type === 'activity');
    this.chat.list.push({
      role: 'model',
      text,
      ...(activity && { act: { activity: activity.activity, topic: activity.topic, why: activity.why } }),
      ...(said.length && { said }),
    });
    saveChat(this.chat);
    if (this.isOpen) this.draw();
  }

  showError(error, text) {
    this.draw();
    $('#ct').value = text;
    $('#cl').insertAdjacentHTML('beforeend', errorView(error, text));
    if ($('#cnum')) $('#cnum').onclick = () => goHome(null, '', 'mistakes');
    $('#cl').lastElementChild.scrollIntoView({ block: 'end' });
  }
}

export async function openCoach(firstQuestion) {
  if (!state.geminiKey && !state.isDemo) return noKeyScreen();
  await state.bankReady;
  if (!team.ready()) return goHome('The coach is not here yet. Try again in a minute.', 'fb mid');
  if (state.activity && !state.activity.page) return;
  new CoachChat().open(firstQuestion);
}
