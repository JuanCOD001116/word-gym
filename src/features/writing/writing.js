// The writing desk: he writes a text as in the exam, and Gemini corrects it like a strict examiner.
import { savePart } from '../exam/full-exam.js';
import { debriefBox } from '../debrief/debrief-box.js';
import { reportView, textToSave, wordsUsedWell } from './report.js';
import { chooseTask, drafts, drawingData } from './tasks.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { countWords, escapeHtml, tidy } from '../../lib/text.js';
import { correctWriting } from '../../services/examiner.js';
import { explainGeminiError } from '../../services/gemini.js';
import { recordActivity, saveAndReport, sendOutbox } from '../../services/outbox.js';
import { addToList } from '../../services/saved-list.js';
import { playEffect } from '../../services/sound-effects.js';
import { minutesSpent } from '../../store/activity.js';
import { finishFlowStep, fullName } from '../../store/flow.js';
import { state } from '../../store/state.js';
import { currentLevel } from '../../store/streak.js';
import { chartView } from '../../ui/charts.js';
import { startCountdown } from '../../ui/clock.js';
import { lessonsList } from '../../ui/growth.js';
import { icon } from '../../ui/icons.js';
import { goHome } from '../../ui/navigation.js';
import { BACK_TO_PRACTISE, confirmLeaving, copyForTutor, openPage, RETURN_TABS } from '../../ui/page.js';
import { weakestCard } from '../../ui/weakest-card.js';

const MIN_WORDS = 20;

function deskView(task, { isExam, canChange, wantedWords }) {
  const wanted = html`<p>Try to use three of these:</p>
    <ul class="todo">
      ${wantedWords.map((word) => html`<li>${escapeHtml(word.item)}</li>`).join('')}
    </ul>`;
  const plan = html`<div class="lesson">
    <p><b>Plan it first:</b> ${task.tip}</p>
  </div>`;
  return html`<h2>${task.name}</h2>
    <p class="ask">${escapeHtml(task.question)}</p>
    ${task.drawing ? chartView(task.drawing) : ''}${wantedWords.length ? wanted : ''}${
      isExam ? html`<p class="soft">Write at least ${task.words} words in ${task.minutes} minutes.</p>` : plan
    }
    <form id="wf">
      <textarea
        id="tx"
        rows="12"
        autocomplete="off"
        autocorrect="off"
        autocapitalize="off"
        spellcheck="false"
        aria-label="Your text"
        placeholder="Write here. The spell checker is off, as in the exam."
      ></textarea>
      <p class="soft count"><span id="wc">0 words</span><span id="ck"></span></p>
      <p class="err" id="ch" hidden></p>
      <button class="go">Correct it</button>
    </form>
    ${canChange ? '<button id="ot" style="width:100%;text-align:center;margin-top:10px">Another question</button>' : ''}
    <p class="soft small">If you leave, your text stays on this device.</p>`;
}

const requestFor = (task, text) =>
  `TASK (${task.examPart}, at least ${task.words} words): ${task.question}${task.drawing ? `\nDATA: ${JSON.stringify(drawingData(task.drawing))}` : ''}\n\nHIS TEXT (${countWords(text)} words):\n${text}`;

function saveWord(word) {
  addToList(word);
  sendOutbox().catch(() => {}); // it stays on this device and goes with the next round
}

class Desk {
  constructor({ kind, how, wantedWords, keep }) {
    Object.assign(this, { kind, how, wantedWords, task: chooseTask(kind, keep) });
    this.isFullTest = how === 'full';
    this.isCorrected = false;
    this.isBusy = false;
    this.wasWarned = false;
  }

  get isOpen() {
    return state.activity === this.page;
  }

  open() {
    this.page = openPage('Writing desk', () => this.leave());
    app.innerHTML = deskView(this.task, {
      isExam: this.isFullTest || this.kind === 'sunday',
      canChange: !this.isFullTest && ['para', 'essay'].includes(this.kind),
      wantedWords: this.wantedWords,
    });
    this.box = $('#tx');
    this.box.value = drafts.get(this.kind)?.text || '';
    this.countWords();
    let timer = 0;
    this.box.oninput = () => {
      this.countWords();
      clearTimeout(timer);
      timer = setTimeout(() => this.isCorrected || drafts.save(this.kind, this.task.prompt.id, this.box.value), 800);
    };
    startCountdown({
      since: this.page.t,
      minutes: this.task.minutes,
      isRunning: () => this.isOpen && !this.isCorrected,
      show: (text) => ($('#ck').textContent = text),
    });
    if ($('#ot')) $('#ot').onclick = () => this.changeQuestion();
    $('#wf').onsubmit = (event) => {
      event.preventDefault();
      if (!this.isBusy) this.send();
    };
  }

  countWords() {
    $('#wc').textContent = `${countWords(this.box.value)} of ${this.task.words} words`;
    this.box.style.height = 'auto';
    this.box.style.height = `${Math.max(260, this.box.scrollHeight + 4)}px`;
  }

  leave() {
    if (!this.isCorrected) {
      if (this.box.value.trim()) drafts.save(this.kind, this.task.prompt.id, this.box.value);
      else drafts.remove(this.kind);
    }
    this.goBack();
  }

