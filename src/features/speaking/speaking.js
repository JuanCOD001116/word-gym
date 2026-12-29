// A talk: he answers aloud, Gemini listens, and at the end he reads every correction.
import { savePart } from '../exam/full-exam.js';
import { listenToYourselfView, notHeardView, notSentView, reportView, talkToSave, wordsUsedWell } from './report.js';
import { planTalk } from './talks.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { loadSounds } from '../../services/dictionary.js';
import { correctTalk } from '../../services/examiner.js';
import { explainGeminiError } from '../../services/gemini.js';
import { recordActivity, saveAndReport } from '../../services/outbox.js';
import { Recorder } from '../../services/recorder.js';
import { playEffect } from '../../services/sound-effects.js';
import { canSpeak, speak } from '../../services/speech.js';
import { minutesSpent } from '../../store/activity.js';
import { finishFlowStep, fullName } from '../../store/flow.js';
import { hardWords } from '../../store/selection.js';
import { state } from '../../store/state.js';
import { currentLevel } from '../../store/streak.js';
import { minutesAndSeconds } from '../../ui/clock.js';
import { drawProgressDots, setStatus } from '../../ui/header.js';
import { lessonsList } from '../../ui/growth.js';
import { icon } from '../../ui/icons.js';
import { goHome } from '../../ui/navigation.js';
import { BACK_TO_PRACTISE, confirmLeaving, openPage, RETURN_TABS, thinkingScreen } from '../../ui/page.js';
import { hearSentence, sentenceWithIpa } from '../../ui/pronunciation.js';
import { weakestCard } from '../../ui/weakest-card.js';

// ---------- what he sees ----------

const introView = ({ title, about }) =>
  html`<h2>${title}</h2>
    <p>${about}</p>
    <div class="lesson">
      <p>
        <b>How it works:</b> press the microphone, talk, and press it again. At the end Gemini writes what you said,
        with every mistake, and shows you how a band 8 student would say it.
      </p>
    </div>
    ${
      state.geminiKey || state.isDemo
        ? ''
        : html`<p class="err">
            Without your Gemini key you can record and hear yourself, but nobody corrects you. Add it in Settings, or
            talk to your tutor: "speaking part 2".
          </p>`
    }
    <p class="soft small">
      Your voice goes to Gemini only to correct it. The app does not keep the recording. On the free plan, Google can
      use it to improve its products.
    </p>
    <button class="go" id="g1">Start</button>
    <p id="mk" class="err" hidden></p>`;

const NO_MICROPHONE = html`The app cannot use your microphone. In Brave or Chrome: press the icon to the left of the
  address, Permissions, Microphone, Allow. Then press Start again. <br /><br />Or write what you would say:
  <button id="wr" type="button" style="margin-top:8px">Write my answers</button>`;

const list = (items, className) =>
  html`<ul class="${className}">
    ${items.map((item) => html`<li>${escapeHtml(item)}</li>`).join('')}
  </ul>`;

const questionView = ({ ask, say, words, aloud }) =>
  html`${
    aloud
      ? html`<p class="soft">Read it aloud. Look at: <b>${escapeHtml(aloud)}</b></p>
          ${sentenceWithIpa(ask)}${hearSentence(ask)}`
      : html`<p class="ask" id="aq">${escapeHtml(ask)}</p>`
  }${
    say
      ? html`<p>You should say:</p>
          ${list(say, 'cue')}`
      : ''
  }${words ? list(words, 'todo') : ''}`;

const prepareView = (question) =>
  html`${questionView(question)}
    <div class="lesson">
      <p><b id="pl">${question.prep} s to prepare</b></p>
      <p>Write only words, not sentences.</p>
    </div>
    <textarea id="nt" rows="4" aria-label="Your notes" placeholder="Your notes"></textarea>
    <button class="go" id="rd1">I am ready</button>`;

const writeView = (question) =>
  html`${questionView(question)}
    <textarea id="ty" rows="6" aria-label="Your answer" placeholder="Write it as you would say it"></textarea>
    <button class="go" id="nx">Next</button>`;

function timeLimit(seconds) {
  if (seconds < 60) return `${seconds} seconds`;
  if (seconds === 60) return '1 minute';
  return seconds === 90 ? 'one and a half minutes' : `${seconds / 60} minutes`;
}

const recordView = (question) =>
  html`${questionView(question)}${question.notes ? html`<p class="notes">${escapeHtml(question.notes)}</p>` : ''}
    <div class="micbox">
      <button id="mic" aria-label="Record">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
      </button>
      <p id="mt" role="status">Press and talk. Up to ${timeLimit(question.secs)}.</p>
      <div class="meter"><i id="mm" style="width:0"></i></div>
    </div>
    <div id="af1"></div>`;

// ---------- the talk, question by question ----------

class Talk {
  #recorder = new Recorder();
  #countdown = 0;
  #minutes;

