// How it works: the use of a word and the guide of a topic.
import { isGrammar } from '../core/word-state.js';
import { $ } from '../lib/dom.js';
import { html } from '../lib/html.js';
import { escapeHtml, lower } from '../lib/text.js';
import { state } from '../store/state.js';
import { icon } from './icons.js';
import { usageBox } from './word-parts.js';

const TOPIC_GUIDES = [
  [/^i wish|preferences|condition|wish/, 'conditionals and wishes'],
  [/inversion/, 'inversion'],
  [/emphasis/, 'emphasis'],
  [/tenses/, 'tenses'],
  [/sentence building|relative/, 'sentence building'],
  [/modals/, 'modals'],
  [/passive/, 'passive and causative'],
  [/comparison/, 'comparison'],
  [/nouns and articles/, 'nouns and articles'],
  [/reported/, 'reported speech'],
  [/questions/, 'questions'],
  [/gerund/, 'gerund and infinitive'],
  [/preposition/, 'prepositions'],
  [/word formation/, 'word formation'],
  [/confusing|false friends/, 'confusing words'],
  [/adverb|degree/, 'adverbs and degree'],
  [/describing graphs/, 'describing graphs'],
  [/connector/, 'connectors'],
];

export const guideName = (topic, word) => {
  const guideFor = (text) => TOPIC_GUIDES.find(([pattern]) => pattern.test(lower(text || '')))?.[1];
  const name =
    word && /^i wish/i.test(word.item)
      ? guideFor(word.item)
      : guideFor(topic) ||
        (word?.type === 'connector'
          ? 'connectors'
          : word?.type === 'phrasal' || /^(in)?separable$/.test(topic || '')
            ? 'phrasal verbs'
            : '');
  return state.guides[lower(topic || '')] ? lower(topic) : state.guides[name] ? name : '';
};

export const guideView = (name) => {
  const guide = state.guides[name];
  return guide
    ? html`<h2>${escapeHtml(name[0].toUpperCase() + name.slice(1))}</h2>
        <p>${escapeHtml(guide.intro)}</p>
        <dl class="guide">
          ${guide.rows
            .map(
              ([example, note]) =>
                html`<dt>${escapeHtml(example)}</dt>
                  <dd>${escapeHtml(note)}</dd>`,
            )
            .join('')}
        </dl>
        <p class="trap"><b>Careful:</b> ${escapeHtml(guide.trap)}</p>`
    : '';
};

const helpContent = (step) => {
  const word = step.r;
  const own = !['gap', 'pick', 'recall', 'say', 'choose'].includes(step.kind) || isGrammar(word);
  const name = guideName(word.topic, word);
  return { n: name, own: own && usageBox(word) };
};

export const helpButton = (step) => {
  if (state.activity.exam) return '';
  const help = helpContent(step);
  return help.n || help.own
    ? html`<button type="button" class="help" id="how">${icon('book')}How it works</button>`
    : '';
};

export function openHelp(step) {
  const help = helpContent(step);
  const dialog = $('#wd');
  dialog.innerHTML = html`${
      help.own
        ? html`<h2>${escapeHtml(step.r.item)}</h2>
            ${help.own}`
        : ''
    }${guideView(help.n)}<button class="go" id="wx" style="margin-top:16px">Back to the exercise</button>`;
  $('#wx').onclick = () => dialog.close();
  dialog.showModal();
  dialog.scrollTop = 0;
}
