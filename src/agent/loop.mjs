// The agent: it thinks, uses a tool, looks at the result, and answers. With a limit of steps.
import {GeminiError, textOf} from './gemini.mjs';

/** The arguments that a model invents are never trusted: right types, required fields, and nothing more. */
export function checkArguments({properties = {}, required = []}, args) {
  const out = {};
  for (const [name, rule] of Object.entries(properties)) {
    const v = args?.[name];
    if (v === undefined || v === null || v === '') { if (required.includes(name)) throw new Error(`"${name}" is missing`); continue; }
    if (rule.type === 'ARRAY') { if (!Array.isArray(v)) throw new Error(`"${name}" must be a list`); out[name] = v.slice(0, 20); }
    else if (rule.type === 'INTEGER') { if (!Number.isFinite(+v)) throw new Error(`"${name}" must be a number`); out[name] = Math.trunc(+v); }
    else { const s = String(v).slice(0, 600); if (rule.enum && !rule.enum.includes(s)) throw new Error(`"${name}" must be one of: ${rule.enum.join(', ')}`); out[name] = s; }
  }
  return out;
}

async function useTool(tools, {name, args}, effects) {
  const tool = tools.find(t => t.name === name);
  if (!tool) return {error: `There is no tool called ${name}`};
  try { return {result: await tool.run(checkArguments(tool.parameters, args), effects)}; }
  catch (e) { return {error: String(e.message || e).slice(0, 200)}; } // the model reads it and tries another way
}

/**
 * One turn of the conversation.
 * What the tools want to change is only written down in "effects": the caller saves it when the whole turn went well.
 * So if a model fails in the middle, the next one starts again and nothing is saved twice.
 */
export function runTurn({client, system, history, tools, maxSteps = 5, models, who, ms = 45_000}) {
  const declarations = tools.map(({name, description, parameters}) => ({name, description, ...(Object.keys(parameters.properties || {}).length ? {parameters} : {})}));
  return client.withFallback(async (model, left) => {
    const contents = history.map(m => ({role: m.role, parts: [{text: m.text}]})), effects = [], used = [], stop = Date.now() + left;
    for (let step = 1; step <= maxSteps; step++) {
      const lastStep = step === maxSteps, rest = stop - Date.now(); if (rest < 500) throw new GeminiError('slow');
      const answer = await client.ask(model, {
        systemInstruction: {parts: [{text: system}]}, contents, generationConfig: {temperature: .4},
        tools: [{functionDeclarations: declarations}], toolConfig: {functionCallingConfig: {mode: lastStep ? 'NONE' : 'AUTO'}},
      }, {ms: rest, who});
      const calls = answer.parts.filter(p => p.functionCall).map(p => p.functionCall);
      if (!calls.length) {
        const text = textOf(answer).trim(); if (!text) throw new GeminiError('bad', 'An answer with no words');
        return {text, effects, used};
      }
      contents.push({role: 'model', parts: answer.parts}); // exactly as it came: it carries the signature of its thoughts
      const results = [];
      for (const call of calls.slice(0, 6)) { used.push(call.name); results.push({functionResponse: {name: call.name, ...(call.id ? {id: call.id} : {}), response: await useTool(tools, call, effects)}}); }
      contents.push({role: 'user', parts: results});
    }
    throw new GeminiError('bad', 'Too many steps');
  }, {models, ms});
}
