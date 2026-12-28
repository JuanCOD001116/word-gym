/* ---------- screens ---------- */
// What was decided since the last time he looked, with the reason: that is where he learns.
const unread=()=>{const seen=store.get('read',[]);return judged.filter(d=>!seen.includes(d.id)&&plus(d.decided,7)>=today())};
const VERDICT={right:'It was right','right idea, other form':'Right word, wrong form','right idea, other grammar':'Right idea, different grammar','not right':'It was not right',gone:'That word is gone'};
function news(){
  const l=demo?[]:unread(), w=demo?[]:pend;
  return (l.length?`<section class="pause"><h2 style="margin:0 0 6px">Decided for you (${l.length})</h2><ul class="alts">${l.map(d=>`<li><b>${esc(d.typed)}</b>${d.verdict==='not right'?'':lv(d.cefr)} for <b>${esc(d.item)}</b><br>${VERDICT[d.verdict]||''}${/form/.test(d.verdict)&&d.form?`: <b>${esc(d.form)}</b>`:''}. ${esc(d.note)}</li>`).join('')}</ul><button id="rd" class="go">Got it</button></section>`:'')
    +(w.length?`<details><summary>${w.length} ${w.length===1?'answer waits':'answers wait'} for a decision</summary><ul class="alts">${w.map(p=>`<li><b>${esc(p.typed)}</b> for <b>${esc(p.item)}</b><br><span class="soft">${p.tutor?'For your tutor, in Antigravity.':'For the morning review, or your tutor before that.'}</span></li>`).join('')}</ul></details>`:'');
}
// GitHub can be hours late with its morning task. If something should be decided already, opening the app wakes it up.
const colombia=()=>+new Intl.DateTimeFormat('en-GB',{timeZone:'America/Bogota',hour:'2-digit',hour12:false}).format(new Date());
function wake(){
  if(demo||colombia()<9||store.get('woke','')===today()||!pend.some(p=>!p.tutor&&p.date<today()))return;
  store.set('woke',today());keep({date:today(),round:'morning review',answers:[]});push().catch(()=>{});
}
const readDone=t=>Object.values(did).some(s=>s.has('IELTS '+t.id)||s.has('Sunday reading '+t.id)||[...s].some(n=>/^Full \S+ r\d /.test(n)&&n.endsWith(' '+t.id)));
// The steps of today. Listening is where he can win most, so it comes almost every day. The tutor is always an extra.
const TUTOR=['weekly-review','journal','speaking part 3','fix-my-mistakes','journal','listening part 1: times, prices and spelling','ielts-exam'];
const weekday=()=>new Date(today()+'T12:00:00Z').getUTCDay();
function path(){
  const n=due().filter(r=>r.history.length).length, weak=rows.filter(r=>r.history.length&&!held(r)&&['not clear','struggling'].includes(state(r))).length, d=did[today()]||new Set(), has=re=>[...d].some(x=>re.test(x)), day=weekday(), voice=ai||demo;
  const learn=d.has('words explained')||saved.length?{m:'learn',t:'Learn what you saved',s:`${saved.length} to explain. 1 min each`,i:'spark',done1:!saved.length}:null;
  const words=d.has('Hard ones')||weak&&!d.has('New words')?{m:'weak',t:'Hard ones',s:`${weak} to train. 5 min`,i:'bell'}:{m:'new',t:'New words',s:'Six more. 5 min',i:'plus'};
  const hear={m:'hear',t:'IELTS listening',s:'One audio, one time. 6 min',i:'ear',done1:has(/^(Listening |Sunday listening |Sunday talk )/)}, numbers1={m:'numbers',t:'Numbers and names',s:'Times, prices, spelling. 4 min',i:'ear'}, write={m:'write',t:'Repair shop',s:'Verbs, spelling, punctuation. 5 min',i:'wrench'}, lab={m:'lab',t:'Grammar lab',s:'Inversion, conditionals, connectors. 6 min',i:'branch'};
  const talk=(k,s)=>voice?{m:'talk-'+k,t:'Speaking',s,i:'chat',done1:has(/speaking|^Talk with|^Explain/i)}:lab;
  const third=[{m:'weekly',t:'Sunday exam',s:'A bit of each skill. One hour, in parts',i:'exam',done1:sundayDone()},hear,numbers1,hear,numbers1,hear,canSpeak?{m:'listen',t:'Listen and write',s:'Whole sentences. 5 min',i:'ear'}:write][day];
  const fourth=[null,talk('p2','Two minutes, one topic. 6 min'),{m:'ielts',t:'IELTS reading',s:'One text, no help. 15 min',i:'book',done1:has(/^(IELTS|Sunday reading) /)},lab,talk('words','Talk with four of your words. 4 min'),voice?{m:'desk',t:'Writing desk',s:'One good paragraph. 12 min',i:'pen',done1:has(/^(Writing|Sunday writing)/)}:write,write][day];
  return [{m:'today',t:"Today's round",s:(n?`${n} due, plus something new`:'Something new for you')+'. 6 min',i:'sun'},learn,learn&&day!==0?null:words,third,fourth].filter(Boolean).map(x=>({...x,done:x.done1??d.has(x.t)}));
}
let tab='today'; const TABS=[['today','Today','sun'],['practise','Practise','bell'],['exam','Exam','exam'],['words','Words','cards'],['progress','Progress','bars']];
const STATE={mastered:['s-mastered','Mastered'],'getting there':['s-getting','Getting there'],struggling:['s-hard','Hard'],'not clear':['s-hard','Hard'],new:['','New']};
const MODES1=[['new','plus','New words',()=>`${queue.length} waiting`],['weak','bell','Hard ones',w=>`${w} to train`],['listen','sound','Listen and write',()=>'Different voices'],['check','ask','What do I know?',()=>'Finds your level'],['lab','branch','Grammar lab',()=>'Structures and connectors'],['write','wrench','Repair shop',()=>'Verbs, spelling, commas']];
function greeting(S,steps){ // what Kilo says: short, true and without guilt
  const left=NEED_N-S.a, news1=unread().length, done=steps.every(x=>x.done), gapDays=Object.keys(work).filter(d=>d<today()).sort().at(-1);
  if(done)return['cheer','Your path is done.','That is a full day. Rest is training too.'];
  if(S.done)return['cheer','Today counts.',`${S.n} ${S.n===1?'day':'days'} in a row. The rest of the path is extra weight.`];
  if(news1)return['think',`I have news about ${news1} ${news1===1?'answer':'answers'}.`,'Have a look below.'];
  if(S.a||S.m)return['happy',`${left} more ${left===1?'answer':'answers'} and today is yours.`,`Or ${NEED_M-S.m} more minutes, here or with your tutor.`];
  if(gapDays&&gapDays<plus(today(),-2))return['happy','Good to see you.','We start light: ten answers are enough.'];
  return['happy','Ready to lift?','Ten answers or 15 minutes, and today counts.'];
}
function home(note,look='err',go){
  outside(); if(go)tab=go;if(!['session','full'].includes(go))flow=null; else if(note!==undefined&&note!==null)tab='today'; document.body.classList.add('home');document.body.classList.remove('setup');
  $('#nav').hidden=false;$('#nav div').innerHTML=TABS.map(([k,t,i])=>`<button data-tab="${k}" ${tab===k||k===(['weekly','full'].includes(tab)?'exam':tab==='mistakes'?'progress':'practise')&&!TABS.some(x=>x[0]===tab)?'aria-current="page"':''}>${icon(i)}${t}</button>`).join('');
  $('#nav').querySelectorAll('button').forEach(b=>b.onclick=()=>{home(null,'',b.dataset.tab);scrollTo(0,0)});
  const c=s=>rows.filter(r=>state(r)===s).length, weak=c('not clear')+c('struggling'), S=streak(), K=total(), L=level(K);
  const strip=`<div class="strip"><button class="chip fire ${S.done?'lit':''}" data-go="progress" aria-label="Streak: ${S.n} days">${icon('flame')}${S.n}</button><button class="chip" data-go="progress" aria-label="Level ${L}, ${kg(K)}">${icon('weight')}${L}</button><button class="chip coach" data-m="coach">${icon('chat')}Coach</button><button id="gear" aria-label="Settings">${icon('gear')}</button></div>${note?`<p class="${look}">${esc(note)}</p>`:''}`;
  app.innerHTML=strip+({sounds:soundsTab,mistakes:mistakesTab,exam:examTab,full:fullTab,session:sessionTab,today:todayTab,practise:practiseTab,ielts:ieltsTab,listening:listeningTab,speaking:speakingTab,writing:writingTab,weekly:weeklyTab,words:wordsTab,progress:progressTab})[tab]({c,weak,S,K,L});
  $('#gear').onclick=()=>setup(); app.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{home(null,'',b.dataset.go);scrollTo(0,0)});
  app.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>start(b.dataset.m));app.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>topicSheet(b.dataset.t));app.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>reading(texts.find(t=>t.id===b.dataset.r)));
  app.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>resume(paused.list[b.dataset.c]));app.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>resume(paused.list[b.dataset.b],true));app.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{setPaused(paused.list.filter((_,i)=>i!=b.dataset.x),true);home()});
  if($('#rd'))$('#rd').onclick=()=>{store.set('read',[...store.get('read',[]),...unread().map(d=>d.id)].slice(-120));home()};
  if($('#tutor'))$('#tutor').onclick=async e=>{const b=e.currentTarget.querySelector('small'),t=e.currentTarget.dataset.copy;try{await navigator.clipboard.writeText(t);b.textContent='Copied. Paste it in Antigravity.'}catch{b.textContent=`Write in Antigravity: ${t}`}};
  app.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>listening(listens.find(t=>t.id===b.dataset.l)));app.querySelectorAll('[data-talk]').forEach(b=>b.onclick=()=>start('talk-'+b.dataset.talk));app.querySelectorAll('[data-desk]').forEach(b=>b.onclick=()=>prompts.task2.length?desk(b.dataset.desk):0);app.querySelectorAll('[data-sun]').forEach(b=>b.onclick=()=>sundayPart(b.dataset.sun));
  if($('#gf'))$('#gf').onsubmit=e=>{e.preventDefault();const d={date:today(),round:'exam date',answers:[],goal:{exam:$('#gd').value,sure:$('#gs').checked,band:goal?.band||7}};if(!d.goal.exam)return;if(!demo){keep(d);push().catch(()=>{})}absorb(d);home(null,'','progress')};
  if($('[data-act1]'))$('[data-act1]').onclick=()=>begin1(plan.pick.activity,plan.pick.topic);
  app.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;home(null,'','practise')});app.querySelectorAll('[data-shelf]').forEach(b=>b.onclick=()=>shelfSheet(b.dataset.shelf));
  app.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>runStep(+b.dataset.step));if($('[data-end]'))$('[data-end]').onclick=()=>{keepSession(null);home(null,'','practise')};
  app.querySelectorAll('[data-w0]').forEach(b=>b.onclick=()=>card1(find(b.dataset.w0)));
  builderEvents();examEvents();mistakesEvents();app.querySelectorAll('[data-lab]').forEach(b=>b.onclick=()=>soundsRound(b.dataset.lab));if($('[data-plan1]'))$('[data-plan1]').onclick=()=>prompts.task2.length&&essayPlan();reminderCardEvents();if(tab==='words')wordEvents();
}
function todayTab({S}){
  const steps=path(), now=steps.findIndex(x=>!x.done), [mood,big,small]=greeting(S,steps), part=S.done?100:Math.max(S.a/NEED_N,S.m/NEED_M)*100;
  return `<section class="hero">${scene()}${kilo(mood)}<div class="talk"><b>${big}</b><span>${small}</span><div class="meter" role="img" aria-label="Goal of today: ${Math.round(part)}%"><i style="width:${part}%"></i></div></div></section>
  ${demo?'<p class="soft small">Demo with sample words. Nothing is saved.</p>':''}${daysLeft()>0?`<button class="days" data-go="progress"><b>${daysLeft()}</b> ${daysLeft()===1?'day':'days'} to your IELTS${goal.sure?'':', more or less'}</button>`:''}${coachCard()}${pausedCards()}${news()}${session()?`<section class="pause"><p><b>Your session is waiting</b><br><span class="soft">${session().steps.filter(x=>x.done).length} of ${session().steps.length} parts done</span></p><button class="go" data-go="session" style="margin-top:12px">Continue</button></section>`:''}${reminderCard()}
  <h2>Your path today</h2><ol class="path">${steps.map((x,i)=>`<li class="${x.done?'done':i===now?'now':''}"><span class="dot">${icon(x.done?'check':x.i)}</span><button data-m="${x.m}"><b>${esc(x.t)}</b><small>${x.done?'Done. You can repeat it.':esc(x.s)}</small></button></li>`).join('')}</ol>
  <p class="soft small">Only 15 minutes? Do the first two. With an hour, do them all.</p>${todayWords()}${demo?'':`<button id="tutor" class="tutor1" data-copy="${esc(TUTOR[weekday()])}">${icon('chat',1)}<span><b>Extra: talk to your tutor</b><small>Copy "${esc(TUTOR[weekday()])}" for Antigravity</small></span></button>`}`;
}
const pausedCards=()=>paused.list.map((p,i)=>`<section class="pause"><header><p><b>${esc(p.title)}</b><br><span class="soft">${p.i?`You stopped at ${p.answers.filter(a=>!a.bonus).length} of ${p.total}`:'Ready to start from the beginning'}</span></p><button data-x="${i}" aria-label="Remove ${esc(p.title)} from the list">×</button></header><div class="${p.i?'row':''}" ${p.i?'':'style="margin-top:12px"'}>${p.i?`<button class="go" data-c="${i}">Continue</button><button data-b="${i}">Start again</button>`:`<button class="go" data-b="${i}">Start</button>`}</div></section>`).join('');
const todayWords=()=>{const l=rank(due()).slice(0,24);return l.length?`<details><summary>The words of today (${due().length})</summary><p class="soft small">These are the ones that come back today. Press one to see it before the round.</p><div class="list">${l.map(r=>`<button data-w0="${esc(r.item)}"><i class="${STATE[state(r)][0]}"></i><b>${esc(r.item)}</b><small>${esc(r.meaning)}</small></button>`).join('')}</div></details>`:''};
const count1=(n,w)=>n?`${n} new ${n===1?w:w+'s'}`:'All done. More are coming';
let view='build'; const VIEWS=[['build','Session'],['skills','Skills'],['notes','Notes'],['topics','Topics']];
function practiseTab({weak}){
  const T={};for(const r of rows)(T[r.topic||'other']??={s:[],w:0}).s.push(r);for(const r of queue)(T[r.topic||'other']??={s:[],w:0}).w++;
  const tl=Object.entries(T).map(([t,v])=>({t,n:v.s.length,w:v.w,m:v.s.length?Math.round(v.s.reduce((a,r)=>a+SCORE[state(r)],0)/v.s.length):0})).sort((a,b)=>(b.n>0)-(a.n>0)||a.m-b.m||b.w-a.w);
  const row=x=>`<button class="tp" data-t="${slug(x.t)}">${topicIcon(x.t)}<div><span>${esc(x.t[0].toUpperCase()+x.t.slice(1))}${x.n?plates4(topicLevel(x.t)):'<em>New</em>'}</span><small>${x.n?`${LEVELS4[topicLevel(x.t)-1]}. ${x.n} seen, ${x.w} waiting`:`${x.w} to discover`}</small></div></button>`;
  const views=`<div class="pills" role="group" aria-label="What to practise">${VIEWS.map(([k,t])=>`<button data-view="${k}" aria-pressed="${view===k}">${t}</button>`).join('')}</div>`;
  if(view==='build')return views+builderHTML();
  if(view==='notes')return `${views}<p>The sections of your notebooks, your classes and your tests. Open one to read it or to practise only that.</p>${shelves.length?notesList():'<p class="soft">Your notes are not here yet. Try in a minute.</p>'}`;
  const skill=[['listening','ear','Listening',count1(listens.filter(t=>!heardDone(t)).length,'audio')],['speaking','chat','Speaking','Your voice, corrected'],['ielts','book','Reading',count1(texts.filter(t=>!readDone(t)).length,'text')],['writing','pen','Writing','With the four bands'],['sounds','sound','Pronunciation','Sounds, stress and linking']];
  if(view==='skills')return `${views}<h2 style="margin-top:10px">The four skills</h2><div class="modes">${skill.map(([k,i,t,s])=>`<button data-go="${k}">${icon(i,1)}<span><b>${t}</b><small>${s}</small></span></button>`).join('')}</div><h2>Words and grammar</h2><div class="modes">${MODES1.map(([m,i,t,f])=>`<button data-m="${m}" ${m==='listen'&&!canSpeak?'disabled':''}>${icon(i,1)}<span><b>${t}</b><small>${f(weak)}</small></span></button>`).join('')}<button data-m="fresh" class="wide">${icon('spark',1)}<span><b>Fresh round</b><small>Gemini writes new exercises for your hard words</small></span></button></div>`;
  const LS=Object.values(guides).filter(g=>g.level);
  return `${views}${LS.length?`<h2 style="margin-top:10px">Lessons</h2><p class="soft small">Short and clear: how it works, with examples, and then practice.</p><div class="topics">${LS.map(g=>`<button class="tp" data-t="${slug(g.guide)}">${icon('book',1)}<div><span>${esc(cap(g.guide))}<em>${g.level}</em></span><small>${esc(g.intro.slice(0,70))}${g.intro.length>70?'…':''}</small></div></button>`).join('')}</div>`:''}<h2>Topics, weakest first</h2><p class="soft small">Each topic has four levels. It goes up when you do well, and down when it is too hard.</p><div class="topics">${tl.slice(0,12).map(row).join('')}</div>${tl.length>12?`<details><summary>All the topics (${tl.length})</summary><div class="topics" style="margin-top:8px">${tl.slice(12).map(row).join('')}</div></details>`:''}`;
}
// Before a topic: how it works, his level, and easier or harder if he wants.
async function topicSheet(id){
  await bankReady;const all=[...rows,...queue].filter(r=>slug(r.topic||'other')===id), t=all[0]?.topic||Object.keys(guides).find(g=>slug(g)===id)||'other', d=$('#wd'), n=topicLevel(t), g=guideName(t,all[0]), k=topicSkill(t), ex1=all.reduce((a,r)=>a+(info(r).ex||[]).length,0);
  d.innerHTML=`<div class="sheet"><h2>${esc(cap(t))}</h2><p>${plates4(n)} <b>Level ${n}: ${LEVELS4[n-1]}</b></p><p class="soft small">${all.length} ${all.length===1?'item':'items'}, ${ex1} exercises.${k.n>=6?` You got ${Math.round(k.acc*100)}% of the last ${k.n} right.`:''}</p>${g?`<details ${guides[g].level?'open':''}><summary>How it works</summary>${guideHTML(g).replace(/<h2>.*?<\/h2>/,'')}</details>`:''}<button class="go" id="ts" style="margin-top:14px">Start at my level</button><div class="row" style="margin-top:10px"><button data-push="-1">Easier</button><button data-push="1">Harder</button></div><button id="wx" style="width:100%;text-align:center;margin-top:10px">Close</button></div>`;
  $('#wx').onclick=()=>d.close();$('#ts').onclick=()=>{d.close();start('topic',id)};d.querySelectorAll('[data-push]').forEach(b=>b.onclick=()=>{d.close();start('topic',id,+b.dataset.push)});if(!d.open)d.showModal();d.scrollTop=0;
}
