// What he reads after an answer: the headline, the reason, the sentence and the word.
import { validNatural } from '../../../core/feedback-card.js';
import { isGrammar, spokenForm } from '../../../core/word-state.js';
import { NO_IDEA } from '../questions/shared.js';
import { html } from '../../../lib/html.js';
import { pickOne } from '../../../lib/random.js';
import { escapeHtml, normalize, tidy } from '../../../lib/text.js';
import { team } from '../../../services/coach-team.js';
import { isGeminiResting } from '../../../services/gemini.js';
import { findWord } from '../../../store/answers.js';
import { dictationView } from '../../../ui/dictation-view.js';
import { hearSentence, ipaGuide, sentenceWithIpa, soundLine } from '../../../ui/pronunciation.js';
import {
  cefrBadge,
  mistakeList,
  naturalList,
  otherWays,
  usageBox,
  wordExtras,
  wordSummary,
} from '../../../ui/word-parts.js';

const sentenceBox = (sentence) => (sentence ? sentenceWithIpa(sentence) + hearSentence(sentence) : '');
const paragraph = (text) => (text ? html`<p>${escapeHtml(text)}</p>` : '');
const labelled = (label, text) => (text ? html`<p><b>${label}</b> ${escapeHtml(text)}</p>` : '');

/** The sentence of the exercise, or the example of the word. */
export const sentenceToShow = ({ step, word, details, sentence }) => (details.gap || step.ex ? sentence : word.example);

// ---------- the headline ----------

function headlineOfOtherWord({ isOtherValid, levelsUp, alt }) {
  if (isOtherValid) {
    if (levelsUp > 0) return 'Impressive.';
    return levelsUp < 0 ? 'That works. Now aim higher.' : 'That works too.';
  }
  if (alt.fits) return 'You already know that one.';
  return alt.form ? 'Right word, wrong form.' : 'Right idea, different grammar.';
}

function headline(outcome) {
  const { result, details, errors, isWaiting, alt } = outcome;
  if (isWaiting) return 'Saved for later.';
  if (details.also1) return 'Right, and it is not the answer I had.';
  if (alt) return headlineOfOtherWord(outcome);
  if (result === 'right') return pickOne(['Right.', 'Yes, exactly.', 'Good.']);
  if (details.form1) return 'Right word, wrong form.';
  if (details.score) return details.score;
  if (errors.length && !details.silent) return errors.length === 1 ? 'One mistake.' : `${errors.length} mistakes.`;
  return result === 'unsure' ? 'Right, with a hint.' : pickOne(['Not this time.', 'Not yet.']);
}

// ---------- the explanation, by kind of answer ----------

function target({ word, want }) {
  const isAnotherForm = want && normalize(want) !== normalize(word.item);
  return html`<b>${escapeHtml(want || word.item)}</b>${isAnotherForm ? ` (${escapeHtml(word.item)})` : ''}`;
}

const wordLines = (outcome) =>
  html`<p>${target(outcome)}${cefrBadge(outcome.word.cefr)}</p>
    ${soundLine(outcome.word.item, spokenForm(outcome.word))}
    <p>${escapeHtml(outcome.word.meaning)}</p>`;

const goalBox = (outcome, more) =>
  html`<div class="goal">
    <p><b>The goal:</b> ${target(outcome)}${cefrBadge(outcome.word.cefr)}</p>
    ${soundLine(outcome.word.item, spokenForm(outcome.word))}
    <p>${escapeHtml(outcome.word.meaning)}</p>
    ${more}
  </div>`;

/** "It is a valid answer, and it is more advanced than the one I wanted." */
function levelOfOtherWord({ word, alt, levelsUp }) {
  const his = cefrBadge(alt.a.cefr);
  const wanted = cefrBadge(word.cefr);
  if (levelsUp === null) return '';
  if (levelsUp > 0) return `, and it is more advanced ${his} than the one I wanted ${wanted}. Keep using it`;
  if (levelsUp < 0) return `, but it is more basic ${his}. The goal is a step up ${wanted}`;
  return `, at the same level ${his}`;
}

const RAISED = {
  new: 'I added it to your words, and it already has its first right answer.',
  up: 'It also goes up in your progress.',
};

function explainOtherWord(outcome) {
  const { alt, details, errors, raised, isOtherValid, isPractice } = outcome;
  const his = html`<b>${escapeHtml(isOtherValid && alt.good ? alt.good : alt.a.answer)}</b>`;
  if (isOtherValid) {
    return html`<p>${his} is a valid answer${levelOfOtherWord(outcome)}.</p>
      ${raised && !isPractice ? html`<p><b>${RAISED[raised]}</b></p>` : ''}${mistakeList(errors)}
      ${details.sentence ? sentenceWithIpa(details.sentence) : ''}`;
  }
  if (alt.fits) return html`<p>${his} is valid, but this time the goal is ${target(outcome)}.</p>`;
  if (alt.form) return html`<p>${his} is valid. In this sentence it has to be <b>${escapeHtml(alt.good)}</b>.</p>`;
  return html`<p>${his} has the right meaning, but it does not fit in this sentence.</p>`;
}

function otherWordView(outcome) {
  const line = sentenceBox(sentenceToShow(outcome));
  return (
    explainOtherWord(outcome) +
    goalBox(
      outcome,
      labelled('The difference:', outcome.alt.a.note) +
        (line &&
          html`<p><b>The sentence</b></p>
            ${line}`),
    )
  );
}

