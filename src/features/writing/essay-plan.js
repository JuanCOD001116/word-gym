// Five minutes to plan an essay: the part that decides the band.
import { PLAN_PARTS, PLAN_SCHEMA } from '../../core/schemas.js';
import { cardsOfPractice } from '../../core/feedback-card.js';
import { correctedText, validErrors } from '../../core/sentence-check.js';
import { SAMPLE_PLAN } from '../../demo/samples.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml, tidy } from '../../lib/text.js';
import { askGemini } from '../../services/coach-team.js';
import { sampleAnswer } from '../../services/examiner.js';
import { explainGeminiError } from '../../services/gemini.js';
import { recordActivity, saveAndReport } from '../../services/outbox.js';
import { playEffect } from '../../services/sound-effects.js';
import { minutesSpent } from '../../store/activity.js';
import { nextUnasked } from '../../store/prompts.js';
import { state } from '../../store/state.js';
import { currentLevel } from '../../store/streak.js';
import { startCountdown } from '../../ui/clock.js';
import { kilo } from '../../ui/kilo.js';
import { goHome, openDesk } from '../../ui/navigation.js';
import { celebration, openPage } from '../../ui/page.js';
import { errorList } from '../../ui/word-parts.js';

const MINUTES = 5;
const MAX_EMPTY = 2;

const planView = (task) =>
  html`<h2>Five minutes, one plan</h2>
    <p class="ask">${escapeHtml(task.q)}</p>
    <div class="lesson">
      <p>
        <b>Do not write the essay.</b> Write only short notes. Two ideas that are really different, and one concrete
        example for each.
      </p>
    </div>
    <form id="wf">
      ${PLAN_PARTS.map(([part, label]) => html`<label for="p-${part}">${label}</label><textarea id="p-${part}" rows="2" spellcheck="false" autocomplete="off"></textarea>`).join('')}
      <p class="soft count"><span></span><span id="ck"></span></p>
      <p class="err" id="ch" hidden></p>
      <button class="go">Look at my plan</button>
    </form>`;

function partView([part, label], plan, opinion) {
  const comment = opinion.comments.find((one) => one.part === part) || { good: true, note: '' };
  const better = comment.good ? '' : opinion.better.find((one) => one.part === part)?.text;
  return html`<div class="fb ${comment.good ? 'ok' : 'mid'}">
    <b>${label}</b>
    <p>${escapeHtml(plan[part] || 'Empty')}</p>
    ${comment.note ? html`<p>${escapeHtml(tidy(comment.note))}</p>` : ''}
    ${better ? html`<p><b>Better:</b> ${escapeHtml(tidy(better))}</p>` : ''}
  </div>`;
}

const opinionView = ({ plan, opinion, errors, levelBefore }) =>
  html`<div class="end">
      ${kilo(opinion.answers_question ? 'cheer' : 'think')}
      <h2>
        ${opinion.answers_question ? 'Your plan answers the question' : 'Careful: it does not answer the question yet'}
      </h2>
      <p id="sv" role="status">Saving to your progress…</p>
      ${celebration(levelBefore)}
    </div>
    ${PLAN_PARTS.map((part) => partView(part, plan, opinion)).join('')}
    ${
      errors.length
        ? html`<h2>Your English</h2>
            ${errorList(errors)}`
        : ''
    }
    <div class="fb mid">
      <b>Your next step</b>
      <p>${escapeHtml(tidy(opinion.next))}</p>
    </div>
    <button class="go" id="e1">Write the essay with this plan</button>
    <button id="e2" class="wide1">Plan another one</button>`;

const askExaminer = (task, plan) =>
  state.isDemo
    ? sampleAnswer(SAMPLE_PLAN)
    : askGemini(
        'examiner',
        state.teacherRules.plan,
        `QUESTION: ${task.q}\n\nHIS PLAN:\n${PLAN_PARTS.map(([part]) => `${part}: ${plan[part] || '(empty)'}`).join('\n')}`,
        PLAN_SCHEMA,
        { temperature: 0.3, ms: 45000 },
      );

/** Each part that can be better is a card, with the comment about it as the reason. */
function cardsOfPlan(plan, { comments = [], better = [] }, errors) {
  const improved = PLAN_PARTS.filter(([part]) => plan[part] && better.some((one) => one.part === part));
  const answers = improved.map(([part, label]) => ({
    ask: label,
    text: plan[part],
    better: better.find((one) => one.part === part).text,
    errors: errors.filter((error) => plan[part].includes(error.wrong)),
    next: comments.find((one) => one.part === part)?.note,
  }));
  return cardsOfPractice('plan', answers);
}

export function openEssayPlan(keepTask) {
  const task = keepTask || nextUnasked('plan', state.prompts.task2);
  const page = openPage('Plan an essay', () => goHome(null, '', 'writing'));
  const isOpen = () => state.activity === page;
  let isCorrected = false;
  app.innerHTML = planView(task);
  startCountdown({
    since: page.t,
    minutes: MINUTES,
    isRunning: () => isOpen() && !isCorrected,
    show: (text) => ($('#ck').textContent = text),
    whenOver: 'Time is up: finish your sentence',
  });

  const say = (message) => {
    $('#ch').hidden = false;
    $('#ch').textContent = message;
  };

  const report = async (plan, opinion) => {
    isCorrected = true;
    const text = Object.values(plan).join(' ');
    const errors = validErrors(opinion.errors, text);
    const levelBefore = currentLevel();
    recordActivity({
      round: 'Essay plan',
      chat: true,
      minutes: minutesSpent(),
      answers: [],
      feedback: cardsOfPlan(plan, opinion, errors),
      ...(errors.length && { written: [correctedText(text.slice(0, 900), '', errors)] }),
    });
    scrollTo(0, 0);
    app.innerHTML = opinionView({ plan, opinion, errors, levelBefore });
    $('#e1').onclick = () => openDesk('essay', task);
    $('#e2').onclick = () => openEssayPlan();
    playEffect('end');
    await saveAndReport($('#sv'));
  };

  $('#wf').onsubmit = async (event) => {
    event.preventDefault();
    const plan = Object.fromEntries(PLAN_PARTS.map(([part]) => [part, tidy($(`#p-${part}`).value)]));
    const empty = PLAN_PARTS.filter(([part]) => !plan[part]);
    if (empty.length > MAX_EMPTY) return say('Write at least your answer and two ideas.');
    if (!state.geminiKey && !state.isDemo) return say('This needs your Gemini key, in Settings.');
    const button = $('#wf .go');
    button.disabled = true;
    button.textContent = 'Reading your plan…';
    let opinion;
    try {
      opinion = await askExaminer(task, plan);
    } catch (error) {
      if (!isOpen()) return;
      button.disabled = false;
      button.textContent = 'Try again';
      return say(`${explainGeminiError(error)} Your plan is safe.`);
    }
    if (isOpen()) await report(plan, opinion);
  };
}
