/* ---------- the bank: new contexts for each word, by level. Same rules as exercises.py ---------- */
let bank={}, guides={}, texts=[], seen={}, seenOut=store.get('seenOut',{}), exRules='', bankReady=Promise.resolve(), bankV=0, LEX=null;
const uid=e=>{let h=2166136261;for(const b of new TextEncoder().encode(`${e.k}|${e.s}|${e.from||''}|${e.a||''}`))h=Math.imul(h^b,16777619)>>>0;return h.toString(36)};
const GAP=/\{([^{}|]*)(?:\|([^{}]*))?\}/, VERB=/\[([^\[\]|]+)\|([^\[\]|]+)\]/g, nw=t=>t.split(/\s+/).filter(Boolean).length;
const fullOf=e=>e.k==='v'?e.s.replace(VERB,(_,a,b)=>b.split('/')[0]):e.k==='c'?(e.s.includes('{}')&&!e.s.endsWith('? {}')?e.s.replace('{}',()=>e.a):''):e.k==='q'?'':e.s.replace(GAP,(_,a)=>a.split('/')[0]);
function addBank(l){
  if(l.guide){guides[l.guide]=l;return}
  const b=bank[norm(l.item)]??={ex:[]};for(const k of ['form','use','trap','slips','near'])if(l[k])b[k]=l[k];
  for(const e of l.ex||[]){const id=uid(e);if(!b.ex.some(x=>x.id===id))b.ex.push({...e,id})} bankV++;LEX=null;
}
async function loadBank(){
  const get=(f,type='text')=>gh('00-System/'+f,{cache:'no-cache'}).then(r=>r[type]()).catch(e=>{if(e.status===404||!e.status)return null;throw e});
  const [b,s,snd,t,rules,ls,au,tr,pr,sl,wr]=await Promise.all([get('bank.jsonl'),get('seen.json','json'),get('bank-sounds.json','json'),get('readings.jsonl'),get('exercise-rules.md'),get('listenings.jsonl'),get('audio.json','json'),get('teacher-rules.md'),get('prompts.json','json'),get('sounds-lab.json','json'),get('writing.jsonl')]);if(sl)lab1=sl;wrote=lines(wr||'');for(const d of later)wroteOf(d);
  await loadAgents(get);listens=lines(ls||'');sound1=au||{};if(pr)prompts=pr;teach=Object.fromEntries((tr||'').split(/^## /m).slice(1).map(x=>{const i=x.indexOf('\n');return[x.slice(0,i).trim(),x.slice(i).trim()]}));
  bank={};guides={};bankV++;for(const l of lines(b||''))addBank(l);for(const d of later)bankOf(d);
  seen={...(s||{}),...seen};sounds={...(snd||{}),...sounds};texts=lines(t||'');if(R===null&&document.body.classList.contains('home')&&$('#nav').hidden===false&&!$('dialog[open]')&&!$('#wi')?.value&&tab!=='words')home(null,'');exRules=(rules||'').split('\n---\n').slice(1).join('\n---\n').trim();
}
const info=r=>bank[norm(r.item)]||{}, GRAM=r=>['grammar','concept'].includes(r.type), exCache=new WeakMap();
function exs(r){ // the bank, plus the sentence of his notes
  const c=exCache.get(r);if(c&&c.v===bankV)return c.l;
  const g=gap(r), t=r.example||'', n=nw(t), own=t&&!/[{}\[\]|]| [/>] /.test(t)&&n>=4&&n<=20?[{k:'s',l:1,s:g?`${g.before}{${g.answer}}${g.after}`:t,own:1,...(n>=5&&n<=11&&!/["“]/.test(t)?{o:1}:{})}].map(e=>({...e,id:uid(e)})):[];
  const l=[...(info(r).ex||[]),...own];exCache.set(r,{v:bankV,l});return l;
}
const lexicon=()=>LEX||=new Set([...rows,...queue].flatMap(r=>[r.item,r.example||'',r.meaning]).concat(Object.values(bank).flatMap(b=>b.ex.map(e=>fullOf(e)))).join(' ').toLowerCase().replace(/[’]/g,"'").match(/[a-z']+/g)||[]);
const saw=(q,res)=>{if(!q.x)return;const k=q.x+':'+q.kind;seen[k]=[today(),res[0]];seenOut[k]=res;if(!demo)store.set('seenOut',seenOut)};
const seenAny=id=>['gap','order','dictate','fix','turn','verbs','pick','why','say'].map(k=>seen[id+':'+k]?.[0]).filter(Boolean).sort().at(-1);
const ago=d=>Math.round((new Date(today())-new Date(d))/864e5);