const waitingView = (outcome) =>
  html`<p>
      <b>${escapeHtml(outcome.given)}</b> could also be right, but I cannot check it now:
      ${isGeminiResting() ? 'the free limit of Gemini is used up' : 'Gemini did not answer'}. It does not count as right
      or wrong yet. Around 9 a.m., or with your tutor before that, it is decided, and your progress changes only then.
    </p>
    ${goalBox(outcome, sentenceBox(sentenceToShow(outcome)))}`;

function ownSentenceView({ word, result, details, given, errors }) {
  const better = tidy(details.use.better);
  return html`<p>You wrote: ${escapeHtml(given)}</p>
    ${mistakeList(errors)}${naturalList(validNatural(details.use.natural, given, errors))}
    <p>${escapeHtml(tidy(details.use.note))}</p>
    ${
      better && better !== given
        ? html`<div class="goal">
            <p><b>How a Band 8 student would say it</b></p>
            ${sentenceBox(better)}
          </div>`
        : ''
    }${result === 'right' ? '' : wordSummary(word)}`;
}

/** Each wrong option with its reason, and the one that he chose first. */
function optionsView({ step, word, result, details, given, want, sentence }) {
  const reasons = details.reasons.toSorted((a, b) => (b[0] === given) - (a[0] === given));
  return html`${step.kind === 'why' && result !== 'right' ? html`<p><b>The reason:</b> ${escapeHtml(want)}.</p>` : ''}
    ${sentenceBox(sentence) || html`<p><b>${escapeHtml(step.ex.a)}</b></p>`}
    <ul class="alts why">
      ${reasons.map(([option, reason]) => html`<li><s>${escapeHtml(option)}</s>: ${escapeHtml(reason)}.</li>`).join('')}
    </ul>
    ${wordSummary(word)}`;
}

function situationView(outcome) {
  const { word, result, given } = outcome;
  const showsChoice = result !== 'right' && given !== NO_IDEA;
  return html`${showsChoice ? html`<p>You chose: ${escapeHtml(given)}</p>` : ''}${wordLines(outcome)}
  ${usageBox(word)}${sentenceBox(word.example)}`;
}

function wholeSentenceView({ step, word, result, details, given, want, errors, isSentence, sentence }) {
  const hidesHis = result === 'right' || !given || isSentence || step.kind === 'verbs';
  return html`${hidesHis ? '' : html`<p>You wrote: ${escapeHtml(given)}</p>`}
  ${details.silent ? dictationView(given, want, errors) : mistakeList(errors)}
  ${paragraph(details.also1)}${labelled('Why not:', details.no)}
  ${sentenceBox(sentence) || sentenceWithIpa(want)}${labelled('The verbs:', details.why)}
  ${step.kind === 'order' || step.kind === 'verbs' ? wordSummary(word) : ''}`;
}

function wordView(outcome) {
  const { step, word, result, details, given, errors } = outcome;
  const line = sentenceBox(sentenceToShow(outcome));
  const isStructure = isGrammar(word) && step.ex;
  const showsTarget = result !== 'right' || details.also1;
  return html`${mistakeList(errors)}
  ${result === 'wrong' && given && !details.picked ? html`<p>You answered: ${escapeHtml(given)}</p>` : ''}
  ${
    details.also1
      ? html`${paragraph(details.also1)}
          <p>The answer I had:</p>`
      : ''
  }${labelled('Why not:', details.no)}
  ${
    isStructure
      ? (showsTarget ? html`<p>${target(outcome)}</p>` : '') + line + wordSummary(word)
      : wordLines(outcome) + usageBox(word) + line
  }${result === 'right' ? '' : wordExtras(word)}`;
}

function explanation(outcome) {
  const { step, details } = outcome;
  if (outcome.alt) return otherWordView(outcome);
  if (outcome.isWaiting) return waitingView(outcome);
  if (details.own) return ownSentenceView(outcome);
  if (details.reasons) return optionsView(outcome);
  if (step.kind === 'say') return situationView(outcome);
  if (details.whole) return wholeSentenceView(outcome);
  return wordView(outcome);
}

/** If he wrote another of his words, the difference between the two. */
function mixedUpView({ word, result, details, given, alt, isWaiting, log }) {
  const isWrongWord = result === 'wrong' && !alt && !isWaiting && given && !details.whole;
  const other = details.picked || (isWrongWord ? findWord(given) : null);
  const coachSaysIt = log?.mixed && team.ready();
  if (!other || other === word || coachSaysIt) return '';
  return html`<div class="goal">
    <p><b>Do not mix them up:</b> <b>${escapeHtml(other.item)}</b> means "${escapeHtml(other.meaning)}".</p>
  </div>`;
}

export function feedbackView(outcome) {
  const { word, result, alt } = outcome;
  return html`<b class="h">${headline(outcome)}</b>${explanation(outcome)}${mixedUpView(outcome)}
    ${otherWays(word, alt?.a.answer)}
    ${result === 'right' && !alt ? '' : ipaGuide(sentenceToShow(outcome) || word.item)}`;
}

export function feedbackColour({ result, isOtherValid, isWaiting }) {
  if (isOtherValid || result === 'right') return 'ok';
  return result === 'wrong' && !isWaiting ? 'no' : 'mid';
}
