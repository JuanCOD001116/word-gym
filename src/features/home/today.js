// The first tab: what Kilo says, the news and the path of the day.
import { DAILY_ANSWERS, DAILY_MINUTES } from '../../core/leveling.js';
import { STATE_LABELS, stateOf } from '../../core/word-state.js';
import { dayOptionsView, dayPath } from './day-path.js';
import { reminderCard } from '../reminders/reminders.js';
import { addDays, hourInColombia, today, weekday } from '../../lib/dates.js';
import { html } from '../../lib/html.js';
import { localStore } from '../../lib/local-store.js';
import { capitalize, escapeHtml } from '../../lib/text.js';
import { queueRound, sendOutbox } from '../../services/outbox.js';
import { daysToExam } from '../../store/exam-progress.js';
import { currentSession } from '../../store/flow.js';
import { byUrgency, dueWords, unreadDecisions } from '../../store/selection.js';
import { state } from '../../store/state.js';
import { icon } from '../../ui/icons.js';
import { kilo, scene } from '../../ui/kilo.js';
import { cefrBadge } from '../../ui/word-parts.js';

const VERDICTS = {
  right: 'It was right',
  'right idea, other form': 'Right word, wrong form',
  'right idea, other grammar': 'Right idea, different grammar',
  'not right': 'It was not right',
  gone: 'That word is gone',
};

function decisionNews() {
  const decided = state.isDemo ? [] : unreadDecisions();
  const waiting = state.isDemo ? [] : state.pendingAnswers;
  return (
    (decided.length
      ? html`<section class="pause">
          <h2 style="margin:0 0 6px">Decided for you (${decided.length})</h2>
          <ul class="alts">
            ${decided.map((answer) => html`<li><b>${escapeHtml(answer.typed)}</b>${answer.verdict === 'not right' ? '' : cefrBadge(answer.cefr)} for <b>${escapeHtml(answer.item)}</b><br />${VERDICTS[answer.verdict] || ''}${/form/.test(answer.verdict) && answer.form ? html`: <b>${escapeHtml(answer.form)}</b>` : ''}. ${escapeHtml(answer.note)}</li>`).join('')}
          </ul>
          <button id="rd" class="go">Got it</button>
        </section>`
      : '') +
    (waiting.length
      ? html`<details>
          <summary>${waiting.length} ${waiting.length === 1 ? 'answer waits' : 'answers wait'} for a decision</summary>
          <ul class="alts">
            ${waiting.map((answer) => html`<li><b>${escapeHtml(answer.typed)}</b> for <b>${escapeHtml(answer.item)}</b><br /><span class="soft">${answer.tutor ? 'For your tutor, in Antigravity.' : 'For the morning review, or your tutor before that.'}</span></li>`).join('')}
          </ul>
        </details>`
      : '')
  );
}

export function wakeWaitingWords() {
  if (
    state.isDemo ||
    hourInColombia() < 9 ||
    localStore.get('woke', '') === today() ||
    !state.pendingAnswers.some((answer) => !answer.tutor && answer.date < today())
  ) {
    return;
  }
  localStore.set('woke', today());
  queueRound({ date: today(), round: 'morning review', answers: [] });
  sendOutbox().catch(() => {});
}

// The steps of today. Listening is where he can win most, so it comes almost every day. The tutor is always an extra.
const TUTOR_COMMANDS = [
  'weekly-review',
  'journal',
  'speaking part 3',
  'fix-my-mistakes',
  'journal',
  'listening part 1: times, prices and spelling',
  'ielts-exam',
];

/** What Kilo says: short, true and without guilt. */
function greeting({ days, isDoneToday, answers, minutes }, steps) {
  const left = DAILY_ANSWERS - answers;
  const news1 = unreadDecisions().length;
  const done = steps.every((step) => step.done);
  const gapDays = Object.keys(state.workByDay)
    .filter((date) => date < today())
    .sort()
    .at(-1);
  if (done) return ['cheer', 'Your path is done.', 'That is a full day. Rest is training too.'];
  if (isDoneToday) {
    return [
      'cheer',
      'Today counts.',
      `${days} ${days === 1 ? 'day' : 'days'} in a row. The rest of the path is extra weight.`,
    ];
  }
  if (news1) {
    return ['think', `I have news about ${news1} ${news1 === 1 ? 'answer' : 'answers'}.`, 'Have a look below.'];
  }
  if (answers || minutes) {
    return [
      'happy',
      `${left} more ${left === 1 ? 'answer' : 'answers'} and today is yours.`,
      `Or ${DAILY_MINUTES - minutes} more minutes, here or with your tutor.`,
    ];
  }
  if (gapDays && gapDays < addDays(today(), -2)) {
    return ['happy', 'Good to see you.', 'We start light: ten answers are enough.'];
  }
  return ['happy', 'Ready to lift?', 'Ten answers or 15 minutes, and today counts.'];
}

