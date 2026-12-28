// Why he fails. First the code explains what it can know, and only the rest costs a question to Gemini.
import { SAMPLE_WHY } from '../../demo/samples.js';
import { connectChecks, reasonView } from './cause-view.js';
import { today } from '../../lib/dates.js';
import { $, element, onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { capitalize, escapeHtml, slug } from '../../lib/text.js';
import { canAskCoach, team } from '../../services/coach-team.js';
import { sampleAnswer } from '../../services/examiner.js';
import { explainGeminiError } from '../../services/gemini.js';
import { autosave, recordRound, sendOutbox } from '../../services/outbox.js';
import { diagnosisToSave } from '../../store/attempts.js';
import { state } from '../../store/state.js';
import { icon } from '../../ui/icons.js';
import { kilo } from '../../ui/kilo.js';
import { startActivity } from '../../ui/navigation.js';

const investigate = (attempts) => (state.isDemo ? sampleAnswer(SAMPLE_WHY(attempts)) : team.investigate(attempts));

/** Writes the reason next to his wrong answer, so nobody asks for it again. */
function rememberDiagnosis(log, reason) {
  Object.assign(log, reason);
  const saved = state.attempts.find((attempt) => attempt.id === log.id);
  if (saved) Object.assign(saved, diagnosisToSave(log));
  return log;
}

/** From the name of an activity to the activity. */
export function beginSuggested(activity, topic) {
  if (activity === 'topic' && topic) return startActivity('topic', slug(topic));
  return startActivity(activity === 'topic' ? 'weak' : activity);
}

/** Inside a correction: the reason, if the code knows it, or a button to ask for it. */
export function whyBox(correction, log) {
  if (!team.ready()) return;
  const [known] = team.look([log]).items;
  if (!known && !canAskCoach()) return;
  const box = element('div', { className: 'why1' });
  const show = (reason) => {
    rememberDiagnosis(log, reason);
    box.innerHTML = reasonView(reason);
    connectChecks(box, [reason]);
  };
  if (known) show(known);
  else {
    box.innerHTML = html`<button type="button" class="mine">${icon('spark')} Why did I get it wrong?</button>`;
    const button = $('button', box);
    button.onclick = async () => {
      button.disabled = true;
      button.textContent = 'Looking at how you think…';
      try {
        const { items } = await investigate([log]);
        if (box.isConnected) show(items[0]);
        if (state.activity) autosave(1);
      } catch (error) {
        button.disabled = false;
        button.textContent = `${explainGeminiError(error)} Try again`;
      }
    };
  }
  $('.h', correction).after(box); // first the reason, and then the rest
}

// ---------- at the end of a round: what all his mistakes have in common ----------

const activityName = ({ activity, topic }) =>
  activity === 'topic' && topic ? capitalize(topic) : state.coachBook.contract.activities[activity];

const nextStepView = (next) =>
  html`<button class="go" id="cn">${escapeHtml(activityName(next))}</button>
    <p class="soft small">${escapeHtml(next.reason)}</p>`;

const patternView = ({ evidence, advice }) =>
  html`<p>${escapeHtml(evidence)}</p>
    <p class="trick">${escapeHtml(advice)}</p>`;

function groupView(reasons, nameOf, isOpen) {
  return html`<details ${isOpen ? 'open' : ''}>
    <summary>${escapeHtml(reasons[0].label)} (${reasons.length})</summary>
    ${reasons
      .map(
        (reason) =>
          html`<div class="cs">
            <h3>${escapeHtml(nameOf(reason))}</h3>
            ${reasonView(reason)}
          </div>`,
      )
      .join('')}
  </details>`;
}

class RoundReview {
  constructor(box, logs) {
    this.box = box;
    this.logs = logs;
    this.reasons = logs.filter((log) => log.cause); // the ones that he has already asked for
    const { items, unknown, ask } = team.look(logs.filter((log) => !log.cause));
    this.unknown = unknown;
    this.isWorthAsking = ask;
    this.keep(items);
  }

  open() {
    const canAsk = this.unknown.length > 0 && canAskCoach();
    const mode = state.coachBook.config?.analysis || 'smart';
    if (canAsk && (mode === 'always' || (mode === 'smart' && this.isWorthAsking))) return this.investigate();
    this.draw({ note: canAsk ? html`<button id="ca">Explain ${this.unknownName()} too</button>` : '' });
  }

  unknownName() {
    const [first, ...others] = this.unknown;
    return others.length ? `the other ${this.unknown.length}` : `"${escapeHtml(first.item)}"`;
  }

  /** The new reasons go to the screen and to his memory. */
  keep(items) {
    if (!items.length) return;
    const logs = items.map((item) =>
      rememberDiagnosis(
        this.logs.find((log) => log.id === item.id),
        item,
      ),
    );
    this.reasons.push(...logs);
    recordRound({ date: today(), round: 'coach', answers: [], diagnoses: logs.map(diagnosisToSave) });
    if (!state.isDemo) sendOutbox().catch(() => {}); // it stays on this device and goes with the next round
  }

  /** By cause, the most common first. The same word with the same cause appears once. */
  groups() {
    const isFirst = (reason, i) =>
      this.reasons.findIndex((other) => other.item === reason.item && other.cause === reason.cause) === i;
    const groups = {};
    for (const reason of this.reasons.filter(isFirst)) (groups[reason.cause] ??= []).push(reason);
    return Object.values(groups).sort((a, b) => b.length - a.length);
  }

  async investigate() {
    this.draw({
      note: html`<p class="soft" role="status">Looking at ${this.unknownName()}. A few seconds…</p>`,
    });
    try {
      const opinion = await investigate(this.unknown);
      if (!this.box.isConnected) return;
      this.keep(opinion.items);
      this.draw({ opinion });
    } catch (error) {
      if (!this.box.isConnected) return;
      this.draw({
        note: html`<p class="soft">${explainGeminiError(error)}</p>
          <button id="ca">Try again</button>`,
      });
    }
  }

  title(groups, pattern) {
    if (pattern?.name) return `${capitalize(pattern.name)}.`;
    if (!groups.length) return '';
    const [first] = groups;
    return `${first[0].label}: ${first.length} ${first.length === 1 ? 'time' : 'times'}.`;
  }

  /** opinion: what the detective said about all of them together. note: a button or a message at the end. */
  draw({ opinion, note = '' }) {
    const groups = this.groups();
    if (!groups.length && !note) return (this.box.innerHTML = '');
    const nameOf = (reason) => reason.item || this.logs.find((log) => log.id === reason.id)?.item || '';
    const isOpen = (group) => groups.length === 1 || group.some((reason) => reason.check);
    this.box.innerHTML = html`<section class="coach1">
      <header>
        ${kilo('think')}
        <div>
          <h2>Why it happened</h2>
          <p>${escapeHtml(this.title(groups, opinion?.pattern))}</p>
        </div>
      </header>
      ${opinion?.pattern ? patternView(opinion.pattern) : ''}
      ${groups.map((group) => groupView(group, nameOf, isOpen(group))).join('')}
      ${opinion?.good ? html`<p><b>What went well:</b> ${escapeHtml(opinion.good)}</p>` : ''}${note}
      ${opinion?.next ? nextStepView(opinion.next) : ''}
    </section>`;
    connectChecks(
      this.box,
      this.reasons.filter((reason) => reason.check),
    );
    onClick('#cn', () => beginSuggested(opinion.next.activity, opinion.next.topic), this.box);
    onClick('#ca', () => this.investigate(), this.box);
  }
}

export function coachBox(box, logs) {
  if (box && logs.length && team.ready()) new RoundReview(box, logs).open();
}
