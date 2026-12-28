// A small copy of GitHub and of Gemini for the tests. The study memory here is invented.
import http from 'node:http';
import {readFileSync, existsSync} from 'node:fs';
import {createECDH} from 'node:crypto';
import {build} from '../build.mjs';

const PUSH_KEY = (() => { const k = createECDH('prime256v1'); k.generateKeys(); return k.getPublicKey('base64url'); })();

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
const QUEUE = [word('to call it a day', 'expression', 'to stop working for today', "I'm tired. Let's call it a day.", 'everyday')].map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !["level", "next", "history"].includes(k))));
const BANK = PROGRESS.map((r, i) => ({item: r.item, ex: [{k: 's', l: 2, s: `In sentence number ${i + 1}, my aunt wrote {${r.item.replace(/^to /, '')}} on the wall.`}]}));
const talk = (id, part, lines, q) => ({id, part, title: `Test ${id}`, band: 6, head: 'A form', voices: part === 1 ? {A: 'a', B: 'b'} : {A: 'a'}, who: {A: 'Agent', B: 'Caller'}, lines, q});
const LISTEN = [
  talk('one', 1, [['A', 'Good morning.'], ['B', "It's Brathwaite, at a quarter to ten."], ['A', "That's twenty-seven pounds fifty."]], [{t: 'gap', s: 'Name: {Brathwaite}', line: 1}, {t: 'gap', s: 'Time: {9:45/quarter to ten}', line: 1}, {t: 'gap', s: 'Price: £{27.50}', line: 2, why: 'He says fifty at the end.'}]),
  talk('two', 2, [['A', 'Welcome.'], ['A', 'The wall was built because of the wind.']], [{t: 'mc', s: 'Why was the wall built?', a: 'The wind', no: ['Thieves', 'Deer'], line: 1}]),
];
const READ = [{id: 'glass', title: 'Glass', band: 7, minutes: 10, text: ['Glass is made of sand.'], q: [{t: 'tfn', s: 'Glass is made of sand.', a: 'True', why: 'It says it.'}, {t: 'gap', s: 'Glass is made of {sand}.', max: 2, why: 'It says it.'}]}];
READ.push({id: 'kinds', title: 'All the kinds', band: 8, minutes: 10, lists: {headings: [{k: 'i', t: 'First idea'}, {k: 'ii', t: 'Second idea'}, {k: 'iii', t: 'Extra'}]}, text: ['One.', 'Two.'], q: [{t: 'opt', from: 'headings', s: 'Paragraph A', a: 'i', why: 'x'}, {t: 'opt', from: 'headings', s: 'Paragraph B', a: 'ii', why: 'x'}, {t: 'tfn', yn: 1, s: 'He likes it.', a: 'Not given', why: 'x'}]},
  {id: 'box', title: 'A box', band: 8, minutes: 10, lists: {words: [{k: 'sun'}, {k: 'moon'}]}, text: ['The sun.'], q: [{t: 'opt', from: 'words', s: 'The ____ is hot.', a: 'sun', why: 'x'}]});
