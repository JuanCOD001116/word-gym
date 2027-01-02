// One question for his ear: a number, a sentence to write or a piece of a listening of the exam.
import { LISTENING_PARTS, pickByScore } from '../../../core/areas.js';
import { fullSentence } from '../../../core/exercises.js';
import { QUESTION_NAMES, rightAnswers } from '../../../core/ielts-questions.js';
import { normalizeHeard } from '../../../core/listening-answers.js';
import { NUMBER_NAMES } from '../../../core/number-drills.js';
import { closestVersion } from '../../../core/sentence-check.js';
import { answerLine, choiceBox, heWrote, withSound, writtenBox } from './answer-boxes.js';
import { html } from '../../../lib/html.js';
import { shuffle } from '../../../lib/random.js';
import { countWords, escapeHtml } from '../../../lib/text.js';
import { loadAudio } from '../../../services/listening-audio.js';
import { canSpeak, randomVoice, speak } from '../../../services/speech.js';
import { exercisesOf } from '../../../store/bank.js';
import { isListeningDone } from '../../../store/exam-progress.js';
import { nextNumber } from '../../../store/number-level.js';
import { sentenceTasks } from '../../../store/selection.js';
import { state } from '../../../store/state.js';
import { areaOf, needOf } from '../../../store/weak-points.js';
import { sentenceWithIpa } from '../../../ui/pronunciation.js';
import { dictationView } from '../../../ui/dictation-view.js';

const NO_AUDIO = 'no audio'; // in "used": the audios do not load, so no more questions need them
const MAX_DICTATION = 12;
const isExamPart = (part) => part.startsWith('part');
const isSameAnswer = (one, other) => normalizeHeard(one) === normalizeHeard(other);

function choosePart(used) {
  const isPossible = ({ sub }) => {
    if (!isExamPart(sub)) return canSpeak && ['numbers', 'dictation'].includes(sub);
    return !used.has(NO_AUDIO) && state.listenings.some((listening) => `part ${listening.part}` === sub);
  };
  const parts = areaOf('listening').parts.filter(isPossible);
  return pickByScore(parts, (part) => part.priority - (used.has(part.sub) ? 0.35 : 0))?.sub;
}

function numberQuestion() {
  const level = Math.round(state.numbersLevel);
  const question = nextNumber({ level });
  const voice = randomVoice(question.say);
  const check = (text) => {
    const isRight = question.a.some((answer) => isSameAnswer(answer, text));
    return [
      isRight,
      html`${answerLine(question.show || question.a[0])}${isRight ? '' : heWrote(text)}
        <p>“${escapeHtml(question.say)}”</p>
        ${question.note && !isRight ? html`<p>${escapeHtml(question.note)}</p>` : ''}`,
    ];
  };
  return {
    about: {
      item: NUMBER_NAMES[question.kind],
      kind: 'listening',
      ask: question.q,
      want: question.a[0],
      full: question.say,
    },
    sub: ['numbers', NUMBER_NAMES[question.kind]],
    tag: 'Numbers and names',
    whenAnswered: question.mark,
    draw: withSound(
      (isSlow) => speak(question.say, isSlow ? 0.7 : 0.98, voice),
      writtenBox({ intro: html`<p class="ask">${escapeHtml(question.q)}</p>`, check }),
    ),
  };
}

function dictationQuestion() {
  const task = sentenceTasks(1, 'dictate')[0];
  const exercise =
    task && exercisesOf(task.r).find((one) => one.k === 's' && countWords(fullSentence(one)) <= MAX_DICTATION);
  if (!exercise) return null;
  const sentence = fullSentence(exercise);
  const voice = randomVoice(sentence);
  const check = (text) => {
    const errors = closestVersion(text, [sentence], '', true).er.filter((error) => error.wrong !== error.right);
    return [errors.length < 2, dictationView(text, sentence, errors) + sentenceWithIpa(sentence)];
  };
  return {
    sub: ['dictation'],
    tag: 'Dictation',
    draw: withSound(
      (isSlow) => speak(sentence, isSlow ? 0.6 : 0.95, voice),
      writtenBox({ intro: '<p class="ask">Write the sentence that you hear</p>', check, rows: 2 }),
    ),
  };
}

/** A few seconds of a real listening, with one of its questions. part is null when any part is good. */
async function examQuestion(part, used) {
  const isPossible = (listening) => (!part || `part ${listening.part}` === part) && !used.has(listening.id);
  // the ones that he has already done go first, so the new ones stay whole for a day with more time
  const [listening] = shuffle(state.listenings.filter(isPossible)).sort(
    (a, b) => isListeningDone(b) - isListeningDone(a),
  );
  const audio = listening && (await loadAudio(listening));
  if (!audio) {
    used.add(NO_AUDIO);
    return null;
  }
  used.add(listening.id);
  const question = pickByScore(
    listening.q.filter(({ t: type }) => type === 'gap' || type === 'mc'),
    ({ t: type }) => needOf('listening', QUESTION_NAMES[type]),
  );
  if (!question) {
    audio.stop();
    return null;
  }
  const line = html`<p class="hl">“${escapeHtml(listening.lines[question.line][1])}”</p>`;
  const intro = html`<p class="soft">
      ${escapeHtml(listening.title)}. A piece of ${LISTENING_PARTS[listening.part].split(': ')[1]}.
    </p>
    <p class="ask">${escapeHtml(question.s).replace(/\{.*?\}/, '________')}</p>`;
  const check = (text) => {
    const answers = rightAnswers(question);
    const isRight = answers.some((answer) => isSameAnswer(answer, text));
    return [isRight, answerLine(answers[0]) + (isRight ? '' : heWrote(text)) + line];
  };
  return {
    about: {
      item: listening.title,
      kind: 'listening',
      ask: question.s.replace(/\{.*?\}/, '____'),
      want: rightAnswers(question)[0],
      full: listening.lines[question.line][1],
    },
    sub: [`part ${listening.part}`, QUESTION_NAMES[question.t]],
    tag: `Listening, part ${listening.part}`,
    off: () => audio.stop(),
    draw: withSound(
      () => audio.clip(Math.max(0, question.line - 1), question.line),
      question.t === 'mc'
        ? choiceBox({ intro, options: shuffle([question.a, ...question.no]), answer: question.a, explain: () => line })
        : writtenBox({ intro, check }),
    ),
  };
}

export async function makeListening(used) {
  const part = choosePart(used);
  if (!part) return null;
  used.add(part);
  if (part === 'numbers') return numberQuestion();
  const dictation = part === 'dictation' ? dictationQuestion() : null;
  return dictation || examQuestion(isExamPart(part) ? part : null, used);
}
