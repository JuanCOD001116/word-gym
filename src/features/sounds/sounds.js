// The sounds lab: his ear first, and then his mouth.
import { LAB_QUESTIONS } from '../../core/sounds-questions.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { bareWords, escapeHtml, tidy } from '../../lib/text.js';
import { loadSounds } from '../../services/dictionary.js';
import { recordActivity, saveAndReport } from '../../services/outbox.js';
import { playEffect } from '../../services/sound-effects.js';
import { canSpeak, randomVoice, speak } from '../../services/speech.js';
import { minutesSpent } from '../../store/activity.js';
import { markSound, nextSounds } from '../../store/sounds.js';
import { state } from '../../store/state.js';
import { currentLevel } from '../../store/streak.js';
import { drawProgressDots, dropPlates, setStatus } from '../../ui/header.js';
import { lessonsList } from '../../ui/growth.js';
import { icon } from '../../ui/icons.js';
import { kilo } from '../../ui/kilo.js';
import { goHome, openSpeaking } from '../../ui/navigation.js';
import { BACK_TO_PRACTISE, celebration, openPage } from '../../ui/page.js';
import { slashedIpa } from '../../ui/pronunciation.js';
import { weakestCard } from '../../ui/weakest-card.js';

const LAB_DRILLS = [
  ['pairs', 'ear', 'Two sounds', 'Ship or sheep? 10 questions'],
  ['endings', 'sound', 'The end of the word', 'Worked, asked, months'],
  ['stress', 'weight', 'The strong syllable', 'Photograph, photography'],
  ['links', 'link', 'Words that join', 'An apple sounds like "a napple"'],
  ['aloud', 'chat', 'Read it aloud', 'Gemini listens to your sounds'],
];

export function soundsTab() {
  return html`${BACK_TO_PRACTISE}
    <h2 style="margin-top:10px">Sounds lab</h2>
    <p>
      You cannot say a sound that you do not hear. First train your ear, and then your mouth. In IELTS, pronunciation is
      a quarter of your speaking mark.
    </p>
    ${state.soundsLab.pairs.length && canSpeak ? weakestCard('sounds') : ''}
    <div class="modes">
      ${LAB_DRILLS.map(
        ([kind, picture, title, details]) =>
          html`<button
            data-lab="${kind}"
            ${!state.soundsLab[kind]?.length || (kind !== 'aloud' && !canSpeak) ? 'disabled' : ''}
          >
            ${icon(picture, 1)}<span><b>${title}</b><small>${details}</small></span>
          </button>`,
      ).join('')}
    </div>
    ${lessonsList('pairs', 'endings', 'stress', 'links', 'aloud')}
    ${state.soundsLab.pairs.length ? '' : '<p class="soft">The sounds are not here yet. Try in a minute.</p>'}`;
}

const WRITING_BOX =
  '<form id="f"><input id="a" aria-label="What you hear" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"><button class="go" style="margin-top:12px">Check</button></form>';

const optionsView = ({ opts, byPlace }) =>
  html`<div class="opts ${byPlace ? 'syl' : ''}">
    ${opts.map((option) => html`<button>${escapeHtml(option)}</button>`).join('')}
  </div>`;

const questionView = (question) =>
  html`<p class="ask">${question.ask}</p>
    ${question.quiet ? '' : '<div class="play"><button id="v">Hear it</button><button id="sl">Slowly</button></div>'}
    ${question.write ? WRITING_BOX : optionsView(question)}`;

const hearButton = (text, label) =>
  html`<button class="mini1" data-ipa data-say="${escapeHtml(text)}">${label}</button>`;

const wordLine = (word) => html`<p><b>${escapeHtml(word)}</b> ${slashedIpa(word)} ${hearButton(word, 'Hear it')}</p>`;

function answerView({ write, good, words, say, why }, isRight, given, isLast) {
  const written = html`<p><b>${escapeHtml(good)}</b></p>
    ${!isRight && given ? html`<p>You wrote: ${escapeHtml(given)}</p>` : ''}`;
  return html`<div class="fb ${isRight ? 'ok' : 'no'}">
      <b class="h">${isRight ? 'Right.' : 'Listen again.'}</b>
      ${write ? written : ''}${words.map(wordLine).join('')}
      ${words.length ? '' : html`<p>${hearButton(say, 'Hear it again')}</p>`}
      <p>${escapeHtml(why || '')}</p>
    </div>
    <div class="dock ${isRight ? 'ok' : 'no'}">
      <div>
        ${kilo(isRight ? 'cheer' : 'oops')}
        <p style="margin:0"><b>${isRight ? 'Good ear' : 'Now you know it'}</b></p>
        <button class="go next" id="next">${isLast ? 'See the result' : 'Continue'}</button>
      </div>
    </div>`;
}

