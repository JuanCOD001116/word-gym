// The complete exam: ten parts, no help, and the marks only at the end. It continues on any day.
import { bandsOfFullTest } from '../../core/ielts-bands.js';
import { today } from '../../lib/dates.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { localStore } from '../../lib/local-store.js';
import { pickOne } from '../../lib/random.js';
import { escapeHtml } from '../../lib/text.js';
import { saveAndReport } from '../../services/outbox.js';
import { playEffect } from '../../services/sound-effects.js';
import { isListeningDone, isReadingDone, SUNDAY_PARTS, sundayExamOf } from '../../store/exam-progress.js';
import { currentFullExam, FULL_PARTS, newFullId } from '../../store/flow.js';
import { state } from '../../store/state.js';
import { nextReading } from '../../store/weak-points.js';
import { drawProgressDots, dropPlates, setStatus } from '../../ui/header.js';
import { icon } from '../../ui/icons.js';
import { kilo } from '../../ui/kilo.js';
import {
  goHome,
  openCoach,
  openDesk,
  openListening,
  openReading,
  openSettings,
  openSpeaking,
  startActivity,
} from '../../ui/navigation.js';
import { closeActivity, confirmLeaving, openPage } from '../../ui/page.js';
import { bandsView } from '../../ui/word-parts.js';

const savedReviews = () => localStore.get('full-reviews', {});

/** The correction waits, closed, until the end of the exam. */
function sealPart(part, markup) {
  const id = state.flow?.id || today();
  const reviews = savedReviews();
  const page = document.createElement('div');
  page.innerHTML = markup;
  page.querySelectorAll('button,audio,.end,#sv,form>.err').forEach((control) => control.remove());
  localStore.set('full-reviews', { [id]: { ...(reviews[id] || {}), [part]: page.innerHTML.slice(0, 90000) } });
}

export function examTab() {
  const exam = currentFullExam();
  const done = Object.keys(exam.parts).length;
  const sun = SUNDAY_PARTS.filter(([sunday]) => sundayExamOf()[sunday]).length;
  const lastBands = exam.last && bandsOfFullTest(exam.last.parts);
  const tile = (attr, picture, title, details) =>
    html`<button ${attr}>
      ${icon(picture, 1)}<span><b>${title}</b><small>${details}</small></span>
    </button>`;
  return html`<h2 style="margin-top:14px">Exam</h2>
    <p>
      Here nobody helps you: no hints, no corrections until the end, and a clock. It is the only way to know your real
      level.
    </p>
    <section class="coach1 full1">
      <header>
        ${kilo(done ? 'happy' : 'cheer')}
        <div>
          <h2>Full IELTS test</h2>
          <p>The four skills, 2 hours and 40 minutes.</p>
        </div>
      </header>
      ${done ? html`<div class="meter" role="img" aria-label="${done} of ${FULL_PARTS.length} parts done"><i style="width:${(done / FULL_PARTS.length) * 100}%"></i></div>` : ''}<button
        class="go"
        data-go="full"
      >
        ${done ? `Continue: ${done} of ${FULL_PARTS.length} parts done` : 'Open the full test'}
      </button>
      <p class="soft small">You can stop between two parts and go on later, on any device.</p>
    </section>
    ${lastBands ? html`<p class="soft">Your last full test, ${escapeHtml(exam.last.id.slice(0, 10))}: <b>${lastBands.all ? `around band ${lastBands.all}` : 'not finished'}</b>. <button class="link" data-res="${escapeHtml(exam.last.id)}">See the results</button></p>` : ''}
    <div class="modes" style="margin-top:14px">
      <button data-go="weekly" class="wide sun1">
        ${icon('exam', 1)}<span
          ><b>Sunday exam</b
          ><small
            >${sun === 6 ? 'Done this week' : sun ? `${sun} of 6 parts done` : 'The short version. One hour, in parts'}</small
          ></span
        >
      </button>
    </div>
    <h2>Only one skill</h2>
    <div class="modes">
      ${tile('data-one="listening"', 'ear', 'Listening', 'One audio, one time')}${tile('data-one="reading"', 'book', 'Reading', 'One text, 20 minutes')}${tile('data-desk="chart"', 'bars', 'Writing, task 1', 'A chart. 20 minutes')}${tile('data-desk="essay"', 'pen', 'Writing, task 2', 'An essay. 40 minutes')}${tile('data-talk="full"', 'chat', 'Speaking', 'The three parts')}${tile('data-m="test"', 'bell', 'Your own words', '12 questions, no help')}
    </div>
    ${state.geminiKey || state.isDemo ? '' : '<p class="soft small">Writing and speaking need your Gemini key, in Settings.</p>'}`;
}

