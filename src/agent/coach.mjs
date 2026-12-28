// The team that the screens use. Each agent has one job, its own instructions and its own limit of questions.
// The rule of the house: first the code, then a memory of what is already known, and only then a question to Gemini.
import {diagnosisRequest, readDiagnosis, MAX_ATTEMPTS} from './diagnosis.mjs';
import {GeminiError} from './gemini.mjs';
import {knownCause, worthAsking} from './known.mjs';
import {runTurn} from './loop.mjs';
import {instructions, schemaOf, student, tidy} from './prompts.mjs';
import {onlySolved, readerRequest, readText, solverInput, SOLVER_FORM, SOLVER_RULES} from './reader.mjs';
import {createTools} from './tools.mjs';

const MEMORY_OF_THE_CHAT = 14; // messages that travel with each question

/** Keeps only the mistakes that are really in his message. */
/** A comma before "because" is a question of style, but models like to correct it. */
const onlyStyle = e => /,\s*because\b/i.test(`${e.wrong} ${e.right}`) && e.wrong.replace(/\W+/g, ' ').trim() === e.right.replace(/\W+/g, ' ').trim();

export function readCorrection(o, text, kinds) {
  const whole = tidy(text), all = (o?.errors || []).map(e => ({wrong: tidy(e?.wrong), right: tidy(e?.right), rule: tidy(e?.rule).slice(0, 60), kind: kinds.includes(e?.kind) ? e.kind : 'word choice'}));
  const errors = all.filter((e, i) => e.wrong && e.right && e.rule && e.wrong !== e.right && whole.includes(e.wrong) && !onlyStyle(e) && all.findIndex(x => x.wrong === e.wrong && x.right === e.right) === i);
  const better = tidy(o?.better), same = better === whole || (!errors.length && all.some(onlyStyle));
  return {english: o?.english !== false, errors, better: same ? '' : better};
}

export class Team {
  /** @param {object} deps client, memory (a port), and book(): {text, contract, config, profile} read from the vault */
  constructor({client, memory, book, kinds}) { Object.assign(this, {client, memory, book, kinds}); }

  /** Are its instructions here? */
  ready() { const b = this.book(); return !!(b.text && b.contract?.diagnosis && b.config?.team); }
  #needBook() { if (!this.ready()) throw new GeminiError('bad', 'The instructions of the coach are not here yet'); return this.book(); }

  /** Which models an agent uses. */
  modelsOf(who) { const c = this.book().config || {}; return c.models?.[c.team?.[who]?.models] || this.client.models; }
  /** One question with a form, asked by one agent. */
  ask(who, request) { return this.client.json({models: this.modelsOf(who), ...request, who}); }

  // ---------- the detective ----------
  /** What the code knows alone, and what is left to think about. */
  look(attempts) {
    const {contract} = this.#needBook(), before = this.memory.attempts(), items = [], unknown = [];
    for (const a of attempts) { const known = knownCause(a, before, contract); if (known) items.push(known); else unknown.push(a); }
    return {items, unknown, ask: worthAsking(unknown, before)};
  }
  /** Why he failed, for up to six attempts. It always asks Gemini: call look() before. */
  async investigate(attempts) {
    const b = this.#needBook(), list = attempts.slice(0, MAX_ATTEMPTS);
    const o = await this.ask('detective', {...diagnosisRequest({coachText: b.text, contract: b.contract, profile: b.profile, attempts: list, fresh: this.memory.attempts().slice(-8)}), ms: 45_000});
    try { return readDiagnosis(o, list, b.contract); } catch { throw new GeminiError('bad', 'A diagnosis that makes no sense'); }
  }

  // ---------- the corrector of the chat ----------
  /** Every message in English is read by somebody who does nothing else, so no mistake is lost in the conversation. */
  async correct(text) {
    const b = this.#needBook(), o = await this.ask('corrector', {system: instructions(b.text, 'correct'), input: `HIS MESSAGE: ${JSON.stringify(text)}`, schema: schemaOf(b.contract, 'correction'), models: b.config.models?.medium, ms: 20_000});
    return {text: tidy(text), ...readCorrection(o, text, this.kinds)};
  }

  // ---------- the coach ----------
  /** One turn of the conversation. "history" is [{role: 'user' | 'model', text}], and its last message is his. */
  async chat(history) {
    const b = this.#needBook(), tools = createTools({memory: this.memory, contract: b.contract, skills: b.config.skills || []});
    const system = `${instructions(b.text, 'chat')}\n\nToday is ${this.memory.today()}.\nSTUDENT:\n${JSON.stringify(student(b.profile, this.memory.attempts().slice(-6)))}`;
    let recent = history.slice(-MEMORY_OF_THE_CHAT); while (recent.length > 1 && recent[0].role !== 'user') recent = recent.slice(1);
    return runTurn({client: this.client, system, history: recent, tools, maxSteps: b.config.max_steps || 5, models: this.modelsOf('coach'), who: 'coach'});
  }

  // ---------- the writer of texts ----------
  /** A reading with the words that he is studying. A second reader checks that each question has one clear answer. */
  async composeText({targets, level, topic, id}) {
    const b = this.#needBook();
    try {
      const text = readText(await this.ask('writer', {...readerRequest({coachText: b.text, contract: b.contract, targets, level, topic}), ms: 60_000}), {level, id});
      return onlySolved(text, await this.ask('reviewer', {system: SOLVER_RULES, input: solverInput(text), schema: SOLVER_FORM, ms: 30_000}));
    } catch (e) { throw e instanceof GeminiError ? e : new GeminiError('bad', e.message); }
  }
}