export function todayTab({ streak }) {
  const steps = dayPath();
  const now = steps.findIndex((step) => !step.done);
  const [mood, big, small] = greeting(streak, steps);
  const part = streak.isDoneToday
    ? 100
    : Math.max(streak.answers / DAILY_ANSWERS, streak.minutes / DAILY_MINUTES) * 100;
  return html`<section class="hero">
      ${scene()}${kilo(mood)}
      <div class="talk">
        <b>${big}</b><span>${small}</span>
        <div class="meter" role="img" aria-label="Goal of today: ${Math.round(part)}%">
          <i style="width:${part}%"></i>
        </div>
      </div>
    </section>
    ${state.isDemo ? '<p class="soft small">Demo with sample words. Nothing is saved.</p>' : ''}${daysToExam() > 0 ? html`<button class="days" data-go="progress"><b>${daysToExam()}</b> ${daysToExam() === 1 ? 'day' : 'days'} to your IELTS${state.goal.sure ? '' : ', more or less'}</button>` : ''}${coachCard()}${pausedCards()}${decisionNews()}${
      currentSession()
        ? html`<section class="pause">
            <p>
              <b>Your session is waiting</b><br /><span class="soft"
                >${currentSession().steps.filter((step) => step.done).length} of ${currentSession().steps.length} parts
                done</span
              >
            </p>
            <button class="go" data-go="session" style="margin-top:12px">Continue</button>
          </section>`
        : ''
    }${reminderCard()}
    <h2>Your path today</h2>
    ${dayOptionsView()}
    <ol class="path">
      ${steps
        .map(
          (step, i) =>
            html`<li class="${step.done ? 'done' : i === now ? 'now' : ''}">
              <span class="dot">${icon(step.done ? 'check' : step.i)}</span
              ><button data-m="${step.m}">
                <b>${escapeHtml(step.t)}</b
                ><small>${step.done ? 'Done. You can repeat it.' : escapeHtml(step.s)}</small>
              </button>
            </li>`,
        )
        .join('')}
    </ol>
    <p class="soft small">
      It starts with what you need most. <button class="link" data-go="progress">See why</button>
    </p>
    ${todayWords()}${
      state.isDemo
        ? ''
        : html`<button id="tutor" class="tutor1" data-copy="${escapeHtml(TUTOR_COMMANDS[weekday()])}">
            ${icon('chat', 1)}<span
              ><b>Extra: talk to your tutor</b
              ><small>Copy "${escapeHtml(TUTOR_COMMANDS[weekday()])}" for Antigravity</small></span
            >
          </button>`
    }`;
}

const pausedCards = () =>
  state.pausedRounds.list
    .map(
      (round, i) =>
        html`<section class="pause">
          <header>
            <p>
              <b>${escapeHtml(round.title)}</b><br /><span class="soft"
                >${round.i ? `You stopped at ${round.answers.filter((answer) => !answer.bonus).length} of ${round.total}` : 'Ready to start from the beginning'}</span
              >
            </p>
            <button data-x="${i}" aria-label="Remove ${escapeHtml(round.title)} from the list">×</button>
          </header>
          <div class="${round.i ? 'row' : ''}" ${round.i ? '' : 'style="margin-top:12px"'}>
            ${round.i ? html`<button class="go" data-c="${i}">Continue</button><button data-b="${i}">Start again</button>` : html`<button class="go" data-b="${i}">Start</button>`}
          </div>
        </section>`,
    )
    .join('');

const todayWords = () => {
  const words = byUrgency(dueWords()).slice(0, 24);
  return words.length
    ? html`<details>
        <summary>The words of today (${dueWords().length})</summary>
        <p class="soft small">These are the ones that come back today. Press one to see it before the round.</p>
        <div class="list">
          ${words.map((word) => html`<button data-w0="${escapeHtml(word.item)}"><i class="${STATE_LABELS[stateOf(word)][0]}"></i><b>${escapeHtml(word.item)}</b><small>${escapeHtml(word.meaning)}</small></button>`).join('')}
        </div>
      </details>`
    : '';
};

/** On the first screen: what matters today, and one button. */
const coachCard = () => {
  const plan = state.dayPlan?.date === today() ? state.dayPlan : null;
  const name = plan
    ? plan.pick.activity === 'topic' && plan.pick.topic
      ? capitalize(plan.pick.topic)
      : state.coachBook.contract?.activities[plan.pick.activity]
    : '';
  return plan && name
    ? html`<section class="coach1">
        <h2>${escapeHtml(plan.headline)}</h2>
        <p>${escapeHtml(plan.message)}</p>
        <div class="row">
          <button class="go" data-act1="1">${escapeHtml(name)}</button><button data-m="coach">Ask the coach</button>
        </div>
        <p class="soft small">${escapeHtml(plan.pick.why)}</p>
      </section>`
    : '';
};