export function fullTab() {
  const exam = currentFullExam();
  const parts = exam.parts;
  const done = Object.keys(parts).length;
  const now = FULL_PARTS.findIndex(([part]) => !parts[part]);
  return html`<button data-go="exam" class="back1">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7" /></svg>Exam
    </button>
    <h2 style="margin-top:10px">Full IELTS test</h2>
    <p>
      ${done ? `${done} of ${FULL_PARTS.length} parts done. You see the marks and every correction when you finish.` : 'Do it in the order of the real one. Prepare water, paper and a quiet room. Your marks and corrections come at the end.'}
    </p>
    <ol class="path">
      ${FULL_PARTS.map(
        ([part, picture, title, time], j) =>
          html`<li class="${parts[part] ? 'done' : j === now ? 'now' : ''}">
            <span class="dot">${icon(parts[part] ? 'check' : picture)}</span
            ><button data-full="${part}" ${parts[part] ? 'disabled' : ''}>
              <b>${title}</b><small>${parts[part] ? 'Saved. No marks yet' : time}</small>
            </button>
          </li>`,
      ).join('')}
    </ol>
    ${done ? '<button id="fe" class="wide1">Finish now and see my results</button>' : ''}`;
}

export function openFullPart(name) {
  const exam = currentFullExam();
  const id = exam.id || newFullId();
  const usedT = new Set(Object.values(exam.all).flatMap((one) => Object.values(one).map((done1) => done1.text)));
  state.flow = { type: 'full', k: name, id };
  if (name[0] === 'l') {
    const part = +name[1];
    const texts = state.listenings.filter((text) => text.part === part);
    const text =
      texts
        .filter((text) => !isListeningDone(text) && !usedT.has(text.id))
        .sort((a, b) => !state.audioIndex[a.id] - !state.audioIndex[b.id])[0] ||
      texts.filter((text) => !usedT.has(text.id))[0] ||
      pickOne(texts);
    return text
      ? openListening(text, 'full')
      : goHome('The listenings are not here yet. Try in a minute.', 'fb mid', 'full');
  }
  if (name[0] === 'r') {
    const want = [6.5, 7, 7.5][name[1] - 1];
    const texts = state.readings.filter((text) => !text.mine);
    const text =
      texts
        .filter((text) => !isReadingDone(text) && !usedT.has(text.id))
        .sort((a, b) => !a.long - !b.long || Math.abs(a.band - want) - Math.abs(b.band - want))[0] ||
      texts.filter((text) => !usedT.has(text.id))[0] ||
      pickOne(texts);
    return text ? openReading(text, 'full') : goHome('The texts are not here yet. Try in a minute.', 'fb mid', 'full');
  }
  if (!state.geminiKey && !state.isDemo) return openSettings();
  if (name === 'w1') return openDesk('chart', null, 'full');
  if (name === 'w2') return openDesk('essay', null, 'full');
  openSpeaking('full', 'full');
}

