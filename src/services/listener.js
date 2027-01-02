// Writes down what he said, and nothing else. It works before the examiner, so he can see what was understood
// and repair it: an examiner that heard another word would correct a mistake that he never made.
import { askGemini } from './coach-team.js';
import { noteError } from './error-log.js';
import { LISTEN_SCHEMA } from '../core/schemas.js';
import { SAMPLE_HEARD } from '../demo/samples.js';
import { blobToBase64, lower, tidy } from '../lib/text.js';
import { state } from '../store/state.js';

const PATIENCE = 30_000;
const MOST_UNCLEAR = 6;

/** What is sent of a recording: the clean voice, or the recording as it is if it could not be prepared. */
export async function audioPart({ voice, blob }) {
  const sound = voice || blob;
  return { inlineData: { mimeType: sound.type, data: await blobToBase64(sound) } };
}

export const canListen = () => state.isDemo || !!(state.geminiKey && state.teacherRules.listen);

/** { text, unclear }: his words as he said them, and the ones that were not clear. It throws if nobody can listen. */
export async function listenTo({ ask, voice, blob }) {
  if (state.isDemo) return new Promise((resolve) => setTimeout(() => resolve({ ...SAMPLE_HEARD }), 900));
  const input = [{ text: `QUESTION: ${ask}\nHIS ANSWER:` }, await audioPart({ voice, blob })];
  const heard = await askGemini('listener', state.teacherRules.listen, input, LISTEN_SCHEMA, { ms: PATIENCE });
  const text = tidy(heard.transcript || '');
  const unclear = (heard.unclear || []).map(tidy).filter((word) => word && lower(text).includes(lower(word)));
  return { text, unclear: [...new Set(unclear)].slice(0, MOST_UNCLEAR) };
}

/** Starts to listen behind, while he goes on. When it is ready it is in question.listened. */
export function startListening(question) {
  question.listened = null;
  if (!canListen() || question.aloud) return Promise.resolve(null);
  const { blob } = question;
  question.listening = listenTo(question)
    .then((heard) => {
      if (question.blob === blob) question.listened = heard; // he did not record it again
      return question.listened;
    })
    .catch((error) => {
      noteError(error);
      return null;
    });
  return question.listening;
}
