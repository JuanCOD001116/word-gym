// The two ways of answering: choosing an option or writing. Each one gives draw(box, done).
// done(isRight, explanation, given): isRight is null when the answer is corrected later.
import { $, element } from '../../../lib/dom.js';
import { html } from '../../../lib/html.js';
import { escapeHtml, tidy } from '../../../lib/text.js';

export const choiceBox =
  ({ intro, options, answer, explain }) =>
  (box, done) => {
    box.innerHTML = html`${intro}
      <div class="opts">
        ${options.map((option, i) => html`<button data-n="${i + 1}">${escapeHtml(option)}</button>`).join('')}
      </div>`;
    const buttons = [...box.querySelectorAll('.opts button')];
    buttons.forEach((button, i) => {
      button.onclick = () => {
        const isRight = options[i] === answer;
        for (const other of buttons) other.disabled = true;
        buttons[options.indexOf(answer)].classList.add('ok');
        if (!isRight) button.classList.add('no');
        done(isRight, explain(isRight, options[i]), options[i]);
      };
    });
  };

const INPUT =
  '<input id="a" aria-label="Your answer" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false">';

const textarea = (rows, text) =>
  html`<textarea
    id="a"
    rows="${rows}"
    aria-label="Your answer"
    autocomplete="off"
    autocapitalize="off"
    autocorrect="off"
    spellcheck="false"
  >
${escapeHtml(text)}</textarea>`;

/** check(text) returns what done needs: [isRight, explanation]. With rows, the box is for whole sentences. */
export const writtenBox =
  ({ intro, check, rows = 0, start = '' }) =>
  (box, done) => {
    box.innerHTML = html`${intro}
      <form id="f">
        ${rows ? textarea(rows, start) : INPUT}<button class="go" style="margin-top:12px">Check</button>
      </form>`;
    const input = $('#a');
    if (matchMedia('(hover:hover)').matches) input.focus();
    $('#f').onsubmit = (event) => {
      event.preventDefault();
      const text = tidy(input.value);
      if (!text || input.disabled) return;
      input.disabled = true;
      $('#f .go').hidden = true;
      const [isRight, explanation] = check(text);
      done(isRight, explanation, text);
    };
  };

/** "Hear it" and "Slowly" over a question. It plays alone the first time. play(isSlow) makes the sound. */
export const withSound = (play, drawQuestion) => (box, done) => {
  drawQuestion(box, done);
  const buttons = element('div', {
    className: 'play',
    innerHTML: '<button type="button">Hear it</button><button type="button">Slowly</button>',
  });
  buttons.firstChild.onclick = () => play(false);
  buttons.lastChild.onclick = () => play(true);
  box.querySelector('.ask').before(buttons);
  play(false);
};

export const heWrote = (text) => html`<p>You wrote: ${escapeHtml(text)}</p>`;
export const answerLine = (text) => html`<p><b>${escapeHtml(text)}</b></p>`;
export const CORRECTED_AT_THE_END = '<p>Your correction comes at the end.</p>';
