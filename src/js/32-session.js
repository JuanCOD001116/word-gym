/* ---------- a session made by him: which skills, with which words, how hard and how long ----------
   It is all code. It costs no questions, except what each activity needs. */
const SKILLS=[['words','cards','Words'],['grammar','branch','Grammar'],['sentences','wrench','Fix sentences'],['listening','ear','Listening'],['reading','book','Reading'],['speaking','chat','Speaking'],['writing','pen','Writing'],['sounds','sound','Pronunciation']];
const SOURCES=[['all','Everything'],['notes','My notes'],['hard','Hard ones'],['new','New ones'],['saved','What I saved']], HOW=[[-1,'Easier'],[0,'My level'],[1,'Harder']], MINUTES=[10,20,30,45,60];
const SPEC0={skills:['words','grammar','listening'],src:'all',shelves:[],push:0,min:20};
let spec={...SPEC0,...store.get('spec',{})};
const savedItems=()=>new Set([...kept.flatMap(k=>k.pieces||[]),...[...rows,...queue].filter(r=>r.seen_in||r.source==='01-Inbox/Words-to-learn.md'||/Words-to-learn|app/.test(r.source||'')).map(r=>r.item)].map(norm));
function filterOf(s){ // which of his items are in the session
  if(s.src==='notes'){const l=s.shelves.length?s.shelves.map(shelfById).filter(Boolean):shelves;return r=>l.some(x=>onShelf(r,x))}
  if(s.src==='hard')return r=>['not clear','struggling'].includes(state(r)); if(s.src==='new')return r=>!r.history?.length;
  if(s.src==='saved'){const mine=savedItems();return r=>mine.has(norm(r.item))}
  return ()=>true;
}
const isLab=r=>GRAM(r)&&r.type!=='concept'||r.type==='connector';
/** The list of activities. Each one says what it is, how long it takes and what it needs. */
function planSession(s){
  const f=filterOf(s), pool=[...rows,...queue].filter(r=>!held(r)&&f(r)), has=g=>pool.filter(g).length, own=s.src!=='all', voice=ai||demo, L=[];
  const words=s.skills.includes('grammar')?r=>f(r)&&!isLab(r):f, kinds={
    words:()=>has(words)?{k:'words',t:'Words in new sentences',m:5}:null,
    grammar:()=>has(r=>isLab(r)&&exs(r).length)?{k:'grammar',t:'Grammar and structures',m:6}:null,
    sentences:()=>({k:'sentences',t:'Fix the sentences',m:4}),
    listening:n=>!canSpeak&&!listens.length?null:own&&has(typable)||n%2?(canSpeak?{k:'dictation',t:'Listen and write',m:5}:null):{k:'audio',t:'IELTS listening',m:6},
    reading:n=>own&&voice&&!allResting()&&has(()=>true)>2&&n%2===0?{k:'mytext',t:'A text with these words',m:7}:{k:'text',t:'IELTS reading',m:15},
    speaking:n=>own&&has(typable)>1||n%2===0?{k:'talk',t:'Talk with these words',m:4}:{k:'talk-p2',t:'Speaking, your weakest part',m:6},
    writing:()=>({k:'desk',t:'One good paragraph',m:12}),
    sounds:()=>canSpeak&&lab1.pairs.length?{k:'sounds',t:'Sounds, stress and linking',m:4}:null,
  };
  if(!own){ // from everything: the time goes where he needs it
    const M=weakMap().filter(x=>s.skills.includes(x.area)), top=Math.max(1,Math.round(s.min/25),s.skills.length<3?6:0), l=Agent.spread(M,s.min,(a,n)=>n>=(['reading','writing'].includes(a)?Math.max(1,s.min/30|0):top)?null:kinds[a](n));
    return l.map((a,i)=>{const same=l.slice(0,i).filter(x=>x.k===a.k).length;return{...a,t:same?`${a.t}, round ${same+1}`:a.t,skill:a.area}});
  }
  const order=weakMap().map(x=>x.area), skills=[...s.skills].sort((a,b)=>order.indexOf(a)-order.indexOf(b));
  let left=s.min;for(let n=0;n<8&&left>0;n++){let more=false;
    for(const k of skills){const a=kinds[k](n);if(!a||n&&a.m>left||n&&['reading','writing'].includes(k))continue;const same=L.filter(x=>x.k===a.k).length;L.push({...a,t:same?`${a.t}, round ${same+1}`:a.t,skill:k});left-=a.m;more=true;if(n&&left<=0)break}
    if(!more)break}
  return L;
}
const minutesOf=l=>l.reduce((a,x)=>a+x.m,0);

