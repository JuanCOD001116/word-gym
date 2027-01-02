// A text as in the exam: no hints, and the corrections come at the end. He can save words, but he sees them only then.
import { marksByPart } from '../../core/ielts-questions.js';
import { coachBox } from '../coach/diagnosis.js';
import { debriefBox } from '../debrief/debrief-box.js';
import { savePart } from '../exam/full-exam.js';
import { offerWords, showSaved } from '../touch/touch-words.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml, lettersOnly } from '../../lib/text.js';
import { recordActivity, saveAndReport } from '../../services/outbox.js';
import { playEffect } from '../../services/sound-effects.js';
import { minutesSpent } from '../../store/activity.js';
import { attemptToSave, examAttempts } from '../../store/attempts.js';
import { isReadingDone } from '../../store/exam-progress.js';
import { finishFlowStep, fullName } from '../../store/flow.js';
import { state } from '../../store/state.js';
import { currentLevel, newStreakDays } from '../../store/streak.js';
import { startCountdown } from '../../ui/clock.js';
import { dropPlates, setStatus } from '../../ui/header.js';
import { cousinOf, lessonsList } from '../../ui/growth.js';
import { icon } from '../../ui/icons.js';
import { emptyQuestions, markQuestions, questionsView, readAnswer } from '../../ui/ielts-questions-view.js';
import { kilo } from '../../ui/kilo.js';
import { goHome } from '../../ui/navigation.js';
import { BACK_TO_PRACTISE, celebration, openPage, RETURN_LABELS, RETURN_TABS } from '../../ui/page.js';
import { weakestCard } from '../../ui/weakest-card.js';

export function readingTab() {
  const left = state.readings.filter((text) => !isReadingDone(text) && !text.long).sort((a, b) => a.band - b.band);
  const long = state.readings.filter((text) => text.long && !isReadingDone(text));
  const done = state.readings.filter(isReadingDone);
  const row = (text) =>
    html`<button class="tp" data-r="${escapeHtml(text.id)}">
      ${icon('exam', 1)}
      <div>
        <span>${escapeHtml(text.title)}</span
        ><small>Around band ${text.band}. ${text.minutes} minutes, ${text.q.length} questions.${cousinOf(text)}</small>
      </div>
    </button>`;
  return html`${BACK_TO_PRACTISE}
    <h2 style="margin-top:10px">Reading</h2>
    <p>
      Here there are no hints and no explanations while you answer. You see every mistake at the end, as in a real mock
      test.
    </p>
    ${state.readings.length ? weakestCard('reading') : ''} ${lessonsList('reading')}
    ${
      long.length
        ? html`<h2>The real length</h2>
            <p class="soft small">
              About 850 words and 13 questions in 20 minutes, like each of the three texts of the exam. Train your clock
              here.
            </p>
            <div class="topics">${long.map(row).join('')}</div>
            <h2>Short texts</h2>`
        : ''
    }${left.length ? html`<div class="topics">${left.map(row).join('')}</div>` : html`<p class="soft">${state.isDemo ? 'Connect your repository to see the texts.' : state.readings.length ? 'You have read them all. A new one arrives in the morning.' : 'The texts are not here yet. Open the app again in a minute.'}</p>`}${
      done.length
        ? html`<details>
            <summary>${done.length} finished</summary>
            <div class="topics" style="margin-top:8px">${done.map(row).join('')}</div>
          </details>`
        : ''
    }`;
}

const EMPTY_ADVICE = 'In the exam, a wrong answer costs nothing, so always write something.';

/** Without the article, and with the digits as letters, because lettersOnly deletes them. */
const comparable = (text) =>
  lettersOnly(text.replace(/\d/g, (digit) => 'abcdefghij'[digit])).replace(/^(the|a|an) /, '');

function textView(text) {
  const paragraph = (words, i) =>
    html`<p>${text.lists?.headings ? html`<b class="pl">${'ABCDEFG'[i]}</b> ` : ''}${escapeHtml(words)}</p>`;
  return html`<div id="words">
      <article class="text">
        <h2>${escapeHtml(text.title)}</h2>
        ${text.text.map(paragraph).join('')}
      </article>
      <p class="soft small">
        Is there a word that you want to learn? Touch it, or select some. You see what it means when you finish.
      </p>
      <form id="rq">
        <h2>Questions</h2>
        ${questionsView(text)}
        <p class="err" id="ch" hidden></p>
        <button class="go">Finish and check</button>
      </form>
    </div>
    ${text.long ? '<button type="button" id="flip" class="flip1">Questions</button>' : ''}`;
}

