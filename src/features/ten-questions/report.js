// The end of the ten questions: what is saved and what he reads.
import { AREAS_UI, partName, reasonText, weakestPart } from '../../core/areas.js';
import { tally } from '../../core/ielts-questions.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { attemptToSave } from '../../store/attempts.js';
import { icon } from '../../ui/icons.js';
import { kilo } from '../../ui/kilo.js';
import { celebration } from '../../ui/page.js';

const EXAM_SKILLS = { listening: 'listening', reading: 'reading', sounds: 'pronunciation' };

const isMarked = (question) => typeof question.isRight === 'boolean';
const countRight = (questions) => questions.filter((question) => question.isRight).length;
const score = (questions) => ({ right: countRight(questions), total: questions.length });

/** What he got right in each part of each skill: { reading: { gaps: [1, 2] } }. */
function measureParts(questions) {
  const skills = {};
  const add = (area, part, isRight) => tally((skills[area] ??= {}), part, isRight);
  for (const { area, tenses, lost, r: word, sub, isRight } of questions) {
    if (tenses) tenses.forEach((tense, i) => add(area, tense, !lost?.includes(i)));
    else if (!word) sub.forEach((part) => add(area, part, isRight));
  }
  return skills;
}

/** His wrong answers, so the coach can say why they happened. */
export const logsOf = (questions) => questions.map((question) => question.log).filter(Boolean);

/** corrections: the marks of what Gemini corrected, by skill. */
export function tenToSave({ questions, corrections, minutes }) {
  const marked = questions.filter(isMarked);
  const of = (area) => marked.filter((question) => question.area === area);
  const sentences = of('sentences');
  const corrected = Object.entries(corrections);
  const exam = [
    ...Object.entries(EXAM_SKILLS)
      .filter(([area]) => of(area).length)
      .map(([area, skill]) => ({ skill, ...score(of(area)) })),
    ...corrected.map(([skill, { band, next }]) => ({ skill, band, note: next })),
  ];
  const skills = measureParts(marked);
  for (const [skill, { bands, band, subs }] of corrected) {
    skills[skill] = { ...bands, ...Object.fromEntries(subs.map((part) => [part, band])) };
  }
  const written = [
    ...sentences.map((question) => question.form).filter((form) => form?.errors.length),
    ...corrected.flatMap(([, correction]) => correction.written),
  ];
  const feedback = corrected.flatMap(([, correction]) => correction.feedback);
  const logs = logsOf(questions);
  return {
    round: 'Ten questions',
    minutes,
    answers: marked
      .filter((question) => question.r)
      .map(({ r: word, isRight, mode }) => ({ item: word.item, result: isRight ? 'right' : 'wrong', mode })),
    ...(exam.length && { exam }),
    ...(sentences.length && { sentences: score(sentences) }),
    ...(Object.keys(skills).length && { skills }),
    ...(written.length && { written }),
    ...(feedback.length && { feedback }),
    ...(logs.length && { attempts: logs.map(attemptToSave) }),
  };
}

export function totalOf(questions) {
  return score(questions.filter(isMarked));
}

function areaLine(area, questions, corrections) {
  const own = questions.filter((question) => question.area === area);
  const isLate = own.some((question) => question.late);
  const result = corrections[area]
    ? `around band ${corrections[area].band}, with very little to judge`
    : isLate
      ? 'not corrected this time'
      : `${countRight(own)} of ${own.length}`;
  return html`<li><b>${AREAS_UI[area][0]}</b>: ${result}</li>`;
}

function whatIsNext(area) {
  const part = weakestPart(area);
  return html`<section class="weak1">
    ${icon('spark', 1)}
    <div>
      <b>Next, ${AREAS_UI[area.area][0].toLowerCase()}${part ? `: ${escapeHtml(partName(part))}` : ''}</b
      ><small>${reasonText(area)}</small>
    </div>
  </section>`;
}

export function reportView({ questions, corrections, weakest, levelBefore }) {
  const { right, total } = totalOf(questions);
  const areas = [...new Set(questions.map((question) => question.area))];
  return html`<div class="end">
      ${kilo(right >= total * 0.7 ? 'cheer' : 'happy')}
      <h2>${right} of ${total}</h2>
      <p id="sv" role="status">Saving to your progress…</p>
      ${celebration(levelBefore)}
    </div>
    <div id="db"></div>
    <ul class="alts">
      ${areas.map((area) => areaLine(area, questions, corrections)).join('')}
    </ul>
    ${Object.entries(corrections)
      .map(
        ([area, correction]) =>
          html`<h2>${AREAS_UI[area][0]}</h2>
            ${correction.html}`,
      )
      .join('')}
    <div id="cb"></div>
    ${whatIsNext(weakest)}
    <button class="go" id="n1">Ten more</button>
    <button id="n2" class="wide1">Ask the coach to plan my lesson</button>
    <button id="n3" class="wide1">Back to today</button>`;
}
