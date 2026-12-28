// The tasks of the writing desk: a question of Task 2, or a chart, a map or a process of Task 1.
import { localStore } from '../../lib/local-store.js';
import { nextUnasked } from '../../store/prompts.js';
import { state } from '../../store/state.js';

const KINDS = {
  para: {
    name: 'One good paragraph',
    words: 100,
    minutes: 12,
    tip: 'Give your answer to the question in one paragraph: an idea, a reason and an example.',
    examPart: 'Task 2, short version',
    round: 'Writing paragraph',
  },
  essay: {
    name: 'Task 2: full essay',
    words: 250,
    minutes: 40,
    tip: 'Introduction, two paragraphs with one main idea each, and a conclusion.',
    examPart: 'Task 2',
    round: 'Writing task 2',
  },
  chart: {
    name: 'Task 1: describe a chart',
    words: 150,
    minutes: 20,
    tip: 'An overview with the main trends, and then the figures that matter. No opinions.',
    examPart: 'Task 1',
    round: 'Writing task 1',
  },
  sunday: {
    name: 'Sunday writing',
    words: 130,
    minutes: 18,
    tip: 'Two paragraphs: your opinion with a reason, and an example or the other side.',
    examPart: 'Task 2, short version',
    round: 'Sunday writing',
  },
};

const DRAWINGS = {
  process: {
    name: 'Task 1: explain a process',
    starts: 'The diagram shows',
    tip: 'An overview: how many stages, where it starts and where it ends. Then the stages in order, in the passive: "is collected", "are dried".',
  },
  maps: {
    name: 'Task 1: compare two maps',
    starts: 'The maps show',
    tip: 'An overview: the main changes. Then each area: what was built, removed, moved or made bigger.',
  },
};

const lowerFirst = (text) => text.charAt(0).toLowerCase() + text.slice(1);

/** The drafts stay on this device until the text is corrected. */
export const drafts = {
  get: (kind) => localStore.get(`draft-${kind}`, null),
  save: (kind, id, text) => localStore.set(`draft-${kind}`, { id, text }),
  remove: (kind) => localStore.del(`draft-${kind}`),
};

/** The task of his draft, the one that he wants to repeat, or one that he has not done. */
function choosePrompt(kind, list, keep) {
  const draft = drafts.get(kind);
  return (draft && list.find((prompt) => prompt.id === draft.id)) || keep;
}

/** The figures of the drawing in words, for Gemini. */
export function drawingData(drawing) {
  if (drawing.steps) return drawing.steps;
  if (drawing.maps) return drawing.maps.map((map) => ({ when: map.title, places: map.says }));
  return { unit: drawing.unit, x: drawing.x, ...drawing.y };
}

export function chooseTask(kind, keep) {
  if (kind !== 'chart') {
    const list = state.prompts.task2;
    const prompt = choosePrompt(kind, list, keep) || nextUnasked('task2', list);
    return { ...KINDS[kind], kind, prompt, title: prompt.q, question: prompt.q, part: 'task 2' };
  }
  const list = state.prompts.task1;
  const prompt = choosePrompt(kind, list, keep) || nextUnasked('task1', list);
  const starts = DRAWINGS[prompt.kind]?.starts || 'The chart shows:';
  return {
    ...KINDS.chart,
    ...DRAWINGS[prompt.kind],
    kind,
    prompt,
    drawing: prompt,
    title: prompt.title,
    question: `${starts} ${lowerFirst(prompt.title)}. Summarise the main features and make comparisons where relevant.`,
    part: 'task 1',
  };
}