LISTEN.push({...talk('plan', 2, [['A', 'The café is on the left.'], ['A', 'Ann is against it.']], [{t: 'opt', from: 'map', s: 'Café', a: 'A', line: 0}, {t: 'opt', from: 'people', s: 'Against it', a: 'B', line: 1}]), map: {w: 100, h: 60, parts: [{r: [0, 0, 40, 40], k: 'A'}, {r: [50, 0, 40, 40], k: 'B'}]}, lists: {map: [{k: 'A'}, {k: 'B'}], people: [{k: 'A', t: 'Tom'}, {k: 'B', t: 'Ann'}]}});
const PROMPTS = {part1: [{t: 'Home', q: ['Where do you live?', 'Do you like it?', 'What would you change?', 'Will you stay there?']}], cards: [{t: 'a place you like', say: ['where it is', 'why you like it'], part3: ['Why do people travel?', 'Is it good?', 'Will it change?']}], explain: ['how a lift works'], task2: [{id: 't2-1', q: 'Should museums be free?', type: 'opinion'}], task1: [{id: 'c1', title: 'Water used by two sectors', kind: 'line', unit: 'litres', x: ['2000', '2010', '2020'], y: {Farming: [60, 65, 50], Homes: [10, 20, 30]}}]};
const RULES = '# x\n\n---\n\n## explain\n\nEXPLAIN\n\n## explain-check\n\nCHECK\n\n## speaking\n\nSPEAKING\n\n## writing\n\nWRITING\n\n## plan\n\nPLAN\n';
const CONTRACT = {
  causes: {spanish: 'Spanish got in the way', rule: 'The rule is not clear yet', 'mixed-up': 'You mixed two words', form: 'Right idea, wrong form', spelling: 'Spelling', ear: 'Your ear missed it', reading: 'You read too fast', slip: 'A slip: you know this', new: 'New to you', 'not-sure': 'I am not sure why'},
  activities: {weak: 'Hard ones', lab: 'Grammar lab', topic: 'A topic', listen: 'Listen and write'}, diagnosis: {type: 'OBJECT', properties: {}}, correction: {type: 'OBJECT', properties: {}}, reader: {type: 'OBJECT', properties: {}},
};
const CONFIG = {models: {fast: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash']}, team: {corrector: {job: 'Decides', models: 'fast', per_day: 80}, detective: {job: 'Finds why', models: 'fast', per_day: 60}, coach: {job: 'Talks', models: 'fast', per_day: 60}}, questions_per_day: 300, analysis: 'smart', skills: ['word']};
const shelf = (id, title, group, topics) => ({id, title, level: 'B2', group, topics, sources: [], note: `10-English-IELTS/Notes/${id}.md`, section: 'Verbs'});
const SHELVES = [shelf('phrasal', 'Phrasal verbs', 'C1 notebook', ['phrasal verbs']), shelf('green', 'The environment', 'B2 notebook', ['environment'])];
const jsonl = l => l.map(x => JSON.stringify(x)).join('\n') + '\n';
const fresh = () => ({
  '00-System/progress.jsonl': jsonl(PROGRESS), '00-System/queue.jsonl': jsonl(QUEUE), '00-System/bank.jsonl': jsonl(BANK), '00-System/listenings.jsonl': jsonl(LISTEN), '00-System/readings.jsonl': jsonl(READ),
  '00-System/prompts.json': JSON.stringify(PROMPTS), '00-System/teacher-rules.md': RULES, '00-System/goal.json': JSON.stringify({exam: day(50), sure: false, band: 7}), '00-System/exercise-rules.md': '# x\n---\nWRITE',
  '00-System/sessions.jsonl': jsonl([{date: day(-1), project: 'english', skill: 'vocabulary', minutes: 9, correct: 8, total: 10, band: null, topic: "app: Today's round"}]),
  '00-System/agent/coach.md': '# x\n\n## identity\nWHO\n\n## diagnose\nDIAGNOSE\n\n## chat\nCHAT\n\n## correct\nCORRECTOR\n\n## talk\nTALKER\n\n## reader\nREADER\n', '00-System/agent/contract.json': JSON.stringify(CONTRACT), '00-System/agent/config.json': JSON.stringify(CONFIG), '00-System/shelves.json': JSON.stringify(SHELVES),
  '00-System/coach.json': JSON.stringify({date: day(0), headline: 'Today: scarce', message: 'You failed it twice.', focus: ['scarce'], pick: {activity: 'weak', topic: '', why: 'Five minutes.'}, push: 'x'}),
  '00-System/sounds-lab.json': JSON.stringify({pairs: [{a: 'ship', b: 'sheep', tip: 'Long.'}], endings: [{w: 'worked', e: '/t/'}, {pair: ['I walk.', 'I walked.'], tip: 'Small.'}], stress: [{s: ['pho', 'to', 'graph'], i: 0}], links: [{p: 'an apple', how: 'Join them.'}], aloud: [{s: 'The three brothers.', focus: 'th'}]}),
  '00-System/writing.jsonl': jsonl([{date: day(0), where: 'app', exercise: 'Fix the sentence', text: 'although it rained, i left', errors: [{rule: 'capital at the start of a sentence', kind: 'capital letter', wrong: 'although', right: 'Although'}, {rule: 'capital I', kind: 'capital letter', wrong: 'i', right: 'I'}]}, {date: day(-20), where: 'app', text: 'old', errors: [{rule: 'spelling: x', kind: 'spelling', wrong: 'old', right: 'x'}]}]),
  '00-System/push.json': JSON.stringify({key: PUSH_KEY, devices: [], sent: {}}), '10-English-IELTS/Notes/phrasal.md': '# Mine\n\n## Nouns\n\nNOT THIS\n\n## Verbs\n\n| Verb | Means |\n| -- | -- |\n| **run out of** | [[x|to have no more]] |\n\n## After\n\nNOT THIS\n',
  '01-Inbox/Words-to-learn.md': '# Words\n\n- You gotta face up\n- Deeds\n',
});
let files = fresh(), mode = 'ok', calls = [];

const piece = (item, type, inside) => ({item, type, cefr: 'B2', meaning: `the meaning of ${item}`, topic: 'everyday', form: `${item} + noun`, use: 'Use it at home.', parts: '', collocations: 'a, b',
  examples: ['Monday', 'Tuesday', 'Friday'].map((d, i) => ({level: i + 1, s: `On ${d}, my aunt said {${inside}} to him.`})),
  similar: [{word: 'to accept', cefr: 'B1', same: true, gap: 'accept', note: 'Softer.'}, {word: 'to confront', cefr: 'B2', same: false, gap: '', note: 'Stronger.'}],
  mistakes: [{wrong: 'a true mistake', right: 'the right way', why: 'Because.'}, {wrong: 'INVENTED mistake', right: 'x', why: 'y'}], watch_out: ''});
const why = (n, cause) => ({n, cause, confidence: 'medium', why: `Because of reason ${n}.`, rule: 'The rule.', rule_name: 'a rule', trick: 'Look first.', check: {sentence: 'It is ____.', answer: 'good', wrong: ['bad'], because: 'It is so.'}});
/** The coach of the tests: first it looks, then it saves, then it answers. */
function chat(contents) {
  const step = contents.filter(c => c.parts.some(p => p.functionResponse)).length, said = contents.filter(c => c.role === 'user' && c.parts[0].text).at(-1).parts[0].text;
  if (/how many/.test(said)) { const r = contents.at(-1).parts[0].functionResponse?.response.result; return r ? [{text: `TOTAL ${r.mistakes}: ${r.kinds.map(k => `${k.kind} ${k.times}`).join(', ')}`}] : [{functionCall: {name: 'count_mistakes', args: {exercise: 'Fix the sentence', days: 1}}}]; }
  if (step === 0) return [{functionCall: {name: 'word_details', args: {item: 'scarce'}}, thoughtSignature: 'sig'}];
  if (step === 1) return [{functionCall: {name: 'save_word', args: {text: 'to be over the moon'}}}, {functionCall: {name: 'suggest_activity', args: {activity: 'weak', why: 'Five minutes.'}}}];
  return [{text: 'You failed **scarce** <img src=x> once.\n\n- One idea'}];
}
function gemini(rules, parts) {
  const text = parts.map(p => p.text || '').join('\n');
  if (rules === 'EXPLAIN') {
    const his = JSON.parse(text.match(/HIS TEXT: (".*?")(\n|$)/)[1]);
    if (/gotta/.test(his)) return {kind: 'sentence', clean: 'You gotta face up to it.', fixed: 'It needs "to".', idea: 'Accept that it is real.', tone: 'informal', when: 'A friend is afraid.', skeleton: 'You gotta [verb].', pieces: [piece('to face up to something', 'phrasal', 'face up to')]};
    const w = his.toLowerCase().replace(/s$/, ''); return {kind: 'word', clean: his, fixed: '', idea: `The idea of ${w}.`, tone: 'neutral', when: 'Any day.', skeleton: '', pieces: [piece(w, 'word', w)]};
  }
  if (rules.includes('DIAGNOSE')) { const l = JSON.parse(text.split('ATTEMPTS:')[1]); return {items: l.map(a => why(a.n, 'spanish')), pattern: {name: 'you translate', evidence: 'Twice.', advice: 'Think first.'}, next: {activity: 'lab', topic: '', reason: 'It trains it.'}, good: ''}; }
  if (rules.includes('CORRECTOR')) { const his = JSON.parse(text.replace('HIS MESSAGE: ', '')); return {english: true, better: '', errors: his.includes('I am agree') ? [{wrong: 'I am agree', right: 'I agree', rule: 'agree is a verb', kind: 'verb form'}, {wrong: 'not in his text', right: 'x', rule: 'y', kind: 'article'}] : []}; }
  if (rules.includes('TALKER')) return {heard: 'I live here.', question: 'You live here! Why do you like it?'};
  if (rules === 'PLAN') return {comments: [{part: 'opinion', good: true, note: 'Clear.'}, {part: 'ex1', good: false, note: 'Too general.'}], answers_question: true, errors: [], better: [{part: 'ex1', text: 'In my town, the bus is free.'}], next: 'Be concrete.'};
  if (rules.includes('READER')) return {title: 'My text', text: ['A baker in a small town had a problem with flour, and it was scarce. '.repeat(6), 'The town was quiet and cold in winter. '.repeat(8)], used: ['scarce'], questions: [{type: 'tfn', question: 'Flour was scarce.', answer: 'True', wrong: [], quote: 'it was scarce', why: 'Yes.'}, {type: 'gap', question: 'The baker lived in a small ____.', answer: 'town', wrong: [], quote: 'a small town', why: 'Yes.'}, {type: 'tfn', question: 'He had a dog.', answer: 'Not given', wrong: [], quote: '', why: 'Nothing about it.'}]};
  if (rules.includes('IELTS examiner. Read the text')) return [{n: 1, answer: 'True', good: true}, {n: 2, answer: 'town', good: true}, {n: 3, answer: 'Not given', good: true}];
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
  if (/^\/(sw\.js|manifest\.webmanifest|icons\/[a-z0-9]+\.png)$/.test(path)) return send(res, 200, readFileSync(new URL('.' + path, root)), path.endsWith('.js') ? 'text/javascript' : path.endsWith('.png') ? 'image/png' : 'application/manifest+json');
  if (path.startsWith('/ipa/')) { const f = new URL('.' + path, root); return existsSync(f) ? send(res, 200, readFileSync(f)) : send(res, 404, '{}'); }
  if (path.startsWith('/v1beta/')) {
    calls.push(path.split('/').pop());
    if (mode === 'minute') return send(res, 429, '{"error":{"message":"GenerateRequestsPerMinutePerProjectPerModel"}}');
    if (mode === 'day') return send(res, 429, '{"error":{"message":"GenerateRequestsPerDayPerProjectPerModel"}}');
    if (mode === 'down') return send(res, 503, '{}');
    const b = JSON.parse(body); if (b.tools) return send(res, 200, JSON.stringify({candidates: [{content: {role: 'model', parts: chat(b.contents)}}]}));
    return send(res, 200, JSON.stringify({candidates: [{content: {parts: [{text: JSON.stringify(gemini(b.systemInstruction.parts[0].text, b.contents[0].parts))}]}}]}));
  }
  const m = path.match(/^\/repos\/me\/vault\/contents\/(.+)$/);
  if (!m || req.headers.authorization !== 'Bearer key') return send(res, 401, '{}');
  if (req.method === 'PUT') { files[m[1]] = Buffer.from(JSON.parse(body).content, 'base64').toString('utf8'); return send(res, 201, '{}'); }
  if (files[m[1]] !== undefined) return send(res, 200, req.headers.accept.includes('github+json') ? JSON.stringify({sha: 'x'}) : files[m[1]]);
  const inside = Object.keys(files).filter(f => f.startsWith(m[1] + '/'));
  return inside.length ? send(res, 200, JSON.stringify(inside.map(f => ({name: f.split('/').pop()})))) : send(res, 404, '{}');
}).listen(8124, '127.0.0.1');
