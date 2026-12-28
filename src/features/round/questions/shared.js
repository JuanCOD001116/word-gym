// The pieces that every kind of question uses: the heading, the four options and the box to write in.
import { $, app, element, statusLine } from '../../../lib/dom.js';
import { html } from '../../../lib/html.js';
import { escapeHtml } from '../../../lib/text.js';
import { state } from '../../../store/state.js';
import { helpButton } from '../../../ui/help.js';

export const NO_IDEA = 'no idea';

/** Why this question is here again, if it is. */
export function repeatNote(step) {
  if (state.activity.exam) return '';
  if (step.goal) return '<p class="tag">Now with the word I wanted</p>';
  if (!step.again || step.practice) return '';
  const sameSentence = !step.ex || step.x === step.not;
  return html`<p class="tag">
      ${step.n > 1 ? 'One more try' : 'Second try'}${sameSentence ? '' : ', in another sentence'}
    </p>
    ${step.was && sameSentence ? html`<p class="soft small">Last time: ${escapeHtml(step.was)}</p>` : ''}`;
}

export const heading = (step, title) =>
  html`<div class="qtop">
    <p class="kind">${title}</p>
    ${helpButton(step)}
  </div>`;

export const wordToUse = (step) => html`<p class="ask">Use: <b>${escapeHtml(step.r.item)}</b></p>`;

/** Several options, only one right. In the exam the right one is not shown. */
export function askChoice({ step, intro, options, answer, onAnswer }) {
  app.innerHTML = html`${repeatNote(step)}${intro}
    <div class="opts">
      ${options.map((option, i) => html`<button data-i="${i}" data-n="${i + 1}">${escapeHtml(option)}</button>`).join('')}
    </div>
    <button id="idk" style="width:100%;text-align:center">No idea</button>`;
  const buttons = [...app.querySelectorAll('.opts button')];
  const close = () => {
    for (const button of buttons) button.disabled = true;
    $('#idk').hidden = true;
    if (!state.activity.exam) buttons[options.indexOf(answer)].classList.add('ok');
  };
  buttons.forEach((button, i) => {
    button.onclick = () => {
      close();
      const right = options[i] === answer;
      if (!right && !state.activity.exam) button.classList.add('no');
      onAnswer(right, options[i], i);
    };
  });
  $('#idk').onclick = () => {
    close();
    onAnswer(false, NO_IDEA, -1);
  };
}

export const writingBox = (label, { text = '', buttons }) =>
  html`<form id="f">
    <label for="a">${label}</label
    ><textarea id="a" rows="3" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">
${escapeHtml(text)}</textarea>
    <div class="row" id="bt">${buttons}</div>
  </form>`;

export const CHECK_ALONE = '<button class="go" style="margin:0;grid-column:1/-1">Check</button>';

/** Puts the cursor in the box, but not on a phone: there the keyboard would cover the question. */
export function focusBox() {
  const box = $('#a');
  if (matchMedia('(hover:hover)').matches) box.focus();
  return box;
}

/** The box to write a sentence in. Enter sends it, and onSend gets the tidy text only once. */
export function listenToBox(onSend) {
  const box = focusBox();
  box.onkeydown = (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    $('#f').requestSubmit();
  };
  $('#f').onsubmit = (event) => {
    event.preventDefault();
    if (!box.disabled) onSend(box);
  };
  return box;
}

export function lockBox(box) {
  box.disabled = true;
  $('#bt').hidden = true;
  $('#ch')?.remove();
}

/** Says what is missing. The next time that he presses Check, his answer goes through (see wasWarned). */
export function warn(box, message) {
  box.dataset.w = 1;
  let note = $('#ch');
  if (!note) {
    note = element('p', { id: 'ch', className: 'err' });
    $('#f').prepend(note);
  }
  note.textContent = message;
}

export const wasWarned = (box) => !!box.dataset.w;

/** Shows a line while Gemini thinks. Returns null if he left this question in the meantime. */
export async function whileChecking(step, message, ask) {
  const round = state.activity;
  const note = statusLine(message);
  app.append(note);
  let answer;
  let error;
  try {
    answer = await ask();
  } catch (reason) {
    error = reason;
  }
  note.remove();
  const stillHere = state.activity === round && round.steps[round.i] === step;
  return stillHere ? { answer, error } : null;
}
