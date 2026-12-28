/* ---------- his mistakes, counted: by kind, by rule and by exercise. All of it is arithmetic, so it is always exact ---------- */
let wrote=[]; // what he wrote in the app and with his tutor: writing.jsonl, plus the rounds that GitHub has not added yet
const EXERCISE={fix:'Fix the sentence',verbs:'Fix the sentence',dictate:'Dictation',order:'Put in order',gap:'Fill the gap',turn:'Say it another way',use:'Your own sentence',recall:'Remember the word',listen:'Write what you hear'};
const whereOf=x=>x.where==='app writing'?'Writing desk':x.where==='app speaking'?'Speaking':x.where==='app coach'?'Talking to the coach':x.where==='app'||!x.where?x.exercise||(nw(x.text||'')>3?'Whole sentences':'Short answers'):'With your tutor';
/** @returns {{from, texts, clean, mistakes, kinds: [{kind, times, rules: [{rule, times, examples}]}], exercises}} */
function countMistakes({days=7,exercise='',kind=''}={}){
  const from=plus(today(),1-days), has=(a,b)=>low(a||'').includes(low(b)), l=wrote.filter(x=>x.date>=from&&(!exercise||has(whereOf(x),exercise))), K={}, X={};let n=0;
  for(const x of l){const w=X[whereOf(x)]??={texts:0,mistakes:0};w.texts++;
    for(const e of x.errors||[]){if(kind&&!has(e.kind,kind)&&!has(e.rule,kind))continue;n++;w.mistakes++;const k=K[e.kind]??={kind:e.kind,times:0,R:{}};k.times++;const name=e.rule.replace(/^spelling: .*/i,'spelling').replace(/^verb or word form: .*/i,'form of the word'), r=k.R[low(name)]??={name,times:0,examples:[]};r.times++;r.examples.push({wrote:e.wrong,right:e.right,date:x.date})}}
  const sort=a=>a.sort((x,y)=>y.times-x.times);
  return {from,texts:l.length,clean:l.filter(x=>!(x.errors||[]).length).length,mistakes:n,kinds:sort(Object.values(K).map(({kind,times,R})=>({kind,times,rules:sort(Object.values(R).map(r=>({rule:r.name,times:r.times,examples:r.examples.slice(-3).reverse()})))}))),exercises:Object.entries(X).map(([exercise,x])=>({exercise,...x})).sort((a,b)=>b.mistakes-a.mistakes)};
}
/** The exercises of fixing a sentence, with how many he did well: they are in the sessions. */
const fixedWell=days=>{const l=marks.filter(m=>m.date>=plus(today(),1-days)&&(m.skill==='use of English'&&/capitals and punctuation/.test(m.topic||'')||m.sentences));return{right:l.reduce((a,m)=>a+(m.correct||0),0),total:l.reduce((a,m)=>a+(m.total||0),0)}};
let mDays=7;
function mistakesTab(){
  const c=countMistakes({days:mDays}), f=fixedWell(mDays), top=c.kinds[0]?.times||1;
  return `<button data-go="progress" class="back1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7"/></svg>Progress</button><h2 style="margin-top:10px">Your mistakes, counted</h2><div class="pills">${[[1,'Today'],[7,'7 days'],[30,'30 days']].map(([d,t])=>`<button data-days="${d}" aria-pressed="${mDays===d}">${t}</button>`).join('')}</div>
  ${c.mistakes?`<div class="nums"><div><b>${c.mistakes}</b>${c.mistakes===1?'mistake':'mistakes'}</div><div><b>${c.kinds.length}</b>${c.kinds.length===1?'kind':'kinds'}</div>${f.total?`<div><b>${f.right}/${f.total}</b>sentences fixed</div>`:`<div><b>${c.texts}</b>texts looked at</div>`}</div>
  <div class="kinds">${c.kinds.map((k,i)=>`<details ${i<1?'open':''}><summary><span>${esc(cap(k.kind))}</span><b>${k.times}</b><i style="width:${k.times/top*100}%"></i></summary>${k.rules.map(r=>`<div class="cs"><h3>${esc(cap(r.rule))} (${r.times})</h3><ul class="alts why">${r.examples.map(e=>`<li><s>${esc(e.wrote)}</s> <b>${esc(e.right)}</b></li>`).join('')}</ul></div>`).join('')}</details>`).join('')}</div>
  <h2>Where they happen</h2><div class="tb"><table><tr><th>Exercise</th><th>Texts</th><th>Mistakes</th></tr>${c.exercises.map(x=>`<tr><td>${esc(x.exercise)}</td><td>${x.texts}</td><td>${x.mistakes}</td></tr>`).join('')}</table></div>
  <button class="go" data-m="write" style="margin-top:16px">Train them in the Repair shop</button><button class="wide1" data-askc="1">Ask the coach why</button>`:`<p class="soft">No mistakes in this time. Write something: the Repair shop, a dictation or the writing desk.</p><button class="go" data-m="write">Repair shop</button>`}`;
}
function mistakesEvents(){
  app.querySelectorAll('[data-days]').forEach(b=>b.onclick=()=>{mDays=+b.dataset.days;home(null,'','mistakes')});
  if($('[data-askc]'))$('[data-askc]').onclick=()=>coachPage(`Count my mistakes of the last ${mDays===1?'day':mDays+' days'} and tell me why the most common one happens.`);
}
