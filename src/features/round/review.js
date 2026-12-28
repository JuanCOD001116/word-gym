// The screen at the end of a round: the marks and every mistake with its explanation.
import { GEAR } from '../../core/leveling.js';
import { isGrammar, spokenForm } from '../../core/word-state.js';
import { overcomeCard } from '../story/then-and-now.js';
import { whenText } from '../../lib/dates.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { findWord } from '../../store/answers.js';
import { sentenceWithIpa, soundLine } from '../../ui/pronunciation.js';
import { mistakeList, otherWays, usageBox } from '../../ui/word-parts.js';

const paragraph = (text) => (text ? html`<p>${escapeHtml(text)}</p>` : '');
const hisAnswer = (label, { given }) => (given ? html`<p>${label}: ${escapeHtml(given)}</p>` : '');
const comesBack = (word) => html`<p class="small"><b>Comes back ${whenText(word.next)}</b></p>`;

const reasonList = (reasons) =>
  html`<ul class="alts why">
    ${reasons.map(([option, reason]) => html`<li><s>${escapeHtml(option)}</s>: ${escapeHtml(reason)}.</li>`).join('')}
  </ul>`;

const sentenceReview = (answer, errors, disagree) =>
  html`<h3>${escapeHtml(answer.item)}</h3>
    <p>You wrote: ${escapeHtml(answer.given || '')}</p>
    ${mistakeList(errors)}${paragraph(answer.why)}${disagree}`;

const exerciseReview = (answer, word, errors, disagree, isTest) =>
  html`<h3>${escapeHtml(word.item)}</h3>
    ${isGrammar(word) ? '' : soundLine(word.item, spokenForm(word))}
    <p>${escapeHtml(word.meaning)}</p>
    ${isTest && answer.ask1 ? html`<p class="soft">${escapeHtml(answer.ask1)}</p>` : ''}
    ${hisAnswer('You answered', answer)}${mistakeList(errors)}${sentenceWithIpa(answer.full)}
    ${answer.reasons ? reasonList(answer.reasons) : ''}${paragraph(answer.why)}
    ${usageBox(word)}${otherWays(word)}${disagree}${comesBack(word)}`;

const wordReview = (answer, word, errors) =>
  html`<h3>${escapeHtml(word.item)}</h3>
    ${soundLine(word.item, spokenForm(word))}
    <p>${escapeHtml(word.meaning)}</p>
    ${hisAnswer('You answered', answer)}${mistakeList(errors)} ${word.example ? sentenceWithIpa(word.example) : ''}
    ${word.watch_out ? html`<p><b>Watch out:</b> ${escapeHtml(word.watch_out)}</p>` : ''}
    ${otherWays(word)}${comesBack(word)}`;

function reviewOf(answer, { answers, isTest }) {
  const word = findWord(answer.of || answer.item);
  if (!word) return '';
  const errors = answer.form?.errors || [];
  const disagree =
    isTest && answer.hisFull && !answer.noAsk
      ? html`<button class="mine" data-ap="${answers.indexOf(answer)}">I think my answer is also right</button>`
      : '';
  const content = answer.fix
    ? sentenceReview(answer, errors, disagree)
    : answer.full
      ? exerciseReview(answer, word, errors, disagree, isTest)
      : wordReview(answer, word, errors);
  return html`<div class="rev">${content}</div>`;
}

function title({ answers, good, bad, decided }) {
  if (!good.length && !bad.length) return 'Round finished';
  if (good.length === decided) return 'Every plate is on the bar';
  return good.length >= answers.length * 0.7 ? 'Strong round' : 'Good training';
}

function levelUp({ levelBefore, level }) {
  if (level <= levelBefore) return '';
  const gear = GEAR.find(([from]) => from > levelBefore && from <= level);
  const prize = gear ? `Kilo wins: ${gear[1].toLowerCase()}.` : 'Kilo is stronger.';
  return html`<p class="party">Level ${level}. ${prize}</p>`;
}

const streak = (days) =>
  days
    ? html`<p class="party">
        Today counts. ${days === 1 ? 'Your streak starts now: 1 day.' : `${days} days in a row.`}
      </p>`
    : '';

const waitingBox = (waiting) =>
  waiting.length
    ? html`<div class="rev">
        <h3>Waiting for a decision (${waiting.length})</h3>
        <p>
          ${waiting.map((answer) => html`<b>${escapeHtml(answer.given)}</b> for ${escapeHtml(answer.item)}`).join('<br>')}
        </p>
        <p class="small">They count for nothing until they are decided. These words are not asked again meanwhile.</p>
      </div>`
    : '';

const mistakesBox = ({ bad, ...round }) =>
  bad.length
    ? html`<h2>To review (${bad.length})</h2>
        ${bad.map((answer) => reviewOf(answer, round)).join('')}<button class="go" id="re">
          Practise ${bad.length === 1 ? 'it' : `these ${bad.length}`} now
        </button>`
    : '';

function rightAnswer(answer) {
  const word = answer.fix ? null : findWord(answer.item);
  return html`<li>
    <span>${escapeHtml(answer.item)}</span><span class="soft">${word ? whenText(word.next) : ''}</span>
  </li>`;
}

const rightBox = (good) =>
  good.length
    ? html`<details>
        <summary>${good.length} right</summary>
        <ul class="done">
          ${good.map(rightAnswer).join('')}
        </ul>
      </details>`
    : '';

export function reviewView(round) {
  const { good, waiting, decided, isTest, kilosWon, bestRow, streakDays, isDayDone, next, left } = round;
  return html`<div class="end">
      <h2>${title(round)}</h2>
      <div class="nums">
        <div><b>+${kilosWon}</b>kg lifted</div>
        <div><b>${decided ? Math.round((good.length / decided) * 100) : 0}%</b>right</div>
        <div><b>${bestRow}</b>best row</div>
      </div>
    </div>
    ${levelUp(round)}
    <p id="sv" role="status">Saving to your progress…</p>
    ${
      isTest
        ? '<p class="soft">This was a test: no hints and no corrections until now. Read each mistake below.</p>'
        : ''
    }${streak(streakDays)}${overcomeCard(good.map((answer) => answer.of || answer.item))}${waitingBox(waiting)}${mistakesBox(round)}${rightBox(good)}
    <div id="cb"></div>
    <h2>One more step</h2>
    <p>Say one of these words out loud in a sentence about your day. That is how it becomes yours.</p>
    ${isDayDone ? '<p class="soft">Your day is complete. Stopping here is fine too.</p>' : ''}
    ${left ? html`<p class="soft">${left}</p>` : ''}
    <button id="again" class="go" style="margin-top:16px">${next ? `Next: ${next.t}` : 'One more round'}</button>
    <button id="hm" style="width:100%;text-align:center;margin-top:10px">Back to today</button>`;
}
