// One word or a few words: in the gap of a sentence, from memory, or by ear.
import { GAP } from '../../../core/exercises.js';
import { formErrors, isSameWord, longForms } from '../../../core/sentence-check.js';
import { coreOf, isGrammar, spokenForm } from '../../../core/word-state.js';
import { focusBox, heading, repeatNote, whileChecking } from './shared.js';
import { showResult } from '../result.js';
import { askSecondOpinion } from '../result/second-opinion.js';
import { $, app } from '../../../lib/dom.js';
import { html } from '../../../lib/html.js';
import { countWords, escapeHtml, lower, normalize, tidy } from '../../../lib/text.js';
import { judgeAnswer } from '../../../services/answer-judge.js';
import { randomVoice, speak } from '../../../services/speech.js';
import { checkAnswer, otherAnswers } from '../../../store/answers.js';
import { state } from '../../../store/state.js';

const RANK = { right: 2, unsure: 1, wrong: 0 };

/** Everything that the question needs to be drawn and checked. */
function readQuestion(step) {
  const word = step.r;
  const isTurn = step.kind === 'turn'; // say it another way
  const match = (step.kind === 'gap' || isTurn) && step.ex ? step.ex.s.match(GAP) : null;
  const answers = match ? match[1].split('/') : [coreOf(word)];
  const gap = match && {
    before: step.ex.s.slice(0, match.index),
    after: step.ex.s.slice(match.index + match[0].length),
    answer: answers[0],
    x: step.ex,
  };
  const inExam = !!state.activity.exam;
  const level = step.l || 2;
  const isStrict = !!gap && (isGrammar(word) || isTurn); // a structure: only the right form counts
  return {
    step,
    word,
    gap,
    answers,
    isTurn,
    inExam,
    level,
    isStrict,
    isListening: step.kind === 'listen',
    clue: match?.[2] || '',
    // in the test the meaning is the question, but there is no letter
    showsMeaning: isStrict || inExam || level < 4,
  };
}

/** The sentence with something in its gap. Without a gap, the thing alone. */
function complete({ gap }, text) {
  if (!gap) return text;
  const space = /^[\w]/.test(gap.after) ? ' ' : '';
  return tidy(`${gap.before} ${text}${space}${gap.after}`).replace(/ ([.,?!;:])/g, '$1');
}

// ---------- what he sees ----------

function structureLine({ word, isStrict, isTurn, inExam, level }) {
  const grammar = isGrammar(word);
  const isShown = (isStrict && level < 4 && !inExam) || (isTurn && !grammar);
  return isShown ? html`<p class="soft">${grammar ? 'Structure' : 'Use'}: <b>${escapeHtml(word.item)}</b></p>` : '';
}

function meaningLine({ word, answers, isStrict, showsMeaning, inExam, level }) {
  if (isStrict || !showsMeaning) return '';
  const firstLetter = level <= 2 && !inExam ? html`. It starts with <b>${escapeHtml(answers[0][0])}</b>` : '';
  return html`<p class="soft">${escapeHtml(word.meaning)}${firstLetter}</p>`;
}

const clueLine = (clue) =>
  clue
    ? html`<p class="clue">
        ${clue
          .split(', ')
          .map((part) => html`<span>${escapeHtml(part)}</span>`)
          .join('')}
      </p>`
    : '';

function intro(question) {
  const { step, word, gap, answers, isTurn, isListening, clue } = question;
  if (gap) {
    return html`${heading(step, isTurn ? 'Say it another way' : 'Complete the sentence')}
      ${isTurn ? html`<p class="from">${escapeHtml(step.ex.from)}</p>` : ''}
      <p class="ask">${escapeHtml(gap.before)}<b>________</b>${escapeHtml(gap.after)}</p>
      ${structureLine(question)}${meaningLine(question)}${clueLine(clue)}`;
  }
  if (isListening) {
    return html`<div class="qtop"><p class="kind">Write what you hear</p></div>
      <div class="play"><button id="v">Hear it</button><button id="sl">Slowly</button></div>`;
  }
  return html`${heading(step, 'What do we call this?')}
    <p class="ask">${escapeHtml(word.meaning)}</p>
    <p class="soft">${escapeHtml(word.type)}, starts with <b>${escapeHtml(answers[0][0])}</b></p>`;
}

