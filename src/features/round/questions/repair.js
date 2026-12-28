// Repair a sentence: spelling, verbs, capitals and punctuation at the same time.
import { fullSentence, VERB } from '../../../core/exercises.js';
import { closestVersion, rightVersions, tokenize } from '../../../core/sentence-check.js';
import { heading, listenToBox, lockBox, repeatNote, warn, wasWarned, writingBox } from './shared.js';
import { showResult } from '../result.js';
import { $, app } from '../../../lib/dom.js';
import { html } from '../../../lib/html.js';
import { bareText, escapeHtml, lower, tidy } from '../../../lib/text.js';
import { makeTypo } from '../../../store/selection.js';
import { state } from '../../../store/state.js';

// Two characters that no sentence has: they mark where a verb starts and ends while the text is prepared.
const VERB_START = '\u0003';
const VERB_END = '\u0004';
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Puts the spelling mistake in a sentence with verbs. If its word is one of the verbs, there is no mistake. */
function misspell(step, text) {
  const target = tokenize(rightVersions(step.ex)[0])[step.typo[0]];
  if (!target || target.v >= 0) {
    step.typo = null;
    return text;
  }
  return text.replace(new RegExp(`(^| )${escapeRegExp(target.w)}(?= |$)`), (_, space) => space + step.typo[1]);
}

/** His starting text: no capitals, no punctuation, one spelling mistake and the verbs without conjugating. */
function brokenText(step, sentence) {
  const hasVerbs = step.kind === 'verbs';
  if (step.typo === undefined) {
    const wantsTypo = hasVerbs ? step.l >= 4 : step.l > 1 || step.again;
    step.typo = wantsTypo ? makeTypo(sentence) : null;
  }
  if (hasVerbs) {
    const text = step.ex.s.replace(VERB, (_, verb) => VERB_START + verb + VERB_END);
    return bareText(step.typo ? misspell(step, text) : text);
  }
  if (!step.typo) return bareText(sentence);
  const [place, mistake] = step.typo;
  const words = sentence.split(' ');
  words[place] = mistake;
  return bareText(words.join(' '));
}

function thingsToRepair(step, sentence) {
  const verbs = step.kind === 'verbs' ? [...step.ex.s.matchAll(VERB)].length : 0;
  const commas = (sentence.match(/,/g) || []).length;
  return [
    verbs && `${count(verbs, 'verb', 'verbs')} to put in the right form`,
    step.typo && '1 spelling mistake',
    'capitals',
    commas && count(commas, 'comma', 'commas'),
    'final punctuation',
  ].filter(Boolean);
}

function markMistakes(step, text) {
  const mistake = step.typo && escapeHtml(lower(step.typo[1]).replace(/[.,?!']/g, ''));
  $('#src').innerHTML = escapeHtml(text)
    .replaceAll(VERB_START, '<mark>')
    .replaceAll(VERB_END, '</mark>')
    .split(' ')
    .map((word) => (mistake && word === mistake ? html`<mark>${word}</mark>` : word))
    .join(' ');
}

const repairButtons = (canHint) =>
  html`${canHint ? '<button type="button" id="hint">Show me where</button>' : ''}<button
      class="go"
      style="margin:0${canHint ? '' : ';grid-column:1/-1'}"
    >
      Check
    </button>`;

function repairResult({ given, version, todo, helped, why }) {
  const errors = version.er.filter((error) => error.wrong !== error.right);
  // each verb counts once, whatever is wrong in it
  const different = new Set(
    errors.map((error) => (error.kind === 'verb tense' ? `v${error.v}` : error.kind + error.rule)),
  );
  return {
    given,
    want: version.want,
    whole: 1,
    helped,
    why,
    task: 'Write the sentence with the right verbs, spelling, capitals and punctuation.',
    hisFull: given,
    wantFull: version.want,
    score: errors.length ? `${Math.max(0, todo.length - different.size)} of ${todo.length} repaired` : '',
    form: { text: given, errors: errors.map(({ v: _verb, ...error }) => error) },
    lost: errors.filter((error) => error.kind === 'verb tense').map((error) => error.v),
  };
}

export function askRepair(step) {
  const sentence = fullSentence(step.ex);
  const broken = brokenText(step, sentence);
  const start = broken.replaceAll(VERB_START, '').replaceAll(VERB_END, '');
  const todo = thingsToRepair(step, sentence);
  const canHint = !state.activity.exam && !state.activity.locks && (step.kind === 'verbs' || !!step.typo);
  let helped = false;

  app.innerHTML = html`${repeatNote(step)}${heading(step, 'Repair the sentence')}
    <p class="ask" id="src">${escapeHtml(start)}</p>
    <ul class="todo">
      ${todo.map((thing) => html`<li>${thing}</li>`).join('')}
    </ul>
    ${writingBox('Your sentence', { text: start, buttons: repairButtons(canHint) })}`;

  if (canHint) {
    $('#hint').onclick = () => {
      helped = true;
      $('#hint').disabled = true;
      markMistakes(step, broken);
    };
  }
  listenToBox((box) => {
    const given = tidy(box.value);
    if (!given) return warn(box, 'Write the whole sentence.');
    const versions = step.kind === 'verbs' ? rightVersions(step.ex) : [sentence];
    const version = closestVersion(given, versions, step.r.item.slice(0, 60), false);
    if (version.odd.length && !wasWarned(box)) {
      return warn(
        box,
        'Some words are missing or different. Keep the same words, and change only the form of the verbs, the spelling, the capitals and the punctuation. Then check again.',
      );
    }
    lockBox(box);
    const details = repairResult({ given, version, todo, helped, why: step.ex.why });
    showResult(step, details.form.errors.length ? 'wrong' : helped ? 'unsure' : 'right', details);
  });
}