  constructor({ kind, how, words }) {
    Object.assign(this, { kind, how, words }, planTalk(kind, words));
    this.isExam = kind === 'sunday' || kind === 'full'; // no second chance and no recordings until the end
    this.total = this.turns || this.questions.length;
    this.hasAnswers = false;
    this.isDone = false;
    this.isWritten = false; // without a microphone he writes what he would say
    this.isCutShort = false;
  }

  open() {
    this.page = openPage(this.kind === 'sunday' ? 'Sunday speaking' : 'Speaking', () => this.askToLeave());
    this.page.off = () => this.stopEverything();
    app.innerHTML = introView(this);
    $('#g1').onclick = () => this.begin();
  }

  get isOpen() {
    return state.activity === this.page;
  }

  stopEverything() {
    clearInterval(this.#countdown);
    this.#recorder.close();
    if (canSpeak) speechSynthesis.cancel();
  }

  leave() {
    this.stopEverything();
    goHome(null, '', RETURN_TABS[this.how] || 'speaking');
  }

  askToLeave() {
    if (!this.hasAnswers || this.isDone) return this.leave();
    confirmLeaving('Leave the conversation?', 'Your recordings are not saved.', 'Leave', () => this.leave());
  }

  async begin() {
    try {
      await this.#recorder.open();
    } catch {
      $('#mk').hidden = false;
      $('#mk').innerHTML = NO_MICROPHONE;
      $('#wr').onclick = () => {
        this.isWritten = true;
        this.ask(0);
      };
      return;
    }
    if (!this.isOpen) return this.#recorder.close();
    this.ask(0);
  }

  async ask(i) {
    if (!this.isOpen) return;
    if (!this.questions[i] && this.nextQuestion && i < this.turns && !this.isCutShort) {
      app.innerHTML = thinkingScreen('Listening…', 'My next question comes from what you said.');
      const question = await this.nextQuestion(this.questions);
      if (!this.isOpen) return;
      this.questions.push(question);
    }
    const question = this.questions[i];
    if (!question) return this.correct();
    clearInterval(this.#countdown);
    drawProgressDots(this.total, i);
    setStatus(`${i + 1} of ${this.total}`);
    scrollTo(0, 0);
    if (question.prep && !question.isReady) this.prepare(question, i);
    else if (this.isWritten) this.write(question, i);
    else this.record(question, i);
  }

  prepare(question, i) {
    app.innerHTML = prepareView(question);
    let left = question.prep;
    const ready = () => {
      clearInterval(this.#countdown);
      question.notes = $('#nt')?.value || '';
      question.isReady = true;
      this.ask(i);
    };
    $('#rd1').onclick = ready;
    this.#countdown = setInterval(() => {
      left--;
      if (left <= 0) ready();
      else $('#pl').textContent = `${left} s to prepare`;
    }, 1000);
  }

  write(question, i) {
    app.innerHTML = writeView(question);
    $('#nx').onclick = () => {
      question.text = $('#ty').value.trim();
      this.hasAnswers = true;
      this.ask(i + 1);
    };
  }

  record(question, i) {
    app.innerHTML = recordView(question);
    if (canSpeak && !question.wasSaid && !question.aloud) {
      question.wasSaid = true;
      speak(question.ask, 0.98);
    }
    const button = $('#mic');
    button.onclick = () => {
      if (this.#recorder.isRecording) return this.#recorder.stop();
      if (canSpeak) speechSynthesis.cancel();
      button.classList.add('on');
      button.setAttribute('aria-label', 'Stop');
      $('#af1').innerHTML = '';
      this.hasAnswers = true;
      this.#recorder.start({
        maxSeconds: question.secs,
        onTick(seconds) {
          $('#mt').textContent = `${minutesAndSeconds(seconds)}. Press to stop.`;
          $('#mm').style.width = `${Math.min(100, (seconds / question.secs) * 100)}%`;
        },
        onDone: (recording) => this.isOpen && this.showRecording(question, i, recording),
      });
    };
  }

  showRecording(question, i, { blob, seconds }) {
    if (question.url) URL.revokeObjectURL(question.url);
    Object.assign(question, { blob, seconds, url: URL.createObjectURL(blob) });
    const button = $('#mic');
    button.classList.remove('on');
    button.setAttribute('aria-label', 'Record again');
    button.disabled = this.isExam;
    const isShort = seconds < question.secs * 0.35;
    $('#mt').textContent =
      `${seconds} seconds. ${isShort ? 'You can say more: add a reason and an example.' : 'Good length.'}`;

    const isLastTurn = i + 1 >= this.total;
    const label = isLastTurn ? 'Finish' : this.nextQuestion ? 'Answer' : 'Next question';
    const canStop = this.nextQuestion && i > 0 && !isLastTurn;
    $('#af1').innerHTML = html`${
        this.isExam
          ? ''
          : html`<audio controls src="${question.url}" style="width:100%"></audio>
              <p class="soft small">Press the microphone to record it again.</p>`
      }<button class="go" id="nx">${label}</button
      >${canStop ? '<button id="nf" class="wide1">Finish here and correct me</button>' : ''}`;
    $('#nx').onclick = () => this.ask(i + 1);
    if (canStop) {
      $('#nf').onclick = () => {
        this.isCutShort = true;
        this.correct();
      };
    }
  }

