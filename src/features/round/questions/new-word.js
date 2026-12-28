// The first meeting with a word: its sound, meaning and use. There is nothing to answer.
import { spokenForm } from '../../../core/word-state.js';
import { $, app } from '../../../lib/dom.js';
import { html } from '../../../lib/html.js';
import { escapeHtml } from '../../../lib/text.js';
import { autosave } from '../../../services/outbox.js';
import { state } from '../../../store/state.js';
import { guideName, helpButton } from '../../../ui/help.js';
import { topicIcon } from '../../../ui/icons.js';
import { showQuestion } from '../../../ui/navigation.js';
import { hearSentence, ipaGuide, sentenceWithIpa, soundLine } from '../../../ui/pronunciation.js';
import { cefrBadge, otherWays, usageBox, wordExtras } from '../../../ui/word-parts.js';

const exampleBox = (sentence) =>
  html`<div class="fb"><b>Example</b>${sentenceWithIpa(sentence)}${hearSentence(sentence)}</div>`;

export function showNewWord({ r: word }) {
  app.innerHTML = html`<p class="kind new1">
      ${topicIcon(word.topic || '')}<span
        >New ${escapeHtml(word.type)}${cefrBadge(word.cefr)}<br /><small>${escapeHtml(word.topic || '')}</small></span
      >
    </p>
    <p class="word">${escapeHtml(word.item)}</p>
    ${soundLine(word.item, spokenForm(word))}
    <p class="ask">${escapeHtml(word.meaning)}</p>
    ${usageBox(word)}${word.example ? exampleBox(word.example) : ''}${wordExtras(word)}${otherWays(word)}
    ${guideName(word.topic, word) ? helpButton({ r: word, kind: 'order' }) : ''}${ipaGuide(word.item, word.example)}
    <div class="dock solo">
      <div><button class="go next" id="next" style="margin:0">Got it</button></div>
    </div>`;
  $('#next').onclick = () => {
    state.activity.i++;
    autosave(0);
    showQuestion();
  };
}