function hintText({ word, gap, answers, showsMeaning, isListening }) {
  if (isListening) return `Meaning: <b>${escapeHtml(word.meaning)}</b>`;
  const firstLetters = answers[0]
    .split(' ')
    .map((part) => part[0] + '_'.repeat(Math.max(1, part.length - 1)))
    .join(' ');
  return `Hint: ${gap && !showsMeaning ? `${escapeHtml(word.meaning)}. ` : ''}<b>${escapeHtml(firstLetters)}</b>`;
}

function answerForm(question) {
  const { gap, answers, inExam, isListening } = question;
  const hint = html`<button type="button" id="hint">${isListening ? 'Meaning' : 'Hint'}</button>`;
  return html`<form id="f">
    <label for="a">${gap && countWords(answers[0]) > 2 ? 'The missing words' : 'Your answer'}</label
    ><input id="a" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" />
    <p class="soft" id="h" hidden>${hintText(question)}</p>
    <div class="row" style="margin-top:12px">
      ${inExam ? '' : hint}<button type="submit" class="go" style="margin:0${inExam ? ';grid-column:1/-1' : ''}">
        Check
      </button>
    </div>
  </form>`;
}

function connectSound(word, box) {
  const voice = randomVoice(`${Math.random()}`);
  const text = spokenForm(word);
  $('#v').onclick = () => {
    speak(text, 0.95, voice);
    box.focus();
  };
  $('#sl').onclick = () => speak(text, 0.6, voice);
  speak(text, 0.95, voice);
}

// ---------- how it is checked ----------

