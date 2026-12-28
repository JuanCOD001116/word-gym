// A reading text made to measure, with the words and the structures that he chose to study.
import {instructions, schemaOf, tidy} from './prompts.mjs';

const words = s => tidy(s).toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean);

export const readerRequest = ({coachText, contract, targets, level, topic = 'free'}) => ({
  system: instructions(coachText, 'reader'), schema: schemaOf(contract, 'reader'), temperature: .8,
  input: `TARGETS: ${JSON.stringify(targets.map(({item, meaning}) => ({item, meaning})))}\nLEVEL: band ${level}\nTOPIC: ${topic}`,
});

/** The text in the form of readings.jsonl. Questions without proof in the text are thrown away. */
export function readText(o, {level, id}) {
  const text = (o?.text || []).map(tidy).filter(Boolean), whole = text.join(' ').toLowerCase(), n = words(whole).length, q = [];
  if (text.length < 2 || n < 110 || n > 330) throw new Error('the length of the text');
  for (const x of o.questions || []) {
    const s = tidy(x.question), a = tidy(x.answer), quote = tidy(x.quote).replace(/^["“]|["”]$/g, ''), proof = quote.toLowerCase().replace(/[ .]+$/, '');
    if (quote && !whole.includes(proof)) continue;
    const why = `${quote ? `"${quote}" ` : ''}${tidy(x.why)}`;
    if (x.type === 'tfn' && ['True', 'False', 'Not given'].includes(a) && (a === 'Not given') === !quote) q.push({t: 'tfn', s, a, why});
    else if (x.type === 'gap' && s.split('____').length === 2 && whole.includes(a.toLowerCase()) && words(a).length <= 2 && a) q.push({t: 'gap', s: s.replace('____', `{${a}}`), max: 2, why});
    else if (x.type === 'mc' && new Set([a, ...(x.wrong || []).map(tidy)].map(w => w.toLowerCase())).size >= 4) q.push({t: 'mc', s, a, no: x.wrong.slice(0, 3).map(tidy), why});
  }
  if (q.length < 3) throw new Error('too few clear questions');
  return {id, title: tidy(o.title) || 'A text for you', band: level, minutes: 8, text, q, used: (o.used || []).map(tidy).filter(Boolean), mine: true};
}

/** The second reader answers without seeing the solutions. */
export const solverInput = t => `${t.text.join('\n')}\n\n${t.q.map((q, i) => `${i + 1}. ${q.t === 'tfn' ? `True, False or Not given? ${q.s}` : q.t === 'gap' ? `One or two words from the text: ${q.s.replace(/\{.*?\}/, '____')}` : `${q.s} OPTIONS: ${[q.a, ...q.no].sort().join('; ')}`}`).join('\n')}`;
export const SOLVER_RULES = 'You are an IELTS examiner. Read the text and answer each question. Give only the answer. good is false if the question has a mistake or two possible answers.';
export const SOLVER_FORM = {type: 'ARRAY', items: {type: 'OBJECT', properties: {n: {type: 'INTEGER'}, answer: {type: 'STRING'}, good: {type: 'BOOLEAN'}}, required: ['n', 'answer', 'good']}};
export function onlySolved(t, back) {
  const key = q => q.t === 'gap' ? q.s.match(/\{(.*?)\}/)[1] : q.a, by = new Map((back || []).map(x => [x.n, x]));
  const q = t.q.filter((q, i) => { const x = by.get(i + 1); return x?.good && words(x.answer).join(' ') === words(key(q)).join(' '); });
  if (q.length < 3) throw new Error('the second reader does not agree');
  return {...t, q};
}
