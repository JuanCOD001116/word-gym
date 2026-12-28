// Before saying that a sentence is wrong, another reader looks at it.
import { whileChecking } from '../questions/shared.js';
import { $ } from '../../../lib/dom.js';
import { judgeSentence } from '../../../services/answer-judge.js';
import { isGeminiResting } from '../../../services/gemini.js';
import { state } from '../../../store/state.js';

/**
 * A second opinion before saying that a sentence is wrong.
 * undefined: there is none. null: he left while it was thinking.
 */
export async function askSecondOpinion(step, details) {
  const canAsk = state.geminiKey && !state.isDemo && !state.activity.exam && !isGeminiResting();
  if (!canAsk || !details.hisFull) return undefined;
  if ($('#a')) {
    $('#a').disabled = true;
    $('#f .row').hidden = true;
  }
  const checked = await whileChecking(step, 'Checking if your answer is also right…', () => judgeSentence(details));
  return checked && checked.answer;
}