  // ---------- the correction ----------

  async correct() {
    this.stopEverything();
    drawProgressDots(this.questions.length, this.questions.length);
    setStatus('');
    scrollTo(0, 0);
    this.#minutes ??= minutesSpent();
    const answered = this.questions.filter((question) => question.blob || question.text);
    if (!answered.length) return goHome('There was no recording.', 'fb mid', RETURN_TABS[this.how] || 'speaking');
    if (!state.geminiKey && !state.isDemo) {
      this.isDone = true;
      app.innerHTML = listenToYourselfView(answered);
      $('#hm').onclick = () => this.leave();
      return;
    }
    app.innerHTML = thinkingScreen(
      'Listening to you',
      `${answered.length} ${answered.length === 1 ? 'answer' : 'answers'}. It takes from five seconds to one minute.`,
    );
    const wanted = this.questions.flatMap((question) => question.words || []);
    const targets = [...new Set([...wanted, ...hardWords(20).map((word) => word.item)])];
    let correction;
    try {
      correction = await correctTalk(answered, { targets });
    } catch (error) {
      if (this.isOpen) this.showNotSent(error, answered);
      return;
    }
    await loadSounds(correction.sounds.map((sound) => sound.word)).catch(() => {});
    if (!this.isOpen) return;
    if (correction.answers.some((answer) => answer.text)) return this.report(correction);
    app.innerHTML = notHeardView();
    $('#r1').onclick = () => openSpeaking(this.kind, this.how, this.words);
  }

  showNotSent(error, answered) {
    app.innerHTML = notSentView(explainGeminiError(error), answered);
    $('#r1').onclick = () => this.correct();
    $('#hm').onclick = () => this.askToLeave();
  }

  async report(correction) {
    this.isDone = true;
    const isFullTest = this.how === 'full';
    const usedWords = wordsUsedWell(correction);
    const levelBefore = currentLevel();
    recordActivity(
      talkToSave({
        kind: this.kind,
        round: isFullTest ? fullName('') : this.title,
        title: this.title,
        minutes: this.#minutes,
        correction,
        usedWords,
      }),
    );
    finishFlowStep(`Around band ${correction.band}`);
    app.innerHTML = reportView({ correction, usedWords, levelBefore, how: this.how });
    if (isFullTest) return savePart();
    scrollTo(0, 0);
    playEffect('end');
    $('#hm').onclick = () => this.leave();
    if ($('#ag')) $('#ag').onclick = () => this.repeat();
    await saveAndReport($('#sv'));
  }

  /** The same questions again, now that he has read the corrections. */
  async repeat() {
    for (const question of this.questions) {
      Object.assign(question, { blob: null, url: null, wasSaid: false, isReady: false });
    }
    this.isDone = false;
    this.hasAnswers = false;
    this.#minutes = undefined;
    this.page.t = Date.now();
    if (!this.isWritten) {
      try {
        await this.#recorder.open();
      } catch {
        return goHome('The microphone is not available.', 'fb mid', RETURN_TABS[this.how] || 'speaking');
      }
    }
    this.ask(0);
  }
}

/** kind: a talk of talks.js. how: "sunday", "full" or "session" when it is a part of something bigger. */
export function openSpeaking(kind = 'p2', how = kind === 'sunday' ? 'sunday' : '', words) {
  new Talk({ kind, how, words }).open();
}

export function speakingTab() {
  const options = [
    ['p1', 'chat', 'Part 1', 'Four quick questions. 3 minutes'],
    ['p2', 'cup', 'Part 2', 'One topic, two minutes'],
    ['p3', 'ask', 'Part 3', 'Opinions. 4 minutes'],
    ['words', 'cards', 'Talk with your words', 'Four of your hard words'],
    ['explain', 'spark', 'Explain anything', 'A surprise topic'],
    ['live', 'heart', 'A real conversation', 'Each question comes from your answer'],
    ['full', 'exam', 'Full test', 'The three parts. 12 minutes'],
  ];
  const last = state.sessions
    .filter((mark) => mark.skill === 'speaking' && mark.band && !/Ten questions/.test(mark.topic))
    .at(-1);
  return html`${BACK_TO_PRACTISE}
    <h2 style="margin-top:10px">Speaking</h2>
    <p>
      You talk, and Gemini corrects what you really said.
      ${last ? html`Your last estimate: <b>band ${last.band}</b>.` : 'The first time gives you your starting point.'}
    </p>
    ${state.geminiKey || state.isDemo ? weakestCard('speaking') : ''}
    <div class="modes">
      ${options
        .map(
          ([kind, picture, title, details]) =>
            html`<button data-talk="${kind}">
              ${icon(picture, 1)}<span><b>${title}</b><small>${details}</small></span>
            </button>`,
        )
        .join('')}
    </div>
    ${lessonsList('talk')}`;
}
