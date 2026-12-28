// Every kind of question of the exam, drawn and marked in one place.
import { answerText, optionsOf, questionGroup, rightAnswers, truthOptions } from '../core/ielts-questions.js';
import { $, app } from '../lib/dom.js';
import { html } from '../lib/html.js';
import { shuffle } from '../lib/random.js';
import { escapeHtml, tidy } from '../lib/text.js';

const QUESTION_INTROS = {
  gap: 'Write one or two words and/or a number.',
  mc: 'Choose one option.',
  tfn: '<b>True</b>: the text says it. <b>False</b>: the text says the opposite. <b>Not given</b>: the text does not say it.',
  yn: '<b>Yes</b>: the writer thinks so. <b>No</b>: the writer thinks the opposite. <b>Not given</b>: you cannot know what the writer thinks about it.',
  headings: 'Choose the best heading for each paragraph. There are more headings than paragraphs.',
  people: 'Who thinks this? You can use a name more than once.',
  map: 'Look at the map and choose the letter of each place.',
  words: 'Complete the summary with words from the box. You do not need all of them.',
};

const optionsBox = (question, text) =>
  question.t !== 'opt' || question.from === 'map'
    ? ''
    : question.from === 'words'
      ? html`<p class="bank1">
          ${optionsOf(question, text)
            .map((option) => html`<span>${escapeHtml(option.k)}</span>`)
            .join('')}
        </p>`
      : html`<ul class="bank2">
          ${optionsOf(question, text)
            .map((option) => html`<li><b>${escapeHtml(option.k)}</b> ${escapeHtml(option.t)}</li>`)
            .join('')}
        </ul>`;

export function questionsView(text) {
  const input =
    '<input type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" aria-label="Your answer">';
  const pick = (question) =>
    html`<select aria-label="Your answer">
      <option value="">Choose…</option>
      ${optionsOf(question, text)
        .map(
          (option) =>
            html`<option value="${escapeHtml(option.k)}">
              ${escapeHtml(option.t && question.from !== 'headings' ? `${option.k}. ${option.t}` : option.k)}
            </option>`,
        )
        .join('')}
    </select>`;
  const told = new Set();
  return text.q
    .map((question, i) => {
      const group = questionGroup(question);
      const first = !told.has(group);
      told.add(group);
      const radios = (options, cls) =>
        html`<p>${escapeHtml(question.s)}</p>
          <div class="${cls}">
            ${options.map((option) => html`<label><input type="radio" name="q${i}" value="${escapeHtml(option)}" /><span>${escapeHtml(option)}</span></label>`).join('')}
          </div>`;
      return html`${
          first
            ? html`<p class="soft small intro1">${QUESTION_INTROS[group]}</p>
                ${optionsBox(question, text)}`
            : ''
        }
        <fieldset class="rq" data-q="${i}">
          <legend>${i + 1}</legend>
          ${
            question.t === 'gap'
              ? html`<p class="gapq">
                  <span>${escapeHtml(question.s).replace(/\{.*?\}/, html`</span>${input}<span>`)}</span>
                </p>`
              : question.t === 'opt'
                ? question.s.includes('____')
                  ? html`<p class="gapq">
                      <span>${escapeHtml(question.s).replace('____', html`</span>${pick(question)}<span>`)}</span>
                    </p>`
                  : html`<p class="optq"><span>${escapeHtml(question.s)}</span>${pick(question)}</p>`
                : question.t === 'tfn'
                  ? radios(truthOptions(question), 'tfn')
                  : radios(shuffle([question.a, ...question.no]), 'mc')
          }
        </fieldset>`;
    })
    .join('');
}

export const readAnswer = (question, i) => {
  const field = app.querySelector(`[data-q="${i}"]`);
  return question.t === 'gap'
    ? tidy($('input', field).value)
    : question.t === 'opt'
      ? $('select', field).value
      : $(':checked', field)?.value || '';
};

/** Marks every question. "same" says if two written answers are the same. Returns how many are right, and which ones. */
export function markQuestions(text, mine, same, after = () => '') {
  return text.q.map((question, i) => {
    const field = app.querySelector(`[data-q="${i}"]`);
    const list = rightAnswers(question);
    const good = question.t === 'gap' ? list.some((answer) => same(answer, mine[i])) : mine[i] === question.a;
    field.classList.add(good ? 'ok' : 'no');
    field.querySelectorAll('input,select').forEach((input) => (input.disabled = true));
    field.insertAdjacentHTML(
      'beforeend',
      html`<div class="ans">
        <b>${good ? 'Right' : escapeHtml(answerText(question, text, list[0]))}</b>${after(question, i, good, list)}
      </div>`,
    );
    return good;
  });
}

/** A simple map, for listening and for Task 1. */
export function mapDrawing(map) {
  const text = (left, top, label, soft, big) =>
    html`<text x="${left}" y="${top}" text-anchor="middle" class="${soft ? 'sf' : big ? 'big' : ''}"
      >${escapeHtml(label)}</text
    >`;
  return html`<svg
    class="plan"
    viewBox="0 0 ${map.w} ${map.h}"
    role="img"
    aria-label="${escapeHtml(map.title || 'Map')}"
  >
    ${map.parts
      .map(
        (place) =>
          html`<rect
              x="${place.r[0]}"
              y="${place.r[1]}"
              width="${place.r[2]}"
              height="${place.r[3]}"
              rx="6"
              class="${place.soft ? 'soft1' : place.green ? 'green1' : place.blue ? 'blue1' : ''}"
            />${(place.k || place.t || '')
              .split('|')
              .map((label, i, all) =>
                label
                  ? text(
                      place.r[0] + place.r[2] / 2,
                      place.r[1] + place.r[3] / 2 + (place.k ? 6 : 4) + (i - (all.length - 1) / 2) * 12,
                      label,
                      0,
                      place.k,
                    )
                  : '',
              )
              .join('')}`,
      )
      .join('')}${(map.words || []).map(([left, top, label, soft]) => text(left, top, label, soft)).join('')}
  </svg>`;
}

/** "2 questions are empty", with a piece of advice. Nothing if he has answered them all. */
export function emptyQuestions(given, advice) {
  const empty = given.filter((answer) => !answer).length;
  return empty ? `${empty} ${empty === 1 ? 'question is' : 'questions are'} empty. ${advice}` : '';
}
