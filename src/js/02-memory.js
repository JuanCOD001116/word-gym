/* ---------- memory: read it from GitHub, save each round as one new file ---------- */
const owner=location.hostname.endsWith('.github.io')?location.hostname.split('.')[0]:'';
let goal=null, kept=[], marks=[], listens=[], sound1={}, teach={}, prompts={part1:[],cards:[],explain:[],task1:[],task2:[]}; // the exam, his sentences, his marks, the listenings, the texts for Gemini and the topics
let cfg=store.get('cfg',null), rows=[], queue=[], saved=[], sounds={}, demo=false, unsaved=store.get('unsaved',[]);
const API=window.WG_API||'https://api.github.com';
async function gh(path,opt={}){
  const r=await fetch(`${API}/repos/${cfg.repo}/contents/${path}`,{cache:'no-store',...opt,headers:{Authorization:'Bearer '+cfg.token,Accept:opt.accept||'application/vnd.github.raw+json','X-GitHub-Api-Version':'2022-11-28'}});
  if(!r.ok){const e=new Error(r.status);e.status=r.status;throw e} return r;
}
const why=e=>e.status===401?'GitHub does not accept this key. It may have expired. Create a new one and paste it in Settings.':e.status===403?'This key cannot write in your repository, or GitHub is asking to slow down. Check that it has "Contents: Read and write".':e.status===404?'I cannot find your repository with this key. Check the name and that the key includes this repository.':'I cannot reach GitHub. Check your connection and try again.';
const lines=t=>t.split('\n').filter(l=>l.trim()).map(l=>JSON.parse(l));
async function load(){
  const [p,q]=await Promise.all(['progress','queue'].map(f=>gh(`00-System/${f}.jsonl`).then(r=>r.text())));
  rows=lines(p).filter(r=>r.project==='english'); queue=lines(q).filter(r=>r.project==='english');
  try{saved=(await (await gh('01-Inbox/Words-to-learn.md')).text()).split('\n').filter(l=>l.startsWith('- ')).map(l=>l.slice(2))}catch(e){if(e.status!==404)throw e;saved=[]}
  try{sounds=await (await gh('00-System/pronunciation.json')).json()}catch(e){if(e.status!==404&&e.status)throw e}
  try{const far=await (await gh(PAUSE)).json();if(far.at>paused.at){paused=far;store.set('paused',paused);store.set('pausedAt',far.at)}}catch(e){if(e.status&&e.status!==404)throw e}
  try{goal=await (await gh('00-System/goal.json')).json()}catch(e){if(e.status!==404&&e.status)throw e}
  work={};did={};marks=[];try{for(const x of lines(await (await gh('00-System/sessions.jsonl')).text())){if(x.project==='english')marks.push({date:x.date,skill:x.skill,correct:x.correct,total:x.total,band:x.band,topic:x.topic||'',skills:x.skills});const w=work[x.date]??=[0,0,0];const n=(x.total||0)+(x.pending||0);w[0]+=n;w[1]+=x.minutes||0;w[2]+=kgOf(x.correct||0,n-(x.correct||0))+(x.total?0:(x.minutes||0)*10);finished(x.date,/^app: /.test(x.topic||'')?x.topic.slice(5):'tutor')}}catch(e){if(e.status!==404&&e.status)throw e}
  const optional=async(f,def)=>{try{return await (await gh('00-System/'+f)).text()}catch(e){if(e.status!==404&&e.status)throw e;return def}};
  pend=lines(await optional('pending.jsonl',''));judged=lines(await optional('decided.jsonl',''));aiRules=(await optional('instant-check.md','')).split('\n---\n').slice(1).join('\n---\n').trim();
  kept=lines(await optional('sentences.jsonl',''));
  bankReady=loadBank().catch(e=>console.error(e)); // in the background: the first screen does not wait for it
  // rounds that GitHub has not added to the progress yet
  let wait=[]; try{wait=(await (await gh('00-System/app-inbox',{accept:'application/vnd.github+json'})).json()).filter(f=>f.name.endsWith('.json'))}catch(e){if(e.status!==404)throw e}
  const coming=await Promise.all(wait.map(f=>gh('00-System/app-inbox/'+f.name).then(r=>r.json()).catch(()=>null)));
  const names=wait.map(f=>f.name);
  for(const d of [...coming.filter(Boolean),...unsaved.filter(u=>!names.includes(u.name)).map(u=>u.data)]) {absorb(d);for(const w of d.wanted||[]) if(!saved.includes(w)) saved.push(w)}
}
const wroteOf=d=>{for(const x of d.written||[])if(!wrote.some(y=>y===x))wrote.push(Object.assign(x,{date:d.date}))};
let later=[]; // rounds that GitHub has not added yet: their exercises and explanations
function bankOf(d){
  for(const x of d.bank||[])addBank({item:x.item,ex:[x.ex]});
  for(const x of d.explain||[]){const b=bank[norm(x.item)]??={ex:[]};for(const k of ['form','use'])if(x[k]&&!b[k])b[k]=x[k];const id=y=>low(String(y.answer||y[0]));for(const k of ['slips','near'])if(x[k]?.length)b[k]=[...(b[k]||[]),...x[k].filter(y=>!(b[k]||[]).some(z=>id(z)===id(y)))].slice(0,6)}
}
function absorb(d){ // what a round changes, before GitHub adds it
  for(const [k,v] of Object.entries(d.seen||{}))seen[k]=[d.date,v[0]]; if(d.bank||d.explain||d.attempts||d.diagnoses||d.written){later.push(d);bankOf(d);attemptsOf(d);wroteOf(d)}
  for(const x of d.learned||[])if(!find(x.item))rows.push({...x,project:'english',level:0,next:d.date,history:[]});
  for(const x of d.wake||[]){const i=queue.findIndex(r=>norm(r.item)===norm(x));if(i>=0)rows.push({...queue.splice(i,1)[0],level:0,next:d.date,history:[]})}
  for(const x of d.explain||[]){const q=find(x.item);if(q){for(const a of x.also||[])if(!(q.also||[]).some(y=>norm(y.answer)===norm(a.answer)))q.also=[...(q.also||[]),a];for(const k of ['parts','collocations','watch_out'])if(x[k]&&!q[k])q[k]=x[k]}}
  for(const x of d.sentences_kept||[])kept=[...kept.filter(k=>low(k.text)!==low(x.text)),{...x,date:d.date}];
  if(d.unwanted)saved=saved.filter(w=>!d.unwanted.some(x=>low(tidy(x))===low(tidy(w)))); if(d.goal)goal=d.goal;
  const before=marks.length;if(d.sentences?.total)marks.push({date:d.date,skill:'use of English',correct:d.sentences.right,total:d.sentences.total,topic:'app: capitals and punctuation'});
  for(const x of [d.exam||[]].flat())marks.push({date:d.date,skill:x.skill||'reading',correct:x.right,total:x.total,band:x.band,topic:'app: '+d.round}); if(d.answers?.length)marks.push({date:d.date,skill:'vocabulary',correct:d.answers.filter(a=>a.result==='right').length,total:d.answers.length,topic:'app: '+d.round});
  if(d.skills){const first=marks[before];if(first)first.skills=d.skills;else marks.push({date:d.date,skill:'',topic:'app: '+d.round,skills:d.skills})} // how each part of a skill went
  for(const x of d.also||[]){const r=find(x.item);if(r&&!(r.also||[]).some(a=>norm(a.answer)===norm(x.also.answer)))r.also=[...(r.also||[]),x.also]}
  for(const p of d.pending||[])if(!pend.some(x=>x.id===p.id)&&!judged.some(x=>x.id===p.id))pend.push({...p,date:d.date});
  for(const a of d.answers||[])apply(a,d.date); addWork(d); if(d.round&&(d.answers?.length||d.sentences||d.pending?.length||d.exam||d.explain?.length||d.chat))finished(d.date,d.round);
}
function apply(a,date){ // same rules as progress.py, only to show the right thing until GitHub updates
  let r=rows.find(x=>norm(x.item)===norm(a.item));
  if(!r){const i=queue.findIndex(x=>norm(x.item)===norm(a.item)); if(i<0)return; r={...queue.splice(i,1)[0],level:0,next:date,history:[]}; rows.push(r)}
  const due=r.next<=date, I=[1,1,3,7,14,30,60,90]; let n=null;
  if(a.result==='right'){if(due){r.level=Math.min(r.level+1,7);n=I[r.level]}} else if(a.result==='unsure'){r.level=Math.max(r.level-1,0);n=2} else {r.level=Math.max(r.level-2,0);n=1}
  if(n!==null)r.next=plus(date,n); r.history=[...r.history,[date,a.result,'app',a.mode]].slice(-20);
}
const state=r=>{const h=(r.history||[]).slice(-5).map(x=>x[1]);if(!h.length)return'new';const w=h.filter(x=>x==='wrong').length;if(r.level<=2&&(h.at(-1)==='wrong'||w>=3))return'not clear';if(h.at(-1)!=='right'||w)return'struggling';return r.level>=5?'mastered':'getting there'};
const NEED={'not clear':1,struggling:.8,new:.6,'getting there':.4,mastered:.1}, SCORE={'not clear':0,new:0,struggling:25,'getting there':60,mastered:100};
// Rounds he left half done. They live in his repository, so any device can continue them.
const PAUSE='00-System/app-paused.json'; let paused=store.get('paused',{at:0,list:[]}), sending=Promise.resolve();
function setPaused(list,send){if(demo){paused={at:0,list};return}paused={at:Date.now(),list:list.slice(0,4)};store.set('paused',paused);if(send)syncPaused()}
function syncPaused(){return sending=sending.then(async()=>{
  if(demo||!cfg||!paused.at||paused.at===store.get('pausedAt',0))return; const now=paused; let sha;
  try{sha=(await (await gh(PAUSE,{accept:'application/vnd.github+json'})).json()).sha}catch(e){if(e.status!==404)throw e}
  await gh(PAUSE,{method:'PUT',accept:'application/vnd.github+json',body:JSON.stringify({message:'App: rounds to continue',content:b64(now),branch:'main',...(sha?{sha}:{})})});store.set('pausedAt',now.at);
}).catch(()=>{})} // without connection it stays on this device and goes later
const b64=o=>{let s='';for(const b of new TextEncoder().encode(JSON.stringify(o)))s+=String.fromCharCode(b);return btoa(s)};
async function push(){ // sends every round that is still on this device
  for(const u of [...unsaved]){
    const body=JSON.stringify({message:'App round',content:b64(u.data),branch:'main'});
    try{await gh('00-System/app-inbox/'+u.name,{method:'PUT',body,accept:'application/vnd.github+json'})}
    catch(e){if(e.status!==422)throw e} // 422: that file already exists, so it was saved
    unsaved=unsaved.filter(x=>x!==u); store.set('unsaved',unsaved);
  }
}
function keep(data){if(demo)return;if(ai&&gemini.asked())data.usage=usageNow();if(Object.keys(seenOut).length){data.seen={...data.seen,...seenOut};seenOut={};store.del('seenOut')}const n=new Date().toISOString().replace(/\D/g,'').slice(0,17)+'-'+Math.random().toString(36).slice(2,6);unsaved.push({name:n+'.json',data});store.set('unsaved',unsaved)}

