// Write a sentence of his own with a word. Gemini reads it.
import { heading, listenToBox, repeatNote, warn, whileChecking, wordToUse, writingBox } from './shared.js';
import { showResult } from '../result.js';
import { $, app } from '../../../lib/dom.js';
import { html } from '../../../lib/html.js';
import { pickOne } from '../../../lib/random.js';
import { countWords, escapeHtml, tidy } from '../../../lib/text.js';
import { judgeOwnSentence } from '../../../services/answer-judge.js';
import { state } from '../../../store/state.js';
import { showQuestion } from '../../../ui/navigation.js';

const TOPICS = [
  'something that happened to you this week',
  'your city',
  'a person in your family',
  'a problem at your university',
  'the weather in your country',
  'a film or a series',
  'your last trip',
  'food',
  'your plans for next year',
  'something that annoys you',
  'technology',
  'a sport',
  'money',
  'a friend',
  'an animal',
  'your childhood',
  'a job you would like',
  'the environment',
  'music',
  'health',
];
const BUTTONS = '<button type="button" id="skip">Skip</button><button class="go" style="margin:0">Check</button>';

/** Only the mistakes that are complete and that are really in his sentence. */
const provenErrors = (errors, sentence) =>
  (errors || [])
    .map(({ rule, kind, wrong, right }) => ({ rule: tidy(rule), kind, wrong: tidy(wrong), right: tidy(right) }))
    .filter(
      (error) =>
        error.wrong && error.right && error.rule && error.wrong !== error.right && sentence.includes(error.wrong),
    );

function skip(step) {
  if (!step.again) state.activity.total = Math.max(0, state.activity.total - 1);
  state.activity.steps.splice(state.activity.i, 1);
  showQuestion();
}

export function askOwnSentence(step) {
  step.about ??= pickOne(TOPICS);
  app.innerHTML = html`${repeatNote(step)}${heading(step, 'Write your own sentence')}${wordToUse(step)}
    <p class="soft">${escapeHtml(step.r.meaning)}</p>
    <p>Write about <b>${escapeHtml(step.about)}</b>, or anything you like. Eight words or more.</p>
    ${writingBox('Your sentence', { buttons: BUTTONS })}`;
  $('#skip').onclick = () => skip(step);

  listenToBox(async (box) => {
    const given = tidy(box.value);
    if (countWords(given) < 5) return warn(box, 'Write a complete sentence, with five words or more.');
    box.disabled = true;
    $('#bt').hidden = true;
    const checked = await whileChecking(step, 'Reading your sentence…', () => judgeOwnSentence(step.r, given));
    if (!checked) return;
    const opinion = checked.answer;
    if (!opinion) {
      box.disabled = false;
      $('#bt').hidden = false;
      return warn(box, 'Gemini did not answer. Try again, or press Skip.');
    }
    const errors = provenErrors(opinion.errors, given);
    showResult(step, !opinion.uses ? 'wrong' : errors.length ? 'unsure' : 'right', {
      given,
      whole: 1,
      own: 1,
      noAsk: 1,
      use: opinion,
      form: { text: given, errors },
    });
  });
}