/** In a long text the questions are far away: one button goes to them and comes back to the same place. */
function connectFlip(isOpen) {
  const button = $('#flip');
  const place = { text: 0, questions: null };
  const isInQuestions = () => $('#rq').getBoundingClientRect().top < innerHeight * 0.5;
  button.onclick = () => {
    if (isInQuestions()) {
      place.questions = scrollY;
      scrollTo(0, place.text);
    } else {
      place.text = scrollY;
      scrollTo(0, place.questions ?? $('#rq').getBoundingClientRect().top + scrollY - 70);
    }
  };
  const rename = () => {
    if (!isOpen() || !$('#flip')) return removeEventListener('scroll', rename);
    button.textContent = isInQuestions() ? 'Back to the text' : 'Questions';
  };
  addEventListener('scroll', rename, { passive: true });
}

function roundName(text, how) {
  if (how === 'full') return fullName(text.id);
  if (text.mine) return `Text: ${text.title}`;
  return `${how === 'sunday' ? 'Sunday reading' : 'IELTS'} ${text.id}`;
}

function advice(right, total) {
  if (right === total) return 'Perfect. The next text can be harder.';
  if (right >= total * 0.7) return 'Solid. Look at where you slipped.';
  return 'Go question by question: the proof is in the text.';
}

const resultView = ({ text, right, total, isRepeated, levelBefore }) =>
  html`<div class="end">
      ${kilo(right >= total * 0.6 ? 'cheer' : 'happy')}
      <h2>${right} of ${total}</h2>
      <p>${advice(right, total)}</p>
      <p id="sv" role="status">
        ${isRepeated ? 'You had already read this one, so it does not count again.' : 'Saving to your progress…'}
      </p>
      ${isRepeated ? '' : celebration(levelBefore)}
    </div>
    ${text.used?.length ? html`<p><b>Your words in this text:</b> ${text.used.map(escapeHtml).join(', ')}.</p>` : ''}
    <div id="db"></div>
    <div id="kept"></div>
    <div id="cb"></div>`;

async function report(text, how, given, saved) {
  const isRepeated = isReadingDone(text) && how !== 'full';
  const minutes = minutesSpent();
  const marks = markQuestions(
    text,
    given,
    (a, b) => comparable(a) === comparable(b),
    (question) => html`<p>${escapeHtml(question.why)}</p>`,
  );
  const right = marks.filter(Boolean).length;
  const total = marks.length;
  const attempts = examAttempts(text, given, marks, 'reading');
  const levelBefore = currentLevel();
  let facts = null;
  if (!isRepeated) {
    facts = recordActivity({
      round: roundName(text, how),
      minutes,
      answers: [],
      exam: { skill: 'reading', right, total },
      skills: { reading: marksByPart(text, marks) },
      ...(attempts.length && { attempts: attempts.map(attemptToSave) }),
    });
  }
  finishFlowStep(`${right} of ${total} right`);
  if (how === 'full') return savePart();
  const streakDays = state.isDemo || isRepeated ? 0 : newStreakDays();
  setStatus(`${right} of ${total} right in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`);
  app.insertAdjacentHTML('afterbegin', resultView({ text, right, total, isRepeated, levelBefore }));
  app.insertAdjacentHTML(
    'beforeend',
    html`<button class="go" id="hm" style="margin-top:16px">${RETURN_LABELS[how] || 'Back to the texts'}</button>`,
  );
  showSaved($('#kept'), saved);
  coachBox($('#cb'), attempts);
  debriefBox($('#db'), facts);
  $('#hm').onclick = () => {
    goHome(null, '', RETURN_TABS[how] || 'ielts');
    scrollTo(0, 0);
  };
  scrollTo(0, 0);
  playEffect('end');
  if (right === total || streakDays) dropPlates();
  if (!isRepeated) await saveAndReport($('#sv'));
}

/** how: "sunday", "full" or "session", or nothing if he only practises. */
export function openReading(text, how) {
  const page = Object.assign(openPage('IELTS reading'), {
    page: false,
    reading: text,
    how,
    id: text.id,
    mode: 'reading',
    title: text.title,
  });
  const isOpen = () => state.activity === page;
  app.innerHTML = textView(text);
  startCountdown({
    since: page.t,
    minutes: text.minutes,
    isRunning: () => isOpen() && !page.answered,
    show: setStatus,
    whenOver: 'Time is up. In the exam you would stop here.',
  });
  if (text.long) connectFlip(isOpen);
  const saved = offerWords($('#words'), { isExam: () => !page.answered });
  $('#rq').onsubmit = (event) => {
    event.preventDefault();
    if (page.answered) return;
    const given = text.q.map(readAnswer);
    const warning = emptyQuestions(given, EMPTY_ADVICE);
    if (warning && $('#ch').hidden) {
      $('#ch').hidden = false;
      $('#ch').textContent = `${warning} Press again to finish.`;
      return;
    }
    page.answered = true;
    $('#flip')?.remove();
    $('#ch').hidden = true;
    $('#rq .go').hidden = true;
    return report(text, how, given, saved);
  };
}
