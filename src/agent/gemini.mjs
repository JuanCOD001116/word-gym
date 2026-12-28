// The only place that talks to Gemini.
// It tries each model once, lets the tired ones rest, and never asks in a loop.

const MINUTE = 60_000;
const BUSY = [404, 500, 502, 503, 504];

export class GeminiError extends Error {
  /** @param {number|string} status an HTTP code, or 'slow', 'budget', 'bad', 'offline' */
  constructor(status, message = 'Gemini did not answer well') { super(message); this.name = 'GeminiError'; this.status = status; }
}

/** The free day of Gemini ends at midnight in California. */
export const dayInCalifornia = ms => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles'}).format(ms);

export function nextFreeDay(now) {
  const today = dayInCalifornia(now); let t = Math.ceil(now / (15 * MINUTE)) * 15 * MINUTE;
  while (dayInCalifornia(t) === today) t += 15 * MINUTE;
  return t;
}

export class GeminiClient {
  /**
   * @param {object} deps everything from outside comes in here, so the tests can replace it
   * @param {() => string} deps.key  @param {string[]} deps.models  @param {string} deps.base
   * @param {{get: Function, set: Function}} deps.store  where it remembers which models rest, and how many questions it asked
   * @param {(who?: string) => number} [deps.budget]  questions allowed in one day: for one agent, or for all of them
   */
  constructor({key, models, base, store, fetch = (...a) => globalThis.fetch(...a), now = () => Date.now(), budget = () => Infinity}) {
    Object.assign(this, {key, models, base, store, fetch, now, budget});
  }

  // ---------- who can answer now ----------
  resting(model) { return (this.store.get('rest', {})[model] || 0) > this.now(); }
  allResting() { return this.models.every(m => this.resting(m)); }
  restUntilTomorrow() { return this.models.every(m => (this.store.get('rest', {})[m] || 0) > this.now() + 2 * MINUTE); }
  #rest(model, until) { this.store.set('rest', {...this.store.get('rest', {}), [model]: until}); }

  // ---------- how much he uses it ----------
  usage() {
    const day = dayInCalifornia(this.now()), u = this.store.get('used', {});
    return u.day === day ? u : {day, m: {}, stops: (u.stops || []).slice(-14)};
  }
  asked(who) { const u = this.usage(); return who ? u.who?.[who] || 0 : Object.values(u.m).reduce((n, x) => n + x.ok, 0); }
  /** Can this agent still ask today? */
  allowed(who) { return this.asked() < this.budget() && (!who || this.asked(who) < this.budget(who)); }
  #count(model, what, {max = 0, who} = {}) {
    const u = this.usage(), x = u.m[model] ??= {ok: 0, busy: 0};
    if (what === 'ok' && who) (u.who ??= {})[who] = (u.who[who] || 0) + 1;
    if (what === 'ok' || what === 'busy') x[what]++; else u.stops = [...(u.stops || []), [u.day, model, what, max]].slice(-15);
    this.store.set('used', u);
  }

  // ---------- one question ----------
  /** Sends one body to one model. Returns the content of the answer, or throws a GeminiError. */
  async ask(model, body, {ms, key = this.key(), who} = {}) {
    if (!this.allowed(who)) throw new GeminiError('budget', 'His own limit of questions for today');
    if (this.resting(model)) throw new GeminiError(429, `${model} is resting`);
    let res;
    try {
      res = await this.fetch(`${this.base}/v1beta/models/${model}:generateContent`, {method: 'POST', headers: {'Content-Type': 'application/json', 'x-goog-api-key': key}, body: JSON.stringify(body), signal: AbortSignal.timeout(Math.max(1, Math.round(ms)))});
    } catch (e) {
      if (!/Timeout|Abort/.test(e.name)) throw new GeminiError('offline', e.message);
      this.#count(model, 'busy'); throw new GeminiError('slow', `${model} is slow`);
    }
    if (res.status === 429) { await this.#tired(model, res); throw new GeminiError(429); }
    if (BUSY.includes(res.status)) { this.#count(model, 'busy'); throw new GeminiError(res.status); }
    if (!res.ok) throw new GeminiError(res.status);
    const content = (await res.json()).candidates?.[0]?.content;
    this.#count(model, 'ok', {who});
    if (!content?.parts?.length) throw new GeminiError('bad', 'An empty answer');
    return content;
  }

  async #tired(model, res) {
    let text = ''; try { text = await res.text(); } catch { /* the status is enough */ }
    const wholeDay = /PerDay|per day/i.test(text), max = +(text.match(/quotaValue"\s*:\s*"(\d+)"/) || text.match(/limit: (\d+)/) || [])[1] || 0;
    this.#rest(model, wholeDay ? nextFreeDay(this.now()) : this.now() + MINUTE + 5000);
    this.#count(model, wholeDay ? 'day' : 'minute', {max});
  }

  /** Runs a task with the first model that can finish it. A key that Google refuses stops everything. */
  async withFallback(task, {models = this.models, ms = 20_000} = {}) {
    const stop = this.now() + ms; let last = new GeminiError(429);
    for (const [i, model] of models.entries()) {
      const left = stop - this.now(), lastOne = i === models.length - 1; if (left < 1000) break;
      try { return await task(model, lastOne ? left : left * .55); }
      catch (e) {
        if (!(e instanceof GeminiError)) throw e;
        if ([400, 401, 402, 403, 'budget', 'offline'].includes(e.status)) throw e;
        if (e.status === 'slow' && !lastOne) this.#rest(model, this.now() + 10 * MINUTE);
        last = e;
      }
    }
    throw last;
  }

  /** One question with a fixed form of answer. "input" is a text or a list of parts (a text, a voice...). */
  json({system, input, schema, temperature = 0, ms, models, key, who}) {
    const body = {systemInstruction: {parts: [{text: system}]}, contents: [{role: 'user', parts: Array.isArray(input) ? input : [{text: input}]}], generationConfig: {temperature, responseMimeType: 'application/json', responseSchema: schema}};
    return this.withFallback(async (model, left) => {
      const text = textOf(await this.ask(model, body, {ms: left, key, who}));
      try { return JSON.parse(text); } catch { throw new GeminiError('bad', 'The answer is not JSON'); }
    }, {models, ms});
  }
}

export const textOf = content => content.parts.filter(p => !p.thought).map(p => p.text || '').join('');
