// A real conversation: each question comes from what he has just said.
import * as Agent from '../../agent/index.js';
import { NEXT_QUESTION_SCHEMA } from '../../core/schemas.js';
import { pickOne } from '../../lib/random.js';
import { tidy } from '../../lib/text.js';
import { noteError } from '../../services/error-log.js';
import { askGemini } from '../../services/coach-team.js';
import { audioPart } from '../../services/listener.js';
import { state } from '../../store/state.js';

const TOPICS = [
  'something that you have learnt lately',
  'a decision that you are thinking about',
  'the best thing about your city, and the worst',
  'a project that you are proud of',
  'a habit that you would like to change',
  'a person that you admire',
  'what you would do with a free year',
  'something that everybody likes and you do not',
];
const DEMO_QUESTIONS = [
  'Why do you think that happens?',
  'Can you give me an example?',
  'And how did you feel about it?',
];
/** If Gemini does not answer, the conversation goes on with one of these. */
const SAFE_QUESTIONS = [
  'Why is that important to you?',
  'Can you give me an example of that?',
  'What would a friend say about it?',
];
const TURNS = 6;

async function conversationSoFar(questions) {
  const last = questions.at(-1);
  const before = questions
    .slice(0, -1)
    .map((question) => `YOU: ${question.ask}\nHE: ${question.listened?.text || question.heard || '(audio)'}`)
    .join('\n');
  const written = last.text || last.listened?.text;
  const answer = written ? JSON.stringify(written) : '(listen to the audio)';
  const text = `${before}\nYOU: ${last.ask}\nHE: ${answer}\n\nTurn ${questions.length} of ${TURNS}.`;
  return written ? [{ text }] : [{ text }, await audioPart(last)];
}

async function askNextQuestion(questions) {
  if (state.isDemo) return pickOne(DEMO_QUESTIONS);
  try {
    const reply = await askGemini(
      'coach',
      Agent.instructions(state.coachBook.text, 'talk'),
      await conversationSoFar(questions),
      NEXT_QUESTION_SCHEMA,
      { temperature: 0.7, ms: 25000 },
    );
    questions.at(-1).heard = tidy(reply.heard);
    return tidy(reply.question) || 'Tell me more about that.';
  } catch (error) {
    noteError(error);
    return SAFE_QUESTIONS[questions.length % SAFE_QUESTIONS.length];
  }
}

export const liveTalk = () => ({
  title: 'A real conversation',
  about:
    'I ask, you answer, and my next question comes from what you said. Six turns. At the end you get every correction.',
  turns: TURNS,
  questions: [{ ask: `Let's talk about ${pickOne(TOPICS)}. What comes to your mind?`, secs: 60 }],
  nextQuestion: async (questions) => ({ ask: await askNextQuestion(questions), secs: 60 }),
});