/** The valid answer that is closest to his: ["right", "limited"]. "don't" and "do not" are the same. */
function closestAnswer({ answers, isStrict }, typed) {
  const checks = answers.flatMap((answer) => {
    const plain = [checkAnswer(typed, answer, isStrict), answer];
    if (!/'/.test(typed + answer)) return [plain];
    const expanded = longForms(typed).flatMap((his) =>
      longForms(answer).map((good) => [checkAnswer(his, good, true) === 'right' ? 'right' : 'wrong', answer]),
    );
    return [plain, ...expanded];
  });
  return checks.sort((a, b) => RANK[b[0]] - RANK[a[0]])[0];
}

/** Capitals, apostrophes and spelling of an answer that is right. */
function writingErrors(question, typed, good) {
  const { gap } = question;
  const startsSentence = !!gap && (!gap.before.trim() || /[.?!] $/.test(gap.before));
  const errors = formErrors(typed, good, startsSentence, !gap);
  return errors.length ? { text: complete(question, typed), errors } : null;
}

const wrongFormOf = (question, typed) => ({
  text: complete(question, typed),
  errors: [
    {
      rule: `verb or word form: ${lower(question.answers[0])}`,
      kind: 'verb form',
      wrong: typed,
      right: question.answers[0],
    },
  ],
});

const structureTask = ({ step, word, isTurn, clue }) =>
  isTurn
    ? `Say the same as: "${step.ex.from}". The structure to practise is: ${word.item}.`
    : `Complete the sentence. The structure to practise is: ${word.item}.${clue ? ` Words to use: ${clue}` : ''}`;

/** What Gemini said about another word: it can be right, right in another form, or not the same. */
function readOpinion({ word, gap }, typed, opinion) {
  const base = tidy(opinion.base) || typed;
  if (!opinion.valid || normalize(base) === normalize(word.item)) return { no: opinion.note };
  const form = tidy(opinion.form);
  const also = {
    answer: base,
    cefr: opinion.cefr,
    gap: gap?.x.own ? form : '',
    note: tidy(opinion.note),
    by: 1,
  };
  word.also = [...(word.also || []), also];
  const fits = !gap || (opinion.fits && checkAnswer(typed, opinion.form || typed) !== 'wrong');
  if (!fits) return { also, alt: { a: also, fits: false, form: !!opinion.form, good: form || base } };
  return { also, alt: { a: also, fits: true, good: gap ? form || typed : base.replace(/^(to|a|an|the) /i, '') } };
}

const canAskGemini = ({ inExam, isListening }) => !!state.geminiKey && !state.isDemo && !inExam && !isListening;

/**
 * A wrong answer gets another chance: it can be the right word in the wrong form, another valid word that the app
 * knows, or something that Gemini accepts. Returns null if he left while it was checking.
 */
async function reconsider(question, typed, box) {
  const { step, word, gap, isStrict, isListening } = question;
  if (gap && !isStrict && isSameWord(typed, question.answers[0], word)) {
    return { result: 'unsure', form: wrongFormOf(question, typed), form1: true };
  }
  if (isStrict) {
    const opinion = await askSecondOpinion(step, {
      task: structureTask(question),
      hisFull: complete(question, typed),
      wantFull: complete(question, question.answers[0]),
    });
    if (opinion === null) return null;
    if (opinion?.valid) return { result: 'right', also1: opinion.note };
    return opinion ? { no: opinion.note } : {};
  }
  const alt = isListening ? null : otherAnswers(word, typed, gap);
  if (alt || !canAskGemini(question)) return { alt };
  box.disabled = true;
  $('#f .row').hidden = true;
  const checked = await whileChecking(step, 'Checking if your answer is also right…', async () =>
    readOpinion(question, typed, await judgeAnswer(word, typed, gap)),
  );
  if (!checked) return null;
  // no quota, no connection or no clear answer: it waits, and counts for nothing until somebody decides
  return checked.error ? { wait: true } : checked.answer;
}

/** The small mistakes of an answer that is right, or that is another valid word. */
function formOf(question, typed, { result, closest, second }) {
  if (second.form) return second.form;
  const { answers, isStrict } = question;
  const isListed = answers.some((answer) => checkAnswer(typed, answer, isStrict) !== 'wrong');
  if (result !== 'wrong' && !second.also1 && isListed) return writingErrors(question, typed, closest);
  return second.alt?.fits ? writingErrors(question, typed, second.alt.good) : null;
}

/** The whole sentence, to discuss it with Gemini or with his tutor. Only for structures. */
const sentencesOf = (question, typed) =>
  question.isStrict && {
    task: structureTask(question),
    hisFull: complete(question, typed),
    wantFull: complete(question, question.answers[0]),
  };

async function check(question, box, helped) {
  const { step, gap, answers } = question;
  const typed = tidy(box.value).replace(/[.!?]$/, '');
  const [firstResult, closest] = closestAnswer(question, typed);
  const second = firstResult === 'wrong' && typed ? await reconsider(question, typed, box) : {};
  if (second === null) return;
  const { alt, also1 } = second;
  const result = second.result || firstResult;
  const form = formOf(question, typed, { result, closest, second });
  const isLess = result !== 'wrong' && (form || helped); // right, but with small mistakes or with a hint

  box.disabled = true;
  $('#f .row').hidden = true;
  $('#h').hidden = true;
  showResult(step, isLess ? 'unsure' : result, {
    given: typed,
    want: result === 'wrong' || also1 ? answers[0] : closest,
    helped,
    ...second,
    form,
    gap,
    target: gap?.answer || '',
    sentence: alt?.fits && (gap ? complete(question, alt.good) : null),
    ...sentencesOf(question, typed),
  });
}

export function askGap(step) {
  const question = readQuestion(step);
  const { isListening } = question;
  let helped = false;
  app.innerHTML = html`${repeatNote(step)}${intro(question)}${answerForm(question)}`;
  const box = focusBox();
  if (isListening) connectSound(question.word, box);
  if (!question.inExam) {
    $('#hint').onclick = () => {
      if (!isListening) helped = true;
      $('#h').hidden = false;
      box.focus();
    };
  }
  let wasEmpty = false;
  $('#f').onsubmit = (event) => {
    event.preventDefault();
    if (box.disabled) return;
    if (!box.value.trim() && !wasEmpty) {
      wasEmpty = true;
      box.placeholder = 'Write something, or press Check again';
      return;
    }
    check(question, box, helped);
  };
}