/** After a part of the full test: nothing about the marks, only what comes next. */
export async function savePart() {
  app.querySelectorAll('option:checked').forEach((control) => control.setAttribute('selected', ''));
  app.querySelectorAll('input').forEach((input) => {
    input.setAttribute('value', input.value);
    input.toggleAttribute('checked', input.checked);
  });
  sealPart(state.flow.k, app.innerHTML);
  const exam = currentFullExam();
  const left = FULL_PARTS.filter(([part]) => !exam.parts[part]);
  document.body.classList.remove('reading');
  scrollTo(0, 0);
  drawProgressDots(FULL_PARTS.length, FULL_PARTS.length - left.length);
  setStatus('');
  app.innerHTML = html`<div class="end">
      ${kilo('cheer')}
      <h2>${left.length ? 'Part saved' : 'You finished the exam'}</h2>
      <p>
        ${left.length ? 'No marks yet, as in the real one. Breathe, drink water and go on when you are ready.' : 'Now, your marks and every correction.'}
      </p>
      <p id="sv" role="status">Saving…</p>
    </div>
    <button class="go" id="n1">${left.length ? `Next: ${left[0][2]}` : 'See my results'}</button
    >${left.length ? '<button id="n2" class="wide1">Stop here for now</button>' : ''}`;
  const id = state.flow.id;
  $('#n1').onclick = () => {
    if (left.length) {
      closeActivity();
      openFullPart(left[0][0]);
    } else showResults(id);
  };
  if ($('#n2')) $('#n2').onclick = () => goHome(null, '', 'full');
  await saveAndReport($('#sv'));
}

function showResults(id) {
  const parts = currentFullExam().all[id] || {};
  const { B: bands, all, four } = bandsOfFullTest(parts);
  const rev = savedReviews()[id] || {};
  openPage('Results', () => goHome(null, '', 'exam'));
  app.innerHTML = html`<div class="end">
      ${kilo(all >= 6.5 ? 'cheer' : 'happy')}
      <h2>${all ? `Around band ${all}` : 'No marks yet'}</h2>
      <p class="soft">
        ${four ? '' : 'Only with the parts that you did. '}An estimate: the audios here are shorter than the real ones.
      </p>
    </div>
    ${Object.keys(bands).length ? bandsView(bands) : ''}
    ${FULL_PARTS.filter(([part]) => parts[part])
      .map(
        ([part, , title]) =>
          html`<details>
            <summary>
              ${title}:
              ${parts[part].total ? `${parts[part].correct} of ${parts[part].total}` : `band ${parts[part].band}`}
            </summary>
            ${rev[part] ? html`<div class="sealed">${rev[part]}</div>` : '<p class="soft">The correction of this part is on the device where you did it.</p>'}
          </details>`,
      )
      .join('')} <button class="go" id="c1">Ask the coach what to do now</button
    ><button id="c2" class="wide1">Back to the exam zone</button>`;
  $('#c2').onclick = () => goHome(null, '', 'exam');
  $('#c1').onclick = () => {
    const message = `I finished a full IELTS test. My bands: ${Object.entries(bands)
      .map(([skill, band]) => `${skill} ${band}`)
      .join(', ')}. What should I do this week, and why?`;
    closeActivity();
    openCoach(message);
  };
  if (four) {
    playEffect('end');
    dropPlates();
  }
}

export function examEvents() {
  app.querySelectorAll('[data-full]').forEach((button) => (button.onclick = () => openFullPart(button.dataset.full)));
  app.querySelectorAll('[data-res]').forEach((button) => (button.onclick = () => showResults(button.dataset.res)));
  app.querySelectorAll('[data-one]').forEach(
    (button) =>
      (button.onclick = () => {
        state.flow = null;
        if (button.dataset.one === 'listening') return startActivity('hear');
        const text = nextReading({ long: true }) || pickOne(state.readings);
        text ? openReading(text) : goHome('The texts are not here yet. Try in a minute.', 'fb mid', 'exam');
      }),
  );
  if ($('#fe')) {
    $('#fe').onclick = () =>
      confirmLeaving(
        'Finish the test now?',
        'The parts that you have not done stay empty. You cannot go back to this test.',
        'Finish it',
        () => {
          const id = currentFullExam().id;
          localStore.set('full-closed', [...localStore.get('full-closed', []), id].slice(-9));
          showResults(id);
        },
      );
  }
}
