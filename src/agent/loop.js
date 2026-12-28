// The agent: it thinks, uses a tool, looks at the result, and answers. With a limit of steps.
import { GeminiError, textOf } from './gemini.js';

/** The arguments that a model invents are never trusted: right types, required fields, and nothing more. */
export function checkArguments({ properties = {}, required = [] }, args) {
  const out = {};
  for (const [name, rule] of Object.entries(properties)) {
    const value = args?.[name];
    if (value === undefined || value === null || value === '') {
      if (required.includes(name)) throw new Error(`"${name}" is missing`);
      continue;
    }
    if (rule.type === 'ARRAY') {
      if (!Array.isArray(value)) throw new Error(`"${name}" must be a list`);
      out[name] = value.slice(0, 20);
    } else if (rule.type === 'INTEGER') {
      if (!Number.isFinite(+value)) throw new Error(`"${name}" must be a number`);
      out[name] = Math.trunc(+value);
    } else {
      const text = String(value).slice(0, 600);
      if (rule.enum && !rule.enum.includes(text)) throw new Error(`"${name}" must be one of: ${rule.enum.join(', ')}`);
      out[name] = text;
    }
  }
  return out;
}

async function useTool(tools, { name, args }, effects) {
  const tool = tools.find((one) => one.name === name);
  if (!tool) return { error: `There is no tool called ${name}` };
  try {
    return { result: await tool.run(checkArguments(tool.parameters, args), effects) };
  } catch (error) {
    return { error: String(error.message || error).slice(0, 200) };
  } // the model reads it and tries another way
}

const wordsOf = (text) => text.split(/\s+/).filter(Boolean).length;
const SHORT = 12;
/** Models often write the explanation next to the call of a tool, and end with "press the button". Both parts are the answer. */
const whole = (said, last) => [...said, ...(said.length && wordsOf(last) < SHORT ? [] : [last])].join('\n\n');

/**
 * One turn of the conversation.
 * What the tools want to change is only written down in "effects": the caller saves it when the whole turn went well.
 * So if a model fails in the middle, the next one starts again and nothing is saved twice.
 */
export function runTurn({ client, system, history, tools, maxSteps = 5, models, who, ms = 45_000 }) {
  const declarations = tools.map(({ name, description, parameters }) => ({
    name,
    description,
    ...(Object.keys(parameters.properties || {}).length ? { parameters } : {}),
  }));
  return client.withFallback(
    async (model, left) => {
      const contents = history.map((message) => ({ role: message.role, parts: [{ text: message.text }] }));
      const effects = [];
      const used = [];
      const said = [];
      const stop = Date.now() + left;
      let asked = false;
      for (let step = 1; step <= maxSteps; step++) {
        const lastStep = step === maxSteps;
        const rest = stop - Date.now();
        if (rest < 500) throw new GeminiError('slow');
        const answer = await client.ask(
          model,
          {
            systemInstruction: { parts: [{ text: system }] },
            contents,
            generationConfig: { temperature: 0.4 },
            tools: [{ functionDeclarations: declarations }],
            toolConfig: { functionCallingConfig: { mode: lastStep ? 'NONE' : 'AUTO' } },
          },
          { ms: rest, who },
        );
        const calls = answer.parts.filter((part) => part.functionCall).map((part) => part.functionCall);
        if (!calls.length) {
          const text = textOf(answer).trim();
          if (!text) throw new GeminiError('bad', 'An answer with no words');
          if (!said.length && wordsOf(text) < SHORT && used.includes('suggest_activity') && !asked && !lastStep) {
            // only a button: that explains nothing
            asked = true;
            contents.push(
              { role: 'model', parts: answer.parts },
              {
                role: 'user',
                parts: [
                  {
                    text: '(From the app: he sees the button, but no answer. Write now the complete answer to his question, with what you saw and why. Do not use more tools.)',
                  },
                ],
              },
            );
            continue;
          }
          return { text: whole(said, text), effects, used };
        }
        const now = textOf(answer).trim();
        if (wordsOf(now) >= SHORT && !said.includes(now)) said.push(now);
        contents.push({ role: 'model', parts: answer.parts }); // exactly as it came: it carries the signature of its thoughts
        const results = [];
        for (const call of calls.slice(0, 6)) {
          used.push(call.name);
          results.push({
            functionResponse: {
              name: call.name,
              ...(call.id ? { id: call.id } : {}),
              response: await useTool(tools, call, effects),
            },
          });
        }
        contents.push({ role: 'user', parts: results });
      }
      throw new GeminiError('bad', 'Too many steps');
    },
    { models, ms },
  );
}
