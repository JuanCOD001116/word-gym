// Before a topic: how it works, his level, and easier or harder if he wants.
import { TOPIC_LEVELS } from '../../core/leveling.js';
import { openLesson } from './lesson.js';
import { $, onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { capitalize, escapeHtml, slug } from '../../lib/text.js';
import { bankEntry } from '../../store/bank.js';
import { topicLevel, topicSkill } from '../../store/selection.js';
import { state } from '../../store/state.js';
import { growthBox, lessonsList } from '../../ui/growth.js';
import { guideName, guideView } from '../../ui/help.js';
import { startActivity } from '../../ui/navigation.js';
import { levelBadge } from '../../ui/word-parts.js';

const MIN_ANSWERS = 6; // with less, a percentage says nothing

function resultsText(topic) {
  const { n: answers, acc: share } = topicSkill(topic);
  return answers >= MIN_ANSWERS ? ` You got ${Math.round(share * 100)}% of the last ${answers} right.` : '';
}

function sheetView(topic, words) {
  const level = topicLevel(topic);
  const guide = guideName(topic, words[0]);
  const exercises = words.reduce((sum, word) => sum + (bankEntry(word).ex || []).length, 0);
  return html`<div class="sheet">
    <h2>${escapeHtml(capitalize(topic))}</h2>
    <p>${levelBadge(level)} <b>Level ${level}: ${TOPIC_LEVELS[level - 1]}</b></p>
    <p class="soft small">
      ${words.length} ${words.length === 1 ? 'item' : 'items'}, ${exercises} exercises.${resultsText(topic)}
    </p>
    ${growthBox(`topic ${topic}`)}${lessonsList(`repair ${topic}`, `lab ${topic}`)}
    ${
      guide
        ? html`<details ${state.guides[guide].level ? 'open' : ''}>
            <summary>How it works</summary>
            ${guideView(guide).replace(/<h2>.*?<\/h2>/, '')}
          </details>`
        : ''
    }<button class="go" data-push="0" style="margin-top:14px">Start at my level</button>
    <div class="row" style="margin-top:10px">
      <button data-push="-1">Easier</button><button data-push="1">Harder</button>
    </div>
    <button id="wx" style="width:100%;text-align:center;margin-top:10px">Close</button>
  </div>`;
}

/** id: the name of the topic as it goes in a link, "phrasal-verbs". */
export async function topicSheet(id) {
  await state.bankReady;
  const words = [...state.words, ...state.waitingWords].filter((word) => slug(word.topic || 'other') === id);
  const topic = words[0]?.topic || Object.keys(state.guides).find((guide) => slug(guide) === id) || 'other';
  const dialog = $('#wd');
  dialog.innerHTML = sheetView(topic, words);
  onClick('#wx', () => dialog.close(), dialog);
  onClick('[data-lesson]', ({ lesson }) => (dialog.close(), openLesson(lesson)), dialog);
  onClick(
    '[data-push]',
    ({ push }) => {
      dialog.close();
      startActivity('topic', id, Number(push));
    },
    dialog,
  );
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
