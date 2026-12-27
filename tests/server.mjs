// A small copy of GitHub and of Gemini for the tests. The study memory here is invented.
import http from 'node:http';
import {readFileSync, existsSync} from 'node:fs';
import {build} from '../build.mjs';

const root = new URL('..', import.meta.url);
const day = n => { const d = new Date(Date.now() - 5 * 36e5); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const word = (item, type, meaning, example, topic, extra = {}) => ({project: 'english', item, type, meaning, example, topic, cefr: 'B2', level: 1, next: day(0), history: [[day(-3), 'right', 'app', 'recall'], [day(-1), 'wrong', 'app', 'recall']], ...extra});
const PROGRESS = [
  word('scarce', 'word', 'in very short supply', 'Clean water is becoming scarce.', 'environment', {also: [{answer: 'limited', cefr: 'B1', gap: 'limited', note: 'Softer.'}]}),
  word('to come up with', 'phrasal', 'to think of an idea', 'She came up with a better plan.', 'phrasal verbs'),
  word('although', 'connector', 'despite the fact that', 'Although it was late, we kept walking.', 'connectors'),
  word('to run out of', 'phrasal', 'to have no more left', 'We ran out of petrol.', 'phrasal verbs'),
  word('out of the blue', 'expression', 'suddenly and without warning', 'She called me out of the blue.', 'everyday'),
  word('commuter', 'word', 'a person who travels to work every day', 'The commuter waited for the train.', 'travel'),
  word('to pose a threat', 'collocation', 'to create a serious danger', 'Rising seas pose a threat to cities.', 'environment'),
  word('therefore', 'connector', 'for that reason', 'It rained; therefore, we stayed at home.', 'connectors'),
];
const QUEUE = [word('to call it a day', 'expression', 'to stop working for today', "I'm tired. Let's call it a day.", 'everyday')].map(({level, next, history, ...r}) => r);
const BANK = PROGRESS.map((r, i) => ({item: r.item, ex: [{k: 's', l: 2, s: `In sentence number ${i + 1}, my aunt wrote {${r.item.replace(/^to /, '')}} on the wall.`}]}));
const talk = (id, part, lines, q) => ({id, part, title: `Test ${id}`, band: 6, head: 'A form', voices: part === 1 ? {A: 'a', B: 'b'} : {A: 'a'}, who: {A: 'Agent', B: 'Caller'}, lines, q});
const LISTEN = [
  talk('one', 1, [['A', 'Good morning.'], ['B', "It's Brathwaite, at a quarter to ten."], ['A', "That's twenty-seven pounds fifty."]], [{t: 'gap', s: 'Name: {Brathwaite}', line: 1}, {t: 'gap', s: 'Time: {9:45/quarter to ten}', line: 1}, {t: 'gap', s: 'Price: £{27.50}', line: 2, why: 'He says fifty at the end.'}]),
  talk('two', 2, [['A', 'Welcome.'], ['A', 'The wall was built because of the wind.']], [{t: 'mc', s: 'Why was the wall built?', a: 'The wind', no: ['Thieves', 'Deer'], line: 1}]),
];
const READ = [{id: 'glass', title: 'Glass', band: 7, minutes: 10, text: ['Glass is made of sand.'], q: [{t: 'tfn', s: 'Glass is made of sand.', a: 'True', why: 'It says it.'}, {t: 'gap', s: 'Glass is made of {sand}.', max: 2, why: 'It says it.'}]}];
const PROMPTS = {part1: [{t: 'Home', q: ['Where do you live?', 'Do you like it?', 'What would you change?', 'Will you stay there?']}], cards: [{t: 'a place you like', say: ['where it is', 'why you like it'], part3: ['Why do people travel?', 'Is it good?', 'Will it change?']}], explain: ['how a lift works'], task2: [{id: 't2-1', q: 'Should museums be free?', type: 'opinion'}], task1: [{id: 'c1', title: 'Water used by two sectors', kind: 'line', unit: 'litres', x: ['2000', '2010', '2020'], y: {Farming: [60, 65, 50], Homes: [10, 20, 30]}}]};
const RULES = '# x\n\n---\n\n## explain\n\nEXPLAIN\n\n## explain-check\n\nCHECK\n\n## speaking\n\nSPEAKING\n\n## writing\n\nWRITING\n';
const jsonl = l => l.map(x => JSON.stringify(x)).join('\n') + '\n';
const fresh = () => ({
  '00-System/progress.jsonl': jsonl(PROGRESS), '00-System/queue.jsonl': jsonl(QUEUE), '00-System/bank.jsonl': jsonl(BANK), '00-System/listenings.jsonl': jsonl(LISTEN), '00-System/readings.jsonl': jsonl(READ),
  '00-System/prompts.json': JSON.stringify(PROMPTS), '00-System/teacher-rules.md': RULES, '00-System/goal.json': JSON.stringify({exam: day(50), sure: false, band: 7}), '00-System/exercise-rules.md': '# x\n---\nWRITE',
  '00-System/sessions.jsonl': jsonl([{date: day(-1), project: 'english', skill: 'vocabulary', minutes: 9, correct: 8, total: 10, band: null, topic: "app: Today's round"}]),
  '01-Inbox/Words-to-learn.md': '# Words\n\n- You gotta face up\n- Deeds\n',
});
let files = fresh(), mode = 'ok', calls = [];

const piece = (item, type, inside) => ({item, type, cefr: 'B2', meaning: `the meaning of ${item}`, topic: 'everyday', form: `${item} + noun`, use: 'Use it at home.', parts: '', collocations: 'a, b',
  examples: ['Monday', 'Tuesday', 'Friday'].map((d, i) => ({level: i + 1, s: `On ${d}, my aunt said {${inside}} to him.`})),
  similar: [{word: 'to accept', cefr: 'B1', same: true, gap: 'accept', note: 'Softer.'}, {word: 'to confront', cefr: 'B2', same: false, gap: '', note: 'Stronger.'}],
  mistakes: [{wrong: 'a true mistake', right: 'the right way', why: 'Because.'}, {wrong: 'INVENTED mistake', right: 'x', why: 'y'}], watch_out: ''});
function gemini(rules, parts) {
  const text = parts.map(p => p.text || '').join('\n');
  if (rules === 'EXPLAIN') {
    const his = JSON.parse(text.match(/HIS TEXT: (".*?")(\n|$)/)[1]);
    if (/gotta/.test(his)) return {kind: 'sentence', clean: 'You gotta face up to it.', fixed: 'It needs "to".', idea: 'Accept that it is real.', tone: 'informal', when: 'A friend is afraid.', skeleton: 'You gotta [verb].', pieces: [piece('to face up to something', 'phrasal', 'face up to')]};
    const w = his.toLowerCase().replace(/s$/, ''); return {kind: 'word', clean: his, fixed: '', idea: `The idea of ${w}.`, tone: 'neutral', when: 'Any day.', skeleton: '', pieces: [piece(w, 'word', w)]};
  }
  if (rules === 'CHECK') return text.split('\n').map(l => ({n: parseInt(l), ok: !l.includes('INVENTED')}));
  if (rules === 'SPEAKING') return {answers: parts.filter(p => p.inlineData).map((_, i) => ({n: i + 1, transcript: 'Yesterday I go there and water was scarce.', errors: [{wrong: 'I go', right: 'I went', rule: 'past simple', kind: 'verb tense', why: 'It is finished.'}, {wrong: 'he never said this', right: 'x', rule: 'r', kind: 'article', why: 'y'}], better: 'Yesterday I went there.'})), sounds: [], used: ['scarce'], fluency: 6, vocabulary: 6, grammar: 5.5, pronunciation: 6.5, good: 'Clear.', next: 'Past simple.'};
  if (rules === 'WRITING') return {errors: [{wrong: 'peoples', right: 'people', rule: 'plural of person', kind: 'plural or uncountable', why: 'Already plural.'}], task: 6, coherence: 6, vocabulary: 6, grammar: 6, reasons: ['a', 'b', 'c', 'd'], good: 'Good.', next: 'More.', better: 'A better one.', upgrades: [{simple: 'big', precise: 'considerable'}]};
  return {valid: false, fits: false, form: '', base: 'x', cefr: 'A1', note: 'No.'};
}

const send = (res, code, body, type = 'application/json') => { res.writeHead(code, {'Content-Type': type, 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*'}); res.end(body); };
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), path = decodeURIComponent(url.pathname); let body = '';
  for await (const c of req) body += c;
  if (req.method === 'OPTIONS') return send(res, 204, '');
  if (path === '/app') return send(res, 200, build({test: true}), 'text/html; charset=utf-8');
  if (path === '/reset') { files = fresh(); mode = 'ok'; calls = []; return send(res, 200, '{}'); }
  if (path === '/mode') { mode = url.searchParams.get('is'); calls = []; return send(res, 200, '{}'); }
  if (path === '/calls') return send(res, 200, JSON.stringify(calls));
  if (path === '/inbox') return send(res, 200, JSON.stringify(Object.entries(files).filter(([f]) => f.includes('app-inbox')).map(([, v]) => JSON.parse(v))));
  if (path.startsWith('/ipa/')) { const f = new URL('.' + path, root); return existsSync(f) ? send(res, 200, readFileSync(f)) : send(res, 404, '{}'); }
  if (path.startsWith('/v1beta/')) {
    calls.push(path.split('/').pop());
    if (mode === 'minute') return send(res, 429, '{"error":{"message":"GenerateRequestsPerMinutePerProjectPerModel"}}');
    if (mode === 'day') return send(res, 429, '{"error":{"message":"GenerateRequestsPerDayPerProjectPerModel"}}');
    if (mode === 'down') return send(res, 503, '{}');
    const b = JSON.parse(body); return send(res, 200, JSON.stringify({candidates: [{content: {parts: [{text: JSON.stringify(gemini(b.systemInstruction.parts[0].text, b.contents[0].parts))}]}}]}));
  }
  const m = path.match(/^\/repos\/me\/vault\/contents\/(.+)$/);
  if (!m || req.headers.authorization !== 'Bearer key') return send(res, 401, '{}');
  if (req.method === 'PUT') { files[m[1]] = Buffer.from(JSON.parse(body).content, 'base64').toString('utf8'); return send(res, 201, '{}'); }
  if (files[m[1]] !== undefined) return send(res, 200, req.headers.accept.includes('github+json') ? JSON.stringify({sha: 'x'}) : files[m[1]]);
  const inside = Object.keys(files).filter(f => f.startsWith(m[1] + '/'));
  return inside.length ? send(res, 200, JSON.stringify(inside.map(f => ({name: f.split('/').pop()})))) : send(res, 404, '{}');
}).listen(8124, '127.0.0.1');
