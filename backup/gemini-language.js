// The app speaks to Gemini. This translates the same question for another model, and its answer back. So the backup gets the
// same instructions, the same form of answer and the same tools, and nobody in the app has to know who answered.

const textOf = (parts = []) => parts.map((part) => part.text || '').join('');

/** Gemini writes the types with capitals: STRING, OBJECT. The others do not. */
export function plainSchema(schema) {
  if (Array.isArray(schema)) return schema.map(plainSchema);
  if (!schema || typeof schema !== 'object') return schema;
  return Object.fromEntries(
    Object.entries(schema).map(([key, value]) => [
      key,
      key === 'type' && typeof value === 'string' ? value.toLowerCase() : plainSchema(value),
    ]),
  );
}

/** These models only promise an object, so a list travels inside one. */
const inObject = (schema) =>
  schema.type === 'ARRAY' ? { type: 'OBJECT', properties: { list: schema }, required: ['list'] } : schema;

/** The strict mode of these models gets stuck writing spaces, so the form goes with the instructions. */
const formRules = (schema) =>
  `\n\nAnswer only with one JSON object, with no other text. It has every required field, and it follows this JSON schema:\n${JSON.stringify(plainSchema(inObject(schema)))}`;

function messagesOf({ role, parts }) {
  const results = parts.filter((part) => part.functionResponse);
  if (results.length) {
    return results.map(({ functionResponse: { id, name, response } }) => ({
      role: 'tool',
      tool_call_id: id || name,
      content: JSON.stringify(response),
    }));
  }
  if (role !== 'model') return [{ role: 'user', content: textOf(parts) }];
  const calls = parts.filter((part) => part.functionCall).map((part) => part.functionCall);
  return [
    {
      role: 'assistant',
      content: textOf(parts),
      ...(calls.length && {
        tool_calls: calls.map(({ id, name, args }) => ({
          id: id || name,
          type: 'function',
          function: { name, arguments: JSON.stringify(args || {}) },
        })),
      }),
    },
  ];
}

const hasSound = ({ contents }) => contents.some(({ parts }) => parts.some((part) => part.inlineData));

/** The body of generateContent, as the other models want it. Null if it brings a voice: they cannot hear. */
export function toChat(body) {
  if (hasSound(body)) return null;
  const { temperature = 0, responseSchema } = body.generationConfig || {};
  const system = textOf(body.systemInstruction?.parts) + (responseSchema ? formRules(responseSchema) : '');
  const tools = body.toolConfig?.functionCallingConfig?.mode === 'NONE' ? [] : (body.tools || []).flatMap(toolsOf);
  return {
    messages: [{ role: 'system', content: system }, ...body.contents.flatMap(messagesOf)],
    temperature,
    ...(responseSchema && { response_format: { type: 'json_object' } }),
    ...(tools.length && { tools }),
  };
}

const NOTHING = { type: 'object', properties: {} };

const toolsOf = ({ functionDeclarations = [] }) =>
  functionDeclarations.map(({ name, description, parameters }) => ({
    type: 'function',
    function: { name, description, parameters: parameters ? plainSchema(parameters) : NOTHING },
  }));

function argumentsOf(text) {
  try {
    return typeof text === 'string' ? JSON.parse(text || '{}') : text || {};
  } catch {
    return {}; // the app says to the model what is missing
  }
}

/** Some models put the JSON inside a block of code. */
const withoutFence = (text) =>
  text
    .replace(/^\s*```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/, '')
    .trim();

function readForm(text, schema) {
  const answer = JSON.parse(withoutFence(text));
  return JSON.stringify(schema.type === 'ARRAY' ? (answer.list ?? answer) : answer);
}

/** The answer, as Gemini gives it. It fails if a form was asked and this is not JSON. */
export function fromChat(result, form) {
  const message = result?.choices?.[0]?.message || { content: result?.response, tool_calls: result?.tool_calls };
  const content =
    typeof message.content === 'object' && message.content ? JSON.stringify(message.content) : message.content;
  const text = form ? readForm(content || '', form) : content || '';
  const calls = (message.tool_calls || []).map((call, i) => ({
    functionCall: {
      id: call.id || `call-${i}`,
      name: call.function?.name || call.name,
      args: argumentsOf(call.function?.arguments ?? call.arguments),
    },
  }));
  return { candidates: [{ content: { role: 'model', parts: [...(text ? [{ text }] : []), ...calls] } }] };
}
