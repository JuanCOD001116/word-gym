// A reason on the screen: what happened, the rule, a trick for the next time and a small question to check it.
import { onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { shuffle } from '../../lib/random.js';
import { escapeHtml } from '../../lib/text.js';
import { playEffect } from '../../services/sound-effects.js';
import { icon } from '../../ui/icons.js';

const TONES = { slip: 't2', spelling: 't2', new: 't2', form: 't3', ear: 't3', reading: 't3' };

const lowerFirst = (text) => text.charAt(0).toLowerCase() + text.slice(1);
const labelled = (label, text, className = '') =>
  text ? html`<p class="${className}"><b>${label}</b> ${escapeHtml(text)}</p>` : '';

const causeView = ({ cause, label, why, rule, trick, confidence, by }) => {
  const isSure = confidence === 'high' || by === 'code';
  return html`<p class="cause ${TONES[cause] || ''}">
      ${icon('spark')}<b>${escapeHtml(isSure ? label : `Probably: ${lowerFirst(label)}`)}</b>
    </p>
    <p>${escapeHtml(why)}</p>
    ${labelled('The rule:', rule)}${labelled('Next time:', trick, 'trick')}`;
};

const checkView = ({ sentence, answer, wrong }, id) =>
  html`<div class="chk" data-chk="${escapeHtml(id)}">
    <p><b>Did you get it?</b> ${escapeHtml(sentence)}</p>
    <div class="opts1">
      ${shuffle([answer, ...wrong])
        .map((option) => html`<button type="button" data-o="${escapeHtml(option)}">${escapeHtml(option)}</button>`)
        .join('')}
    </div>
  </div>`;

export const reasonView = (reason) => causeView(reason) + (reason.check ? checkView(reason.check, reason.id) : '');

/** The small questions inside a box. They do not count: they only show if he has understood. */
export function connectChecks(box, reasons) {
  for (const area of box.querySelectorAll('[data-chk]')) {
    const { answer, because } = reasons.find((reason) => reason.id === area.dataset.chk).check;
    const buttons = [...area.querySelectorAll('button')];
    onClick(
      'button',
      ({ o: option }, button) => {
        const isRight = option === answer;
        for (const other of buttons) {
          other.disabled = true;
          other.classList.toggle('ok', other.dataset.o === answer);
        }
        if (!isRight) button.classList.add('no');
        area.insertAdjacentHTML(
          'beforeend',
          html`<p role="status"><b>${isRight ? 'You got it.' : 'Not yet.'}</b> ${escapeHtml(because)}</p>`,
        );
        playEffect(isRight ? 'right' : 'mid');
      },
      area,
    );
  }
}
