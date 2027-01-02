// The correction of a sentence that he heard. With few mistakes, a list. With many, a list of pairs says nothing:
// then he sees the real sentence, with the words that did not reach him.
import { heardWords } from '../core/heard-words.js';
import { html } from '../lib/html.js';
import { countWords, escapeHtml } from '../lib/text.js';
import { mistakeList } from './word-parts.js';

const MOST_IN_A_LIST = 0.3; // mistakes for each word of the sentence

export function dictationView(given, want, errors) {
  if (!errors.length || errors.length <= countWords(want) * MOST_IN_A_LIST) return mistakeList(errors);
  const words = heardWords(given, want);
  const caught = words.filter((word) => word.isHeard).length;
  const real = words
    .map(({ word, isHeard }) => (isHeard ? escapeHtml(word) : html`<mark>${escapeHtml(word)}</mark>`))
    .join(' ');
  return html`<p><b>You caught ${caught} of ${words.length} words.</b></p>
    <p class="heard"><small>You wrote</small>${escapeHtml(given || 'nothing')}</p>
    <p class="heard"><small>It was</small>${real}</p>
    <p class="soft small">Play it again and follow the marked words: they are the ones that your ear lost.</p>`;
}