/* ---------- the builder, in Practise ---------- */
function builderHTML(){
  const pill=(k,v,t,on)=>`<button type="button" data-${k}="${v}" aria-pressed="${on}">${t}</button>`, all=spec.skills.length===SKILLS.length;
  return `<section class="build"><h2>Build your session</h2><h3>Skills</h3><div class="pills wrap">${SKILLS.map(([k,i,t])=>pill('sk',k,icon(i)+t,spec.skills.includes(k))).join('')}<button type="button" data-mix="1" aria-pressed="${all}">${icon('spark')}Mix it all</button></div>
  <h3>With</h3><div class="pills wrap">${SOURCES.map(([k,t])=>pill('src',k,t,spec.src===k)).join('')}</div>
  ${spec.src==='notes'?`<div class="shelf">${shelves.length?shelfGroups().map(g=>{const l=shelves.filter(s=>s.group===g), on=l.filter(s=>spec.shelves.includes(s.id)).length;return `<details data-g="${esc(g)}" ${openG.has(g)?'open':''}><summary>${esc(g)}${on?` <b>${on}</b>`:''}</summary><div class="pills wrap">${pill('grp',esc(g),'All of it',on===l.length)}${l.map(s=>pill('sh',esc(s.id),`${esc(s.title)} <small>${shelfWords(s).length||''}</small>`,spec.shelves.includes(s.id))).join('')}</div></details>`}).join(''):'<p class="soft">Your notes are not here yet. Try in a minute.</p>'}<p class="soft small">${spec.shelves.length?`${spec.shelves.length} ${spec.shelves.length===1?'section':'sections'} chosen. <button type="button" class="link" id="sh0">Clear</button>`:'Nothing chosen: all your notes, mixed.'}</p></div>`:''}
  <h3>Level</h3><div class="pills wrap">${HOW.map(([k,t])=>pill('push',k,t,spec.push===k)).join('')}</div><h3>Time</h3><div class="pills wrap">${MINUTES.map(m=>pill('min',m,m+' min',spec.min===m)).join('')}</div><div id="bd">${builderEnd()}</div></section>`;
}
const openG=new Set();
function builderEnd(){
  const l=spec.skills.length?planSession(spec):[], old=session();
  return `<button class="go" id="b1" ${l.length?'':'disabled'}>${l.length?`Start: ${l.length} ${l.length===1?'part':'parts'}, about ${minutesOf(l)} min`:spec.skills.length?'There is nothing here with these options':'Choose at least one skill'}</button>${l.length?`<p class="soft small">${l.map(x=>x.t).join(', ').replace(/, ([^,]*)$/,', then $1')}.</p>`:''}${old?'<button id="b2" class="wide1">Continue my last session</button>':''}`;
}
function builderEvents(){
  const box=$('.build');if(!box)return; const again=()=>{store.set('spec',spec);const y=scrollY;box.outerHTML=builderHTML();builderEvents();scrollTo(0,y)}, on=(k,f)=>box.querySelectorAll(`[data-${k}]`).forEach(b=>b.onclick=()=>{f(b.getAttribute('data-'+k));again()}), flip=(l,x)=>l.includes(x)?l.filter(y=>y!==x):[...l,x];
  on('sk',k=>spec.skills=SKILLS.map(x=>x[0]).filter(x=>flip(spec.skills,k).includes(x)));on('mix',()=>spec.skills=spec.skills.length===SKILLS.length?['words']:SKILLS.map(x=>x[0]));on('src',k=>spec.src=k);on('push',k=>spec.push=+k);on('min',k=>spec.min=+k);on('sh',k=>spec.shelves=flip(spec.shelves,k));
  on('grp',g=>{const l=shelves.filter(s=>s.group===g).map(s=>s.id), full=l.every(x=>spec.shelves.includes(x));spec.shelves=full?spec.shelves.filter(x=>!l.includes(x)):[...new Set([...spec.shelves,...l])]});
  box.querySelectorAll('[data-g]').forEach(d=>d.ontoggle=()=>d.open?openG.add(d.dataset.g):openG.delete(d.dataset.g));if($('#sh0'))$('#sh0').onclick=()=>{spec.shelves=[];again()};
  if($('#b1'))$('#b1').onclick=()=>newSession(spec);if($('#b2'))$('#b2').onclick=()=>home(null,'','session');
}

