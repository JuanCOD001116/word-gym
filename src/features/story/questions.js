// Two questions about the chapter, and one about what comes next: the answer is in the next chapter.
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { shuffle } from '../../lib/random.js';
import { escapeHtml } from '../../lib/text.js';
import { playEffect } from '../../services/sound-effects.js';

const optionsView = (options) =>
  html`<div class="opts">
    ${options.map((option) => html`<button data-o="${escapeHtml(option)}">${escapeHtml(option)}</button>`).join('')}
  </div>`;

/** Waits for his answer to a question that is already on the screen. */
const pressedIn = (box) =>
  new Promise((resolve) => {
    box.querySelectorAll('[data-o]').forEach((button) => {
      button.onclick = () => {
        box.querySelectorAll('[data-o]').forEach((other) => (other.disabled = true));
        resolve(button);
      };
    });
  });

function addBox(content) {
  app.insertAdjacentHTML('beforeend', html`<section class="sq">${content}</section>`);
  const box = app.lastElementChild;
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return box;
}

async function ask({ s: question, a: answer, no, why }) {
  const box = addBox(
    html`<h2>${escapeHtml(question)}</h2>
      ${optionsView(shuffle([answer, ...no]))}`,
  );
  const pressed = await pressedIn(box);
  const isRight = pressed.dataset.o === answer;
  pressed.classList.add(isRight ? 'ok' : 'no');
  if (!isRight) [...box.querySelectorAll('[data-o]')].find((one) => one.dataset.o === answer).classList.add('ok');
  playEffect(isRight ? 'right' : 'wrong');
  box.insertAdjacentHTML(
    'beforeend',
    html`<div class="fb ${isRight ? 'ok' : 'no'}" role="status">
      <p><b>${isRight ? 'Yes.' : 'No.'}</b> ${escapeHtml(why)}</p>
    </div>`,
  );
  return isRight;
}

/** Returns what he thinks: the number of the option. */
async function askGuess({ s: question, o: options }) {
  const box = addBox(
    html`<p class="kind">What do you think?</p>
      <h2>${escapeHtml(question)}</h2>
      ${optionsView(options)}`,
  );
  const pressed = await pressedIn(box);
  pressed.classList.add('go');
  playEffect('mid');
  return options.indexOf(pressed.dataset.o);
}

/** isOpen: false if he has left the chapter. Returns { right, total, guess } or null. */
export async function askAbout(chapter, isOpen) {
  let right = 0;
  for (const question of chapter.q) {
    if (await ask(question)) right++;
    if (!isOpen()) return null;
  }
  const guess = await askGuess(chapter.guess);
  if (!isOpen()) return null;
  $('#q0')?.remove();
  return { right, total: chapter.q.length, guess };
}
