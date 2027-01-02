// The team that the screens use. Each agent has one job, its own instructions and its own limit of questions.
// The rule of the house: first the code, then a memory of what is already known, and only then a question to Gemini.
import { debriefRequest, readDebrief } from './debrief.js';
import { diagnosisRequest, readDiagnosis, MAX_ATTEMPTS } from './diagnosis.js';
import { finderRequest, readFound } from './finder.js';
import { GeminiError } from './gemini.js';
import { knownCause, worthAsking } from './known.js';
import { runTurn } from './loop.js';
import { instructions, schemaOf, student, tidy } from './prompts.js';
import { onlySolved, readerRequest, readText, solverInput, SOLVER_FORM, SOLVER_RULES } from './reader.js';
import { createTools } from './tools.js';

const MEMORY_OF_THE_CHAT = 14; // messages that travel with each question

/** Keeps only the mistakes that are really in his message. */
/** A comma before "because" is a question of style, but models like to correct it. */
const onlyStyle = (error) =>
  /,\s*because\b/i.test(`${error.wrong} ${error.right}`) &&
  error.wrong.replace(/\W+/g, ' ').trim() === error.right.replace(/\W+/g, ' ').trim();

export function readCorrection(data, text, kinds) {
  const whole = tidy(text);
  const all = (data?.errors || []).map((error) => ({
    wrong: tidy(error?.wrong),
    right: tidy(error?.right),
    rule: tidy(error?.rule).slice(0, 60),
    kind: kinds.includes(error?.kind) ? error.kind : 'word choice',
  }));
  const errors = all.filter(
    (error, i) =>
      error.wrong &&
      error.right &&
      error.rule &&
      error.wrong !== error.right &&
      whole.includes(error.wrong) &&
      !onlyStyle(error) &&
      all.findIndex((other) => other.wrong === error.wrong && other.right === error.right) === i,
  );
  const better = tidy(data?.better);
  const same = better === whole || (!errors.length && all.some(onlyStyle));
  return { english: data?.english !== false, errors, natural: data?.natural || [], better: same ? '' : better };
}

export class Team {
  /** @param {object} deps client, memory (a port), and book(): {text, contract, config, profile} read from the vault */
  constructor({ client, memory, book, kinds }) {
    Object.assign(this, { client, memory, book, kinds });
  }

  /** Are its instructions here? */
  ready() {
    const book = this.book();
    return !!(book.text && book.contract?.diagnosis && book.config?.team);
  }
  #needBook() {
    if (!this.ready()) throw new GeminiError('bad', 'The instructions of the coach are not here yet');
    return this.book();
  }

  /** Which models an agent uses. */
  modelsOf(who) {
    const config = this.book().config || {};
    return config.models?.[config.team?.[who]?.models] || this.client.models;
  }
  /** One question with a form, asked by one agent. */
  ask(who, request) {
    return this.client.json({ models: this.modelsOf(who), ...request, who });
  }

  // ---------- the detective ----------
  /** What the code knows alone, and what is left to think about. */
  look(attempts) {
    const { contract } = this.#needBook();
    const before = this.memory.attempts();
    const items = [];
    const unknown = [];
    for (const attempt of attempts) {
      const known = knownCause(attempt, before, contract);
      if (known) items.push(known);
      else unknown.push(attempt);
    }
    return { items, unknown, ask: worthAsking(unknown, before) };
  }
  /** Why he failed, for up to six attempts. It always asks Gemini: call look() before. */
  async investigate(attempts) {
    const book = this.#needBook();
    const list = attempts.slice(0, MAX_ATTEMPTS);
    const data = await this.ask('detective', {
      ...diagnosisRequest({
        coachText: book.text,
        contract: book.contract,
        profile: book.profile,
        attempts: list,
        fresh: this.memory.attempts().slice(-8),
      }),
      ms: 45_000,
    });
    try {
      return readDiagnosis(data, list, book.contract);
    } catch {
      throw new GeminiError('bad', 'A diagnosis that makes no sense');
    }
  }

  // ---------- the one who writes the report ----------
  /** facts: what the code has already counted (core/debrief-facts.js). */
  async debrief(facts) {
    const book = this.#needBook();
    const portrait = this.memory.portrait();
    const data = await this.ask('debriefer', {
      ...debriefRequest({ coachText: book.text, contract: book.contract, facts, portrait }),
      ms: 45_000,
    });
    try {
      return readDebrief(data, facts, book.contract);
    } catch (error) {
      throw new GeminiError('bad', error.message);
    }
  }
  canDebrief() {
    return this.ready() && !!this.book().contract.debrief;
  }

  // ---------- the corrector of the chat ----------
  /** Every message in English is read by somebody who does nothing else, so no mistake is lost in the conversation. */
  async correct(text) {
    const book = this.#needBook();
    const data = await this.ask('corrector', {
      system: instructions(book.text, 'correct'),
      input: `HIS MESSAGE: ${JSON.stringify(text)}`,
      schema: schemaOf(book.contract, 'correction'),
      models: book.config.models?.medium,
      ms: 20_000,
    });
    return { text: tidy(text), ...readCorrection(data, text, this.kinds) };
  }

  // ---------- the finder ----------

  /** The whole expression of what he touched in a sentence: { sentence, start, end }. */
  async find(picked) {
    const book = this.#needBook();
    const data = await this.ask('finder', {
      ...finderRequest({ coachText: book.text, contract: book.contract, picked }),
      temperature: 0,
      ms: 14_000,
    });
    try {
      return readFound(data, picked);
    } catch (error) {
      throw new GeminiError('bad', error.message);
    }
  }

  // ---------- the coach ----------
  /** How he sounds: what the coach concluded in the morning, and his habits as they are now. */
  #now() {
    const portrait = this.memory.portrait();
    const report = this.memory.lastReport();
    return {
      habits: this.memory.habits().slice(0, 5),
      his_favourites: this.memory.favourites(),
      ...(portrait && { how_he_sounds: portrait }),
      ...(report && { last_report: report }),
    };
  }

  /** One turn of the conversation. "history" is [{role: 'user' | 'model', text}], and its last message is his. */
  async chat(history) {
    const book = this.#needBook();
    const tools = createTools({ memory: this.memory, contract: book.contract, skills: book.config.skills || [] });
    const system = `${instructions(book.text, 'chat')}\n\nToday is ${this.memory.today()}.\nSTUDENT:\n${JSON.stringify(student(book.profile, this.memory.attempts().slice(-6), this.#now()))}`;
    let recent = history.slice(-MEMORY_OF_THE_CHAT);
    while (recent.length > 1 && recent[0].role !== 'user') recent = recent.slice(1);
    return runTurn({
      client: this.client,
      system,
      history: recent,
      tools,
      maxSteps: book.config.max_steps || 5,
      models: this.modelsOf('coach'),
      who: 'coach',
    });
  }

  // ---------- the writer of texts ----------
  /** A reading with the words that he is studying. A second reader checks that each question has one clear answer. */
  async composeText({ targets, level, topic, id }) {
    const book = this.#needBook();
    try {
      const text = readText(
        await this.ask('writer', {
          ...readerRequest({ coachText: book.text, contract: book.contract, targets, level, topic }),
          ms: 60_000,
        }),
        { level, id },
      );
      return onlySolved(
        text,
        await this.ask('reviewer', { system: SOLVER_RULES, input: solverInput(text), schema: SOLVER_FORM, ms: 30_000 }),
      );
    } catch (error) {
      throw error instanceof GeminiError ? error : new GeminiError('bad', error.message);
    }
  }
}
