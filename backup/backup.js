// The backup of Gemini: a Cloudflare Worker that answers the same questions with an open model, when the free limit of Gemini
// is used up or nobody answers there. It only uses the free questions of Workers AI: without more of them, it says so.
import { fromChat, toChat } from './gemini-language.js';
import { isValidPass } from './pass.js';

/** The first one is the one that the app uses. The exam can ask for the others, to compare them. */
export const MODELS = {
  backup: ['@cf/openai/gpt-oss-120b', { reasoning_effort: 'low' }],
  'backup-gemma': ['@cf/google/gemma-4-26b-a4b-it', { chat_template_kwargs: { enable_thinking: false } }],
  'backup-small': ['@cf/openai/gpt-oss-20b', { reasoning_effort: 'low' }],
};

const LONGEST_QUESTION = 200_000; // characters
const LONGEST_ANSWER = 6000; // tokens
const NO_MORE_TODAY = /4006|neurons|daily free allocation/i;

const say = (status, message) => Response.json({ error: { code: status, message } }, { status });

async function answer(request, env) {
  const name = new URL(request.url).pathname.match(/^\/v1beta\/models\/([\w-]+):generateContent$/)?.[1];
  if (request.method !== 'POST' || !Object.hasOwn(MODELS, name || '')) return say(404, 'There is nothing here.');
  const pass = request.headers.get('authorization')?.replace(/^Bearer /, '') || '';
  if (!(await isValidPass(pass, env.PUBLIC_KEY))) return say(401, 'This pass is not valid.');
  if (Number(request.headers.get('content-length') ?? Infinity) > LONGEST_QUESTION) return say(413, 'Too long.');
  const body = await request.json().catch(() => null);
  if (!body?.contents) return say(400, 'This is not a question.');
  const chat = toChat(body);
  if (!chat) return say(415, 'The backup cannot hear.');
  const [model, options] = MODELS[name];
  try {
    const result = await env.AI.run(model, { ...chat, ...options, max_tokens: LONGEST_ANSWER });
    console.log(JSON.stringify({ name, neurons: Math.round(result?.usage?.neurons || 0) }));
    return Response.json(fromChat(result, { isForm: !!body.generationConfig?.responseSchema }));
  } catch (error) {
    console.error(JSON.stringify({ name, error: String(error.message || error).slice(0, 200) }));
    if (NO_MORE_TODAY.test(error.message)) return say(429, 'The free questions per day are used up.');
    return say(503, 'The backup did not answer well.');
  }
}

/** Only the page of the app can read the answers from a browser. */
function withCors(response, request, { APP_ORIGIN }) {
  const out = new Response(response.body, response);
  if (request.headers.get('origin') === APP_ORIGIN) {
    out.headers.set('access-control-allow-origin', APP_ORIGIN);
    out.headers.set('access-control-allow-headers', 'authorization, content-type');
    out.headers.set('access-control-max-age', '86400');
  }
  out.headers.set('vary', 'origin');
  return out;
}

export default {
  async fetch(request, env) {
    const isQuestion = request.method !== 'OPTIONS';
    const response = isQuestion ? await answer(request, env) : new Response(null, { status: 204 });
    return withCors(response, request, env);
  },
};
