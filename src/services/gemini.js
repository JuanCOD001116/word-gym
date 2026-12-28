// The door to Gemini: his key, his limits and what to say when it does not answer.
import * as Agent from '../agent/index.js';
import { localStore } from '../lib/local-store.js';
import { state } from '../store/state.js';

const GEMINI_API = window.WG_AI || 'https://generativelanguage.googleapis.com';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];

export const DEFAULT_LIMIT = 300;

export const dailyLimit = () =>
  localStore.get('budget', 0) || state.coachBook.config?.questions_per_day || DEFAULT_LIMIT;

export const gemini = new Agent.GeminiClient({
  key: () => state.geminiKey,
  models: MODELS,
  base: GEMINI_API,
  store: localStore,
  budget: (who) => (who ? state.coachBook.config?.team?.[who]?.per_day || Infinity : dailyLimit()),
});

export const isGeminiResting = () => gemini.allResting() || !gemini.allowed();

export const explainGeminiError = (error) =>
  error.status === 'budget'
    ? 'You reached your own limit of questions for today. You can change it in Settings.'
    : error.status === 429
      ? gemini.restUntilTomorrow()
        ? 'The free limit of Gemini for today is used up. It starts again at about 3 a.m.'
        : 'Gemini asks you to wait one minute: too many questions in a row.'
      : [400, 401, 403].includes(error.status)
        ? 'Google does not accept your key. Check it in Settings.'
        : error.status === 402
          ? 'The credit of your Google key is finished.'
          : ['slow', 500, 502, 503, 504, 404].includes(error.status)
            ? 'Gemini is very busy right now. It is not your limit.'
            : error.status === 'offline' || navigator.onLine === false
              ? 'You have no connection.'
              : 'Gemini did not answer well.';
