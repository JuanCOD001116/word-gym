// Words of any text of the app: he selects them, or presses them in a sentence with sounds, and a bar offers what they
// mean and to save them. It is connected once, to the whole page, so no screen can forget it.
import { pickWords } from '../../core/expressions.js';
import { openPicked } from './picked-card.js';
import { pickSelected } from './place-in-text.js';
import { app, element } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { escapeHtml, tidy } from '../../lib/text.js';
import { state } from '../../store/state.js';

const SHOWN = 60; // letters of the words in the bar
const texts = new Map(); // the texts that say more about themselves: { expressions, isExam, onKept }

/** Before he answers, the meaning of a word can be the answer. He can save it, and read it later. */
const isAsking = () => state.activity?.answered === false;
const ANY_TEXT = { expressions: [], isExam: isAsking, onKept() {} };

/** A text with its own list of expressions, or with its own rule about when he can look. */
export const describeText = (container, options) => texts.set(container, { ...ANY_TEXT, ...options });

function optionsOf(node) {
  for (const [container, options] of texts) {
    if (!container.isConnected) texts.delete(container);
    else if (container.contains(node)) return options;
  }
  return ANY_TEXT;
}

class PickBar {
  #bar = element('div', { className: 'pickbar', hidden: true });
  #picked = null;
  #sentence = null; // the sentence with sounds where he is pressing words
  #range = [0, 0];

  constructor() {
    document.body.append(this.#bar);
    this.#bar.onpointerdown = (event) => event.preventDefault(); // the words stay selected until the click
    this.#bar.onclick = ({ target }) => {
      const button = target.closest('button');
      if (button?.dataset.close) this.hide();
      else if (button) this.open();
    };
    document.addEventListener('selectionchange', () => this.onSelection());
    app.addEventListener('click', (event) => this.onClick(event));
    new MutationObserver(() => {
      if (this.source && !this.source.isConnected) this.hide();
    }).observe(app, { childList: true, subtree: true });
  }

  show(picked, source) {
    Object.assign(this, { source, options: optionsOf(source) });
    this.#picked = picked;
    const text = picked.text.length > SHOWN ? `${picked.text.slice(0, SHOWN)}…` : picked.text;
    this.#bar.hidden = false;
    this.#bar.innerHTML = html`<span>${escapeHtml(text)}</span
      ><button type="button" class="go">${this.options.isExam() ? 'Save it' : 'What is it?'}</button
      ><button type="button" data-close="1" aria-label="Close">×</button>`;
  }

  hide() {
    this.#picked = this.#sentence = this.source = null;
    this.#bar.hidden = true;
  }

  open() {
    const { expressions, isExam, onKept } = this.options;
    const picked = this.#picked;
    getSelection().removeAllRanges();
    this.hide();
    if (picked) openPicked(picked, { expressions, isExam: isExam(), onKept });
  }

  onSelection() {
    const picked = pickSelected(app);
    if (picked) {
      this.#sentence = null;
      this.show(picked, getSelection().getRangeAt(0).startContainer);
    } else if (!this.#sentence && !this.#bar.hidden) this.hide();
  }

  onClick({ target, clientX, clientY }) {
    const word = target.closest('.read .rw');
    if (word) return this.pressWord(word);
    const option = this.optionAt(target, clientX, clientY);
    if (option) return this.pickWhole(option);
    return undefined;
  }

  /** The first press takes one word. The next one, in the same sentence, takes everything between the two. */
  pressWord(button) {
    const sentence = button.closest('.read');
    const words = [...sentence.querySelectorAll('.rw')];
    const i = words.indexOf(button);
    const [from, to] = this.#range;
    const isNext = this.#sentence === sentence && from === to && i !== from;
    this.#range = isNext ? [Math.min(from, i), Math.max(from, i)] : [i, i];
    this.#sentence = sentence;
    const text = words.map((word) => word.firstElementChild.textContent).join(' ');
    const picked = pickWords(text, ...this.#range);
    if (picked.text) this.show(picked, sentence);
  }

  /** An option that is already answered is a button that does nothing, so the page receives the press. */
  optionAt(target, x, y) {
    if (target.closest('button')) return undefined; // this press is the answer itself
    const options = target.closest('.opts')?.querySelectorAll('button:disabled') || [];
    return [...options].find((option) => {
      const { left, right, top, bottom } = option.getBoundingClientRect();
      return x >= left && x <= right && y >= top && y <= bottom;
    });
  }

  pickWhole(option) {
    const text = tidy(option.textContent);
    if (!/\p{L}/u.test(text)) return;
    this.#sentence = option;
    this.show(pickWords(text, 0, text.split(' ').length - 1), option);
  }
}

/** main.js calls it once. */
export const connectPickBar = () => new PickBar();
