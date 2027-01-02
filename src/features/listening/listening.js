// A listening as in the exam: the audio plays once, and the corrections come at the end.
import { debriefBox } from '../debrief/debrief-box.js';
import { LISTENING_PARTS } from '../../core/areas.js';
import { marksByPart } from '../../core/ielts-questions.js';
import { normalizeHeard } from '../../core/listening-answers.js';
import { coachBox } from '../coach/diagnosis.js';
import { savePart } from '../exam/full-exam.js';
import { $, app, onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { editDistance, escapeHtml } from '../../lib/text.js';
import { loadAudio } from '../../services/listening-audio.js';
import { recordActivity, saveAndReport } from '../../services/outbox.js';
import { playEffect } from '../../services/sound-effects.js';
import { minutesSpent } from '../../store/activity.js';
import { attemptToSave, examAttempts } from '../../store/attempts.js';
import { isListeningDone } from '../../store/exam-progress.js';
import { finishFlowStep, fullName } from '../../store/flow.js';
import { state } from '../../store/state.js';
import { currentLevel } from '../../store/streak.js';
import { nextListening } from '../../store/weak-points.js';
import { dropPlates, setStatus } from '../../ui/header.js';
import { cousinOf, lessonsList } from '../../ui/growth.js';
import { icon } from '../../ui/icons.js';
import { offerWords } from '../touch/touch-words.js';
import { emptyQuestions, mapDrawing, markQuestions, questionsView, readAnswer } from '../../ui/ielts-questions-view.js';
import { kilo } from '../../ui/kilo.js';
import { goHome } from '../../ui/navigation.js';
import { BACK_TO_PRACTISE, celebration, confirmLeaving, openPage, RETURN_LABELS, RETURN_TABS } from '../../ui/page.js';
import { weakestCard } from '../../ui/weakest-card.js';

const SECONDS_TO_READ = 40;
const WORDS_PER_MINUTE = 150;

const minutesOf = (listening) =>
  Math.round(listening.lines.reduce((sum, [, text]) => sum + text.split(' ').length, 0) / WORDS_PER_MINUTE) + 1;

const isSameAnswer = (one, other) => normalizeHeard(one) === normalizeHeard(other);

// ---------- what he sees ----------

const introView = (listening, canTrain) =>
  html`<h2>${escapeHtml(listening.title)}</h2>
    <p class="soft">
      ${LISTENING_PARTS[listening.part]}. ${listening.q.length} questions, about ${minutesOf(listening)} minutes.
    </p>
    <div class="lesson">
      <p>
        <b>How it works:</b> first you have ${SECONDS_TO_READ} seconds to read the questions. Then the audio plays
        <b>once</b>. Write while you listen.
      </p>
      <p>
        ${
          listening.part === 1
            ? 'Listen for people who change their mind: the first number is often a trap.'
            : 'The questions use other words. Listen for the idea, not for the word.'
        }
      </p>
    </div>
    <p id="au" class="soft" role="status">Getting the audio…</p>
    <button class="go" id="g1" disabled>Start: one time, like the exam</button>
    ${
      canTrain
        ? '<button id="g2" disabled style="width:100%;text-align:center;margin-top:10px">Train: I can stop and go back</button>'
        : ''
    }`;

const TRAINING_BUTTONS =
  '<div class="row" id="p4" hidden><button id="p5">Pause</button><button id="p6">Back 8 seconds</button></div>';

const testView = (listening, isTraining) =>
  html`<div class="tape">
      <button id="p1" class="go">Play now</button>
      <div>
        <b id="p2">Read the questions</b>
        <div class="meter"><i id="p3" style="width:0"></i></div>
      </div>
      ${isTraining ? TRAINING_BUTTONS : ''}
    </div>
    <form id="rq">
      <h2 style="margin-top:14px">${escapeHtml(listening.head)}</h2>
      ${listening.map ? mapDrawing(listening.map) : ''}${questionsView(listening)}
      <p class="err" id="ch" hidden></p>
      <button class="go">Finish and check</button>
    </form>`;

function advice(right, total) {
  if (right === total) return 'Perfect ear.';
  if (right >= total * 0.75) return 'That is the level of a band 7.';
  if (right >= total * 0.5) return 'Good base. Hear again each part that you missed.';
  return 'This is what we train. Press "Hear this part again" in each mistake, and read it at the same time.';
}

const resultView = ({ right, total, isRepeated, levelBefore }) =>
  html`<div class="end">
      ${kilo(right >= total * 0.6 ? 'cheer' : 'happy')}
      <h2>${right} of ${total}</h2>
      <p>${advice(right, total)}</p>
      <p id="sv" role="status">
        ${isRepeated ? 'You already did this one, so it does not count again.' : 'Saving to your progress…'}
      </p>
      ${isRepeated ? '' : celebration(levelBefore)}
    </div>
    <div id="db"></div>
    <div id="cb"></div>`;

const scriptView = (listening, how) =>
  html`<details>
      <summary>Read the whole script</summary>
      <p class="soft small">Press a name to hear that line. Touch a word, or select some, to know what they mean.</p>
      <div class="script">
        ${listening.lines
          .map(
            ([who, text], i) =>
              html`<button type="button" data-line="${i}" aria-label="Hear line ${i + 1}">
                  ${icon('sound')}<b>${escapeHtml(listening.who[who] || who)}</b>
                </button>
                <p>${escapeHtml(text)}</p>`,
          )
          .join('')}
      </div>
    </details>
    <button class="go" id="hm" style="margin-top:16px">${RETURN_LABELS[how] || 'Back to listening'}</button>`;

// ---------- the test ----------

/** how: "sunday", "full" or "session", or nothing if he only practises. */
class ListeningTest {
  #isPlaying = false;
  #isOver = false;
  #hasStarted = false;
  #isDone = false;

  constructor(listening, how) {
    Object.assign(this, { listening, how });
    this.isFullTest = how === 'full';
    this.isRepeated = isListeningDone(listening) && !this.isFullTest;
  }

  async open() {
    this.page = openPage('IELTS listening', () => this.askToLeave());
    this.page.off = () => this.audio?.stop();
    app.innerHTML = introView(this.listening, this.how !== 'sunday' && !this.isFullTest);
    this.audio = await loadAudio(this.listening);
    if (!this.isOpen) return this.audio?.stop();
    if (!this.audio) {
      $('#au').textContent = 'This browser has no voices, so it cannot play this one.';
      return;
    }
    $('#au').textContent = this.audio.real
      ? `Accent: ${this.audio.accent}.`
      : 'The real voices of this one are still being recorded. For now, your browser reads it.';
    for (const [id, isTraining] of [
      ['#g1', false],
      ['#g2', true],
    ]) {
      if (!$(id)) continue;
      $(id).disabled = false;
      $(id).onclick = () => this.start(isTraining);
    }
  }

  get isOpen() {
    return state.activity === this.page;
  }

  askToLeave() {
    if (!this.#hasStarted || this.#isDone) return this.leave();
    confirmLeaving('Leave this listening?', 'Your answers here are not saved.', 'Leave', () => this.leave());
  }

  leave() {
    goHome(null, '', RETURN_TABS[this.how] || 'listening');
  }

  start(isTraining) {
    this.audio.unlock(); // a phone only plays an audio that he has touched
    this.isTraining = isTraining;
    this.#hasStarted = true;
    this.page.t = Date.now();
    app.innerHTML = testView(this.listening, isTraining);
    scrollTo(0, 0);
    $('#p1').onclick = () => this.play();
    if (isTraining) this.connectTraining();
    this.countDown(SECONDS_TO_READ);
    $('#rq').onkeydown = goToNextBox;
    $('#rq').onsubmit = (event) => {
      event.preventDefault();
      if (!this.#isDone) this.finish();
    };
  }

  say(text) {
    if ($('#p2')) $('#p2').textContent = text;
  }

  async play() {
    if (this.#isPlaying || !this.isOpen) return;
    this.#isPlaying = true;
    $('#p1').hidden = true;
    if ($('#p4')) $('#p4').hidden = false;
    this.say(this.isTraining ? 'Listen' : 'Listen: it plays only once');
    try {
      await this.audio.play(() => {
        this.#isOver = true;
        if (!this.isOpen || this.#isDone) return;
        this.say('End. Check your answers.');
        $('#p3').style.width = '100%';
      });
    } catch {
      this.#isPlaying = false;
      $('#p1').hidden = false;
      this.say('Press to play');
    }
  }

  connectTraining() {
    let isPaused = false;
    const setPaused = (value) => {
      isPaused = value;
      $('#p5').textContent = isPaused ? 'Continue' : 'Pause';
    };
    $('#p5').onclick = () => {
      setPaused(!isPaused);
      if (isPaused) this.audio.pause();
      else this.audio.resume();
    };
    $('#p6').onclick = () => {
      this.audio.back();
      setPaused(false);
    };
  }

  /** The seconds to read the questions, and then the bar of the audio. */
  countDown(secondsLeft) {
    if (!this.isOpen || this.#isDone) return;
    if (!this.#isPlaying) {
      this.say(`Read the questions. It starts in ${secondsLeft} s`);
      if (secondsLeft <= 0) this.play();
    } else if (!this.#isOver) {
      $('#p3').style.width = `${this.audio.at() * 100}%`;
    }
    setTimeout(() => this.countDown(this.#isPlaying ? secondsLeft : secondsLeft - 1), 1000);
  }

  finish() {
    const given = this.listening.q.map(readAnswer);
    const warning = [
      this.#isOver ? '' : 'The audio has not finished.',
      emptyQuestions(given, 'A wrong answer costs nothing, so always write something.'),
    ].filter(Boolean);
    if (warning.length && $('#ch').hidden) {
      $('#ch').hidden = false;
      $('#ch').textContent = `${warning.join(' ')} Press again to finish.`;
      return;
    }
    this.#isDone = true;
    this.audio.stop();
    this.report(given);
  }

  /** Under each question: the piece of the audio with its answer. */
  explain(question, given, isRight, answers) {
    const isNear =
      !isRight &&
      question.t === 'gap' &&
      given &&
      answers.some((answer) => {
        const wanted = normalizeHeard(answer);
        return wanted.length > 4 && editDistance(wanted, normalizeHeard(given)) <= 2;
      });
    return html`${isNear ? '<p>Very close, but in the exam the spelling and every number count.</p>' : ''}
      ${question.why ? html`<p>${escapeHtml(question.why)}</p>` : ''}
      <p class="hl">“${escapeHtml(this.listening.lines[question.line][1])}”</p>
      <button type="button" data-line="${question.line}">Hear this part again</button>`;
  }

  get roundName() {
    if (this.isFullTest) return fullName(this.listening.id);
    if (this.how !== 'sunday') return `Listening ${this.listening.id}`;
    return `${this.listening.part === 1 ? 'Sunday listening' : 'Sunday talk'} ${this.listening.id}`;
  }

  save(marks, attempts) {
    const right = marks.filter(Boolean).length;
    const note = this.isTraining ? 'with pauses' : '';
    return recordActivity({
      round: this.roundName,
      minutes: minutesSpent(),
      answers: [],
      exam: { skill: 'listening', right, total: marks.length, accent: this.audio.accent, note },
      skills: { listening: marksByPart(this.listening, marks) },
      ...(attempts.length && { attempts: attempts.map(attemptToSave) }),
    });
  }

  async report(given) {
    $('.tape').remove();
    $('#ch').hidden = true;
    $('#rq .go').hidden = true;
    const marks = markQuestions(this.listening, given, isSameAnswer, (question, i, isRight, answers) =>
      this.explain(question, given[i], isRight, answers),
    );
    const right = marks.filter(Boolean).length;
    const total = marks.length;
    const attempts = examAttempts(this.listening, given, marks, 'listening');
    const levelBefore = currentLevel();
    const facts = this.isRepeated ? null : this.save(marks, attempts);
    finishFlowStep(`${right} of ${total} right`);
    if (this.isFullTest) return savePart();
    setStatus(`${right} of ${total} right`);
    app.insertAdjacentHTML('afterbegin', resultView({ right, total, isRepeated: this.isRepeated, levelBefore }));
    app.insertAdjacentHTML('beforeend', scriptView(this.listening, this.how));
    offerWords($('.script'));
    onClick('[data-line]', ({ line }) => this.audio.line(Number(line)));
    $('#hm').onclick = () => {
      this.leave();
      scrollTo(0, 0);
    };
    scrollTo(0, 0);
    playEffect('end');
    if (right === total) dropPlates();
    coachBox($('#cb'), attempts);
    debriefBox($('#db'), facts);
    if (!this.isRepeated) await saveAndReport($('#sv'));
  }
}

/** Enter goes to the next box, as he would do on paper. It never sends the test by accident. */
function goToNextBox(event) {
  if (event.key !== 'Enter' || !event.target.matches('input[type=text]')) return;
  event.preventDefault();
  const boxes = [...app.querySelectorAll('#rq input[type=text]')];
  boxes[boxes.indexOf(event.target) + 1]?.focus();
}

export const openListening = (listening, how) => new ListeningTest(listening, how).open();

export function listeningTab() {
  const left = state.listenings.filter((listening) => !isListeningDone(listening));
  const done = state.listenings.filter(isListeningDone);
  const row = (listening) =>
    html`<button class="tp" data-l="${escapeHtml(listening.id)}">
      ${icon('ear', 1)}
      <div>
        <span>${escapeHtml(listening.title)}</span
        ><small
          >${LISTENING_PARTS[listening.part].split(':')[0]}, around band ${listening.band}.
          ${state.audioIndex[listening.id] ? state.audioIndex[listening.id].accent : state.isDemo ? 'Browser voices' : 'Voices on the way'}.${cousinOf(listening)}</small
        >
      </div>
    </button>`;
  const next = nextListening();
  return html`${BACK_TO_PRACTISE}
    <h2 style="margin-top:10px">Listening</h2>
    <p>It is the skill where you can win most points, so it is in your path almost every day.</p>
    ${next ? weakestCard('listening') : ''}
    <div class="modes" style="margin-top:12px">
      <button data-m="numbers">
        ${icon('ear', 1)}<span><b>Numbers and names</b><small>Times, prices, spelling</small></span></button
      ><button data-m="listen">
        ${icon('pen', 1)}<span><b>Listen and write</b><small>Whole sentences</small></span>
      </button>
    </div>
    ${lessonsList('listening', 'numbers', 'dictation')}
    ${
      [1, 2, 3, 4]
        .map((part) => {
          const texts = left.filter((listening) => listening.part === part);
          return texts.length
            ? html`<h2>${LISTENING_PARTS[part]}</h2>
                <div class="topics">${texts.map(row).join('')}</div>`
            : '';
        })
        .join('') ||
      html`<p class="soft">
        ${state.isDemo ? 'Connect your repository to hear them all.' : 'You have heard them all. New ones arrive in the morning.'}
      </p>`
    }${
      done.length
        ? html`<details>
            <summary>${done.length} finished</summary>
            <div class="topics" style="margin-top:8px">${done.map(row).join('')}</div>
          </details>`
        : ''
    }`;
}