const missedView = ({ words, say, why }) =>
  html`<div class="rev">
    ${(words.length ? words : [say]).map(wordLine).join('')}
    <p class="soft">${escapeHtml(why || '')}</p>
  </div>`;

const resultView = ({ right, total, missed, levelBefore }) =>
  html`<div class="end">
      ${kilo(right >= total * 0.7 ? 'cheer' : 'happy')}
      <h2>${right} of ${total}</h2>
      <p>${right === total ? 'Perfect ear.' : 'Repeat these aloud, exaggerating the difference.'}</p>
      <p id="sv" role="status">Saving to your progress…</p>
      ${celebration(levelBefore)}
    </div>
    ${missed.map(missedView).join('')}
    <button class="go" id="e1">Another round</button>
    <button id="e2" class="wide1">Back to the sounds lab</button>`;

/** The drawing of a question. onAnswer gets if it is right and, if he wrote it, his text. */
function askQuestion(question, onAnswer) {
  const { say, write, good, byPlace, opts, quiet } = question;
  app.innerHTML = questionView(question);
  if (!quiet) {
    const voice = randomVoice(`${Math.random()}`);
    $('#v').onclick = () => speak(say, 0.95, voice);
    $('#sl').onclick = () => speak(say, 0.6, voice);
    speak(say, 0.95, voice);
  }
  if (write) {
    const box = $('#a');
    if (matchMedia('(hover:hover)').matches) box.focus();
    $('#f').onsubmit = (event) => {
      event.preventDefault();
      const given = tidy(box.value);
      if (!given || box.disabled) return;
      box.disabled = true;
      $('#f .go').hidden = true;
      onAnswer(bareWords(given) === bareWords(good), given);
    };
    return;
  }
  const buttons = [...app.querySelectorAll('.opts button')];
  const isGood = (i) => (byPlace ? i === good : opts[i] === good);
  buttons.forEach((button, i) => {
    button.onclick = () => {
      buttons.forEach((other, j) => {
        other.disabled = true;
        if (isGood(j)) other.classList.add('ok');
      });
      if (!isGood(i)) button.classList.add('no');
      onAnswer(isGood(i));
    };
  });
}

async function finishDrill({ kind, only }, questions, missed) {
  const total = questions.length;
  const right = total - missed.length;
  const levelBefore = currentLevel();
  const [, , name] = LAB_DRILLS.find(([id]) => id === kind);
  recordActivity({
    round: `Sounds: ${name.toLowerCase()}`,
    minutes: minutesSpent(),
    answers: [],
    exam: { skill: 'pronunciation', right, total },
    skills: { sounds: { [kind]: [right, total] } },
  });
  drawProgressDots(total, total);
  setStatus('');
  scrollTo(0, 0);
  app.innerHTML = resultView({ right, total, missed, levelBefore });
  $('#e1').onclick = () => openSoundsRound(kind, only);
  $('#e2').onclick = () => goHome(null, '', 'sounds');
  playEffect('end');
  if (right === total) dropPlates();
  await saveAndReport($('#sv'));
}

/** only: one lesson of that kind, for example only ship and sheep. */
export async function openSoundsRound(kind, only) {
  if (kind === 'aloud') return openSpeaking('aloud');
  const sounds = nextSounds(kind, kind === 'links' ? 6 : 10, only);
  const questions = sounds.map(LAB_QUESTIONS[kind]);
  const page = openPage('Sounds lab', () => goHome(null, '', 'sounds'));
  const missed = [];
  await loadSounds(questions.flatMap((question) => question.words)).catch(() => {});

  const next = (i) => {
    if (state.activity !== page) return;
    const question = questions[i];
    if (!question) return finishDrill({ kind, only }, questions, missed);
    drawProgressDots(questions.length, i);
    setStatus(`${i + 1} of ${questions.length}`);
    scrollTo(0, 0);
    askQuestion(question, (isRight, given) => {
      if (!isRight) missed.push(question);
      markSound(kind, sounds[i], isRight);
      playEffect(isRight ? 'right' : 'wrong');
      if (question.quiet) speak(question.say, 0.9, 'ipa');
      app.insertAdjacentHTML('beforeend', answerView(question, isRight, given, !questions[i + 1]));
      $('#next').onclick = () => next(i + 1);
      $('#next').focus({ preventScroll: true });
      const { bottom } = $('.fb').getBoundingClientRect();
      if (bottom > innerHeight - 130) scrollBy({ top: bottom - innerHeight + 140 });
    });
  };
  next(0);
}
