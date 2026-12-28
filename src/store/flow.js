// Something with several parts, like a session or the full exam: where he is and what comes next.
import { addDays, today } from '../lib/dates.js';
import { localStore } from '../lib/local-store.js';
import { state } from './state.js';

/** The last session that he made, of any day. */
export const savedSession = () => (state.isDemo ? state.demoSession : localStore.get('session', null));

/** The session of today, if something is left. */
export function currentSession() {
  const session = savedSession();
  const isOpen = session?.date === today() && session.steps.some((step) => !step.done);
  return isOpen ? session : null;
}

export function keepSession(session) {
  if (state.isDemo) state.demoSession = session;
  else localStore.set('session', session);
}

/** A part is finished: the session writes it down. The full exam knows it from what is saved. */
export function finishFlowStep(note) {
  if (state.flow?.type !== 'session') return;
  const session = savedSession();
  const step = session?.steps[state.flow.i];
  if (!step) return;
  step.done = note || true;
  keepSession(session);
}

export const nextInFlow = () => (state.flow?.type === 'session' ? { m: 'session', t: 'back to my session' } : null);

export const FULL_PARTS = [
  ['l1', 'ear', 'Listening, part 1', '5 min', 'listening'],
  ['l2', 'ear', 'Listening, part 2', '5 min', 'listening'],
  ['l3', 'ear', 'Listening, part 3', '5 min', 'listening'],
  ['l4', 'ear', 'Listening, part 4', '5 min', 'listening'],
  ['r1', 'book', 'Reading, text 1', '20 min', 'reading'],
  ['r2', 'book', 'Reading, text 2', '20 min', 'reading'],
  ['r3', 'book', 'Reading, text 3', '20 min', 'reading'],
  ['w1', 'bars', 'Writing, task 1', '20 min', 'writing'],
  ['w2', 'pen', 'Writing, task 2', '40 min', 'writing'],
  ['s1', 'chat', 'Speaking, three parts', '14 min', 'speaking'],
];

const DAYS_TO_FINISH = 14;

/** Every full exam that he has started: { "2026-12-20": { l1: mark, r2: mark } } */
function allFullExams() {
  const exams = {};
  for (const mark of state.sessions) {
    const [, id, part, text = ''] = (mark.topic || '').match(/^app: Full (\S+) (\w\d)(?: (.*))?$/) || [];
    if (id) (exams[id] ??= {})[part] = { ...mark, text };
  }
  return exams;
}

/**
 * Each part is saved with the name "Full <day of the exam> <part> <text>", so it continues on any device.
 * id and parts: the exam that is open. last: the one that is finished, closed or too old.
 */
export function currentFullExam() {
  const all = allFullExams();
  const id = Object.keys(all).sort().at(-1);
  if (!id) return { id: null, parts: {}, last: null, all };
  const isFinished = Object.keys(all[id]).length >= FULL_PARTS.length;
  const isOld = addDays(id.slice(0, 10), DAYS_TO_FINISH) < today();
  const isClosed = localStore.get('full-closed', []).includes(id);
  if (isFinished || isOld || isClosed) return { id: null, parts: {}, last: { id, parts: all[id] }, all };
  return { id, parts: all[id], last: null, all };
}

/** The day, and a letter from the second exam of the same day: "2026-12-27b". */
export function newFullId() {
  const ofToday = Object.keys(allFullExams()).filter((id) => id.startsWith(today())).length;
  return today() + (ofToday ? String.fromCharCode('a'.charCodeAt(0) + ofToday) : '');
}

export const fullName = (text) => `Full ${state.flow.id} ${state.flow.k}${text ? ` ${text}` : ''}`;