  goBack() {
    goHome(null, '', RETURN_TABS[this.how] || 'writing');
  }

  changeQuestion() {
    const change = () => {
      drafts.remove(this.kind);
      openDesk(this.kind, null, this.how, this.wantedWords);
    };
    if (!this.box.value.trim()) return change();
    confirmLeaving('Another question?', 'The text that you have written is deleted.', 'Yes, another one', change);
  }

  say(message) {
    $('#ch').hidden = !message;
    $('#ch').textContent = message;
  }

  /** Returns false, and says why, if the text is not ready to be corrected. */
  isReady(text) {
    const words = countWords(text);
    if (words < MIN_WORDS) {
      this.say('Write a little more, so there is something to correct.');
      return false;
    }
    if (words < this.task.words * 0.8 && !this.wasWarned) {
      this.wasWarned = true;
      this.say(
        `The task asks for ${this.task.words} words, and you have ${words}. In the exam you lose points for this. Press again if you want the correction now.`,
      );
      return false;
    }
    if (!state.geminiKey && !state.isDemo) {
      copyForTutor($('#wf .go'), `check-writing\n\nTask: ${this.task.question}\n\n${text}`);
      this.say(
        'The correction here needs your Gemini key (Settings). I copied your text, so you can paste it to your tutor in Antigravity.',
      );
      return false;
    }
    return true;
  }

  setBusy(isBusy, label) {
    this.isBusy = isBusy;
    this.box.disabled = isBusy;
    $('#wf .go').disabled = isBusy;
    $('#wf .go').textContent = label;
  }

  async send() {
    const text = this.box.value.trim().replace(/[ \t]+/g, ' ');
    if (!this.isReady(text)) return;
    this.say('');
    this.setBusy(true, 'Reading your text…');
    let correction;
    try {
      correction = await correctWriting(requestFor(this.task, text), text);
    } catch (error) {
      if (!this.isOpen) return;
      this.setBusy(false, 'Try again');
      this.say(`${explainGeminiError(error)} Your text is safe.`);
      return;
    }
    if (this.isOpen) await this.report(correction, tidy(text));
  }

  async report(correction, text) {
    this.isCorrected = true;
    drafts.remove(this.kind);
    const minutes = minutesSpent();
    const levelBefore = currentLevel();
    const usedWords = wordsUsedWell(this.wantedWords, text, correction.errors);
    const round = this.isFullTest ? fullName('') : this.task.round;
    const facts = recordActivity(textToSave({ task: this.task, round, minutes, text, correction, usedWords }));
    finishFlowStep(`Around band ${correction.band}`);
    app.innerHTML = reportView({
      correction,
      text,
      words: countWords(text),
      minutes,
      usedWords,
      levelBefore,
      how: this.how,
    });
    if (this.isFullTest) return savePart();
    app.querySelectorAll('[data-up]').forEach((button) => {
      button.onclick = () => {
        saveWord(tidy(correction.upgrades[button.dataset.up].precise));
        button.disabled = true;
        button.textContent = 'On your list';
      };
    });
    scrollTo(0, 0);
    playEffect('end');
    $('#hm').onclick = () => this.goBack();
    if ($('#ag')) $('#ag').onclick = () => openDesk(this.kind, this.task.prompt);
    await saveAndReport($('#sv'));
    await debriefBox($('#db'), facts);
  }
}

/** keep: the same task again. how: "sunday", "full" or "session" when it is a part of something bigger. */
export function openDesk(kind = 'para', keep, how = kind === 'sunday' ? 'sunday' : '', wantedWords = []) {
  new Desk({ kind, how, wantedWords, keep }).open();
}

export function writingTab() {
  const options = [
    ['para', 'pen', 'One good paragraph', '100 words. 12 minutes'],
    ['essay', 'book', 'Task 2: full essay', '250 words. 40 minutes'],
    ['chart', 'bars', 'Task 1', 'A chart, a map or a process'],
  ];
  const last = state.sessions
    .filter((mark) => mark.skill === 'writing' && mark.band && !/Ten questions/.test(mark.topic))
    .at(-1);
  return html`${BACK_TO_PRACTISE}
    <h2 style="margin-top:10px">Writing desk</h2>
    <p>
      Every mistake, the four bands of the exam and your weakest paragraph at band 8.
      ${last ? html`Your last estimate: <b>band ${last.band}</b>.` : ''}
    </p>
    ${state.geminiKey || state.isDemo ? weakestCard('writing') : ''}
    <div class="modes">
      ${options
        .map(
          ([kind, picture, title, details]) =>
            html`<button data-desk="${kind}">
              ${icon(picture, 1)}<span
                ><b>${title}</b><small>${drafts.get(kind) ? 'You have a draft here' : details}</small></span
              >
            </button>`,
        )
        .join('')}<button data-plan1="1">
        ${icon('branch', 1)}<span><b>Plan an essay</b><small>Five minutes, only the ideas</small></span></button
      ><button data-m="write">
        ${icon('wrench', 1)}<span><b>Repair shop</b><small>Fix sentences</small></span>
      </button>
    </div>
    ${lessonsList('essay', 'chart')}
    <p class="soft small">
      Each text is saved as a note in your vault, in <b>10-English-IELTS/Writing</b>, so your tutor can read it too.
    </p>`;
}