/* ---------- the session, step by step ---------- */
const session=()=>{const s=demo?demoSession:store.get('session',null);return s&&s.date===today()&&s.steps.some(x=>!x.done)?s:null};
let demoSession=null, flow=null; // flow: the session or the exam that is open now, and which part
const keepSession=s=>demo?demoSession=s:store.set('session',s);
function newSession(s){const steps=planSession(s);if(!steps.length)return home('There is nothing to practise with these options yet.','fb mid','practise');keepSession({date:today(),spec:{...s},steps});home(null,'','session');scrollTo(0,0)}
function sessionTab(){
  const s=(demo?demoSession:store.get('session',null));if(!s)return practiseTab({weak:0});const now=s.steps.findIndex(x=>!x.done), from=s.spec.src==='notes'?(s.spec.shelves.length?s.spec.shelves.map(id=>shelfById(id)?.title).filter(Boolean).join(', '):'All my notes'):SOURCES.find(([k])=>k===s.spec.src)[1];
  return `${backTo}<h2 style="margin-top:10px">Your session</h2><p class="soft">${esc(from)}. ${s.spec.push?HOW.find(([k])=>k===s.spec.push)[1]:'At your level'}.</p>
  <ol class="path">${s.steps.map((x,i)=>`<li class="${x.done?'done':i===now?'now':''}"><span class="dot">${icon(x.done?'check':SKILLS.find(([k])=>k===x.skill)[1])}</span><button data-step="${i}"><b>${esc(x.t)}</b><small>${x.done?esc(x.done===true?'Done':x.done):`${x.m} min`}</small></button></li>`).join('')}</ol>
  ${now<0?`<div class="end">${kilo('cheer')}<h2>Session finished</h2><p>${s.steps.length} ${s.steps.length===1?'part':'parts'}. What you failed comes back in the next days by itself.</p></div><button class="go" data-m="coach">Talk about it with the coach</button><button data-go="practise" class="wide1">Build another one</button>`:`<button data-end="1" class="wide1">Leave this session</button>`}`;
}
function runStep(i){
  const s=demo?demoSession:store.get('session',null), x=s.steps[i], f=filterOf(s.spec), push1=s.spec.push, set=(title,g,n,kinds,more)=>start('set',{title,f:r=>f(r)&&g(r),n,kinds,more},push1);flow={type:'session',i};
  if(x.k==='words')return set('My session: words',s.spec.skills.includes('grammar')?r=>!isLab(r):()=>true,10,null);
  if(x.k==='grammar')return set('My session: grammar',r=>isLab(r)&&exs(r).length>0,9,['order','turn','pick','why','gap','verbs','use']);
  if(x.k==='sentences')return set('My session: sentences',()=>false,0,null,[{n:7}]);
  if(x.k==='dictation')return set('My session: listen and write',typable,5,['listen'],[{n:4,kind:'dictate'}]);
  if(x.k==='audio'){const t=nextEar()||pick1(listens);return t?listening(t,'session'):home('The listenings are not here yet. Try in a minute.','fb mid','session')}
  if(x.k==='text'){const t=nextText()||pick1(texts);return t?reading(t,'session'):home('The texts are not here yet. Try in a minute.','fb mid','session')}
  if(x.k==='sounds')return trainBest('sounds');
  const pool=[...rows,...queue].filter(f);
  if(x.k==='mytext')return myText(mix(rank(pool.map(r=>({...r,next:r.next||today(),level:r.level||0,history:r.history||[]})))).slice(0,9),7+push1*.5);
  const some=mix(rank(pool.filter(r=>r.history?.length&&typable(r)))).slice(0,4), four=some.length>1?some:mix(pool.filter(typable)).slice(0,4);
  if(x.k==='talk')return speaking('words','session',four); if(x.k==='talk-p2')return speaking({'part 1':'p1','part 3':'p3'}[weakPart(areaOf('speaking'))?.sub]||'p2','session');
  if(x.k==='desk')return desk('para',null,'session',s.spec.src==='all'?[]:mix(pool.filter(r=>r.type!=='concept')).slice(0,5));
}
/** A part is finished: the session or the exam writes it down. */
function flowDone(note){
  if(!flow)return;if(flow.type==='session'){const s=demo?demoSession:store.get('session',null);if(s?.steps[flow.i]){s.steps[flow.i].done=note||true;keepSession(s)}}
}
const flowNext=()=>flow?.type==='session'?{m:'session',t:'back to my session'}:null;
async function myText(items,level){ // the writer makes the text and the reviewer solves it, before he sees it
  const me=page('Your text',()=>home(null,'','session'));app.innerHTML=thinking('Writing a text for you',`With ${items.slice(0,3).map(r=>`<b>${esc(r.item)}</b>`).join(', ')} and more. A second reader answers the questions first, to be sure that they are fair. Less than a minute.`);
  try{const t=demo?await new Promise(r=>setTimeout(()=>r(SAMPLE_MINE),900)):await team.composeText({targets:items,level,id:'mine-'+Date.now().toString(36)});if(R===me)reading(t,'session')}
  catch(e){console.error(e);if(R!==me)return;app.innerHTML=`<div class="end">${kilo('oops')}<h2>The text did not come out well</h2><p>${whyAI(e)}</p></div><button class="go" id="r1">Try again</button><button id="r2" class="wide1">Read an IELTS text instead</button>`;$('#r1').onclick=()=>myText(items,level);$('#r2').onclick=()=>{const t=texts.filter(t=>!readDone(t))[0]||pick1(texts);t?reading(t,'session'):home(null,'','session')}}
}
