// One question of the sounds lab, about the sounds that he confuses most.
import { pickByScore } from '../../../core/areas.js';
import { LAB_QUESTIONS } from '../../../core/sounds-questions.js';
import { answerLine, choiceBox, withSound, writtenBox } from './answer-boxes.js';
import { html } from '../../../lib/html.js';
import { bareWords, escapeHtml } from '../../../lib/text.js';
import { randomVoice, speak } from '../../../services/speech.js';
import { markSound, nextSounds } from '../../../store/sounds.js';
import { state } from '../../../store/state.js';
import { areaOf } from '../../../store/weak-points.js';
import { slashedIpa } from '../../../ui/pronunciation.js';

const explanation = ({ words, why }) =>
  words.map((word) => html`<p><b>${escapeHtml(word)}</b> ${slashedIpa(word)}</p>`).join('') +
  (why ? html`<p>${escapeHtml(why)}</p>` : '');

export function makeSounds() {
  const parts = areaOf('sounds').parts.filter((part) => state.soundsLab[part.sub]?.length);
  const kind = pickByScore(parts, (part) => part.priority)?.sub;
  if (!kind) return null;
  const [sound] = nextSounds(kind, 1);
  const question = LAB_QUESTIONS[kind](sound);
  const voice = randomVoice(question.say);
  const intro = html`<p class="ask">${question.ask}</p>`;
  const explain = () => explanation(question);
  // in "the strong syllable" the options can be equal, so each one has its number
  const options = question.byPlace ? question.opts.map((option, i) => `${i + 1}. ${option}`) : question.opts;
  const draw = question.write
    ? writtenBox({
        intro,
        check: (text) => [bareWords(text) === bareWords(question.good), answerLine(question.good) + explain()],
      })
    : choiceBox({ intro, options, answer: question.byPlace ? options[question.good] : question.good, explain });
  return {
    sub: [kind],
    tag: 'Pronunciation',
    whenAnswered: (isRight) => markSound(kind, sound, isRight),
    draw: question.quiet ? draw : withSound((isSlow) => speak(question.say, isSlow ? 0.6 : 0.95, voice), draw),
  };
}
