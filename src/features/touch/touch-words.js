// A text to read: he touches one word, and the app finds the whole expression. To select several words, see pick-bar.js.
import { explainedThere } from './known-there.js';
import { describeText } from './pick-bar.js';
import { openPicked } from './picked-card.js';
import { pickTouched } from './place-in-text.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { findWord } from '../../store/answers.js';
import { openWordCard } from '../../ui/navigation.js';

const NOT_WORDS = 'button, a, input, select, textarea, label, summary';

/**
 * expressions: the ones that are already explained for this text, if there are any.
 * isExam: while it is true he can only save, and nothing says what the words mean.
 * Returns what he saves for later: [{ text, found }].
 */
export function offerWords(container, { expressions = [], isExam = () => false } = {}) {
  const saved = [];
  const onKept = (kept) => saved.push(kept);
  const open = (picked) => openPicked(picked, { expressions, isExam: isExam(), onKept });
  container.classList.add('touch');
  describeText(container, { expressions, isExam, onKept });
  container.addEventListener('click', (event) => {
    if (!getSelection().isCollapsed) return; // he is selecting
    const his = event.target.closest('[data-w0]');
    const isControl = event.target.closest(NOT_WORDS) && !his;
    const picked = isControl ? null : pickTouched(event, container);
    // a word of his can be a part of something longer. With the keyboard there is no place, only the word
    if (his && !(picked && explainedThere(picked, expressions))) openWordCard(findWord(his.dataset.w0));
    else if (picked) open(picked);
  });
  return saved;
}

/** At the end of an exam: what he saved, now with its meaning. */
export async function showSaved(box, saved) {
  if (!saved.length || !box) return;
  const row = ({ text }, found) =>
    found
      ? html`<li>
          <button type="button" class="his" data-w0="${escapeHtml(found.item)}">${escapeHtml(found.item)}</button>:
          ${escapeHtml(found.meaning)}
        </li>`
      : html`<li><b>${escapeHtml(text)}</b> <span class="soft">is on your list, to learn it later</span></li>`;
  const draw = (found) => {
    box.innerHTML = html`<h2>What you saved here</h2>
      <ul class="kept">
        ${saved.map((kept, i) => row(kept, found[i])).join('')}
      </ul>`;
  };
  draw([]);
  draw(await Promise.all(saved.map((kept) => kept.found)));
  box.onclick = ({ target }) => {
    const word = target.closest('[data-w0]');
    if (word) openWordCard(findWord(word.dataset.w0));
  };
}
