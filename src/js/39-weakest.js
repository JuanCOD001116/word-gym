/* ---------- his weakest point: what the numbers say, and the button that trains it ----------
   The arithmetic is in src/agent/mastery.mjs. Here it gets his data, and each area becomes something to do. */
const AREA={listening:['Listening','ear'],reading:['Reading','book'],speaking:['Speaking','chat'],writing:['Writing','pen'],grammar:['Grammar','branch'],words:['Words','cards'],sentences:['Fix sentences','wrench'],sounds:['Pronunciation','sound']};
const KIND_NAME={gap:'gaps',mc:'multiple choice',tfn:'true, false, not given',yn:'what the writer thinks',headings:'headings',people:'who says it',map:'maps',words:'summary with a box'};
const PARTS_OF={listening:['part 1','part 2','part 3','part 4','numbers','dictation'],reading:['gaps','multiple choice','true, false, not given','what the writer thinks','headings','summary with a box'],speaking:['part 1','part 2','part 3','conversation'],writing:['task 1','task 2'],sounds:['pairs','endings','stress','links']};
const tally=(D,k,ok)=>{const x=D[k]??=[0,0];x[0]+=ok?1:0;x[1]++};
/** What an exercise of listening or reading says about each part of the skill: {"part 3": [4, 8], "gaps": [2, 3]}. */
function detailOf(t,right){const D={}, add=(k,ok)=>tally(D,k,ok);t.q.forEach((q,i)=>{if(t.part)add('part '+t.part,right[i]);add(KIND_NAME[groupOf(q)],right[i])});return D}

let tuned=null; // what the model has learnt about his memory: GitHub calculates it after each round
let mapMemo={}; // the last map, while his data has not changed
function weakMap(morning){ // "morning": without the answers of today, so the path of the day does not move while he trains
  const key=[today(),morning?1:0,goal?.band,marks.length,wrote.length,listens.length,texts.length,rows.reduce((a,r)=>a+r.history.length,rows.length)].join();
  if(mapMemo[morning?1:0]?.key===key)return mapMemo[morning?1:0].map;
  const about=Object.fromEntries([...listens,...texts].map(t=>[t.id,{part:t.part,band:t.band}])), all=Agent.evidence({rows,marks,wrote,texts:about}), known={...PARTS_OF,listening:PARTS_OF.listening.filter(p=>!/^part/.test(p)||!listens.length||listens.some(t=>'part '+t.part===p))};
  const map=Agent.skillMap(morning?all.filter(e=>e.date<today()):all,{today:today(),goal:goal?.band||7,known,model:tuned||undefined});mapMemo[morning?1:0]={key,map};return map;
}
const areaOf=(a,m=weakMap())=>m.find(x=>x.area===a), needOf=(area,sub)=>areaOf(area).parts.find(p=>p.sub===sub)?.priority??.5;
const topicNeed=r=>needOf(isLab(r)?'grammar':'words',r.topic||'other');
const whyWeak=x=>({never:'You have never measured it',old:`${x.ago} days without it`,few:`Only ${x.asked} ${x.asked===1?'answer':'answers'} so far`,low:`${Math.round(x.ready*100)}% of the way to your goal`,fine:'You are at your goal. Keep it warm'})[Agent.reasonOf(x)];
const weakPart=(x,n=0)=>x.parts.filter(p=>PARTS_OF[x.area]?PARTS_OF[x.area].includes(p.sub):true)[n]; // the n-th weakest part

const TALK_OF={'part 1':'p1','part 2':'p2','part 3':'p3',conversation:'live'};

/* ---------- the best exercise of each area ---------- */
const kindsNeed=(area,t)=>{const l=[...new Set(t.q.map(q=>KIND_NAME[groupOf(q)]))].map(k=>needOf(area,k));return l.reduce((a,b)=>a+b,0)/l.length};
const byNeed=(l,score)=>l.map(t=>[score(t),t]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
const levelText=()=>{const x=areaOf('reading');return x.asked?Math.max(5.5,Math.min(8,Agent.bandOf('reading',x.mean)+.5)):6.5};
const nextText=({long=false,f=()=>true}={})=>{const lv=levelText(), l=texts.filter(t=>!t.mine&&!readDone(t)&&f(t));return byNeed(l.filter(t=>!!t.long===long),t=>Math.abs(t.band-lv)*.6-kindsNeed('reading',t))[0]||l[0]};
/** Up to three weak topics, and one that he has not seen, so there is always something new. */
function weakTopics(area){
  const has=new Set([...rows,...queue].filter(r=>!held(r)&&isLab(r)===(area==='grammar')&&r.type!=='concept').map(r=>r.topic||'other')), l=areaOf(area).parts.map(p=>p.sub).filter(k=>has.has(k));
  return{weak:l.slice(0,3),fresh:mix([...has].filter(k=>!l.includes(k)))[0]||null};
}
async function trainBest(area,min=0){
  await bankReady;const x=areaOf(area), voice=ai||demo;
  if(area==='listening'){const p=weakPart(x)?.sub;return start(p==='numbers'?'numbers':p==='dictation'?'listen':'hear')}
  if(area==='reading'){const t=nextText({long:min>=20})||pick1(texts);return t?reading(t):home('The texts are not here yet. Try in a minute.','fb mid')}
  if(area==='sentences')return start('write');
  if(area==='sounds'){const k=x.parts.find(p=>lab1[p.sub]?.length)?.sub;return k&&canSpeak?soundsRound(k):home(null,'','sounds')}
  if(area==='speaking'||area==='writing'){if(!voice)return setup();const p=weakPart(x)?.sub;return area==='speaking'?start('talk-'+(TALK_OF[p]||'p2')):prompts.task1.length?desk(p==='task 1'?'chart':min>=40?'essay':'para'):home('The topics are not here yet. Try in a minute.','fb mid')}
  const {weak,fresh:other}=weakTopics(area), T=new Set([...weak,other]), grammar=area==='grammar';
  start('set',{title:grammar?'Weakest grammar':'Weakest words',n:10,news:Agent.newOfTen(rows,today()),f:r=>r.type!=='concept'&&isLab(r)===grammar&&T.has(r.topic||'other')&&(!grammar||exs(r).length>0),kinds:grammar?['order','turn','pick','why','gap','verbs','use']:null});
}

/* ---------- the day: what to do with the time he has ---------- */
const DAY=[[15,'15 min'],[60,'1 hour'],[120,'2 hours']], dayMin=()=>store.get('dayMin',60);
/** One activity for an area, the n-th time in the same day. Null if there is nothing to do. */
function todo1(area,n,min,map=weakMap(true)){
  const x=areaOf(area,map), voice=ai||demo, big=min>=120, p=weakPart(x,n)?.sub, top=big?2:1, T=AREA[area][0], s=whyWeak(x);if(n>=(area==='words'||area==='grammar'?top+1:top))return null;
  if(area==='listening')return !listens.length?null:n?p==='dictation'?{m:7,go:'hear',t:`${T}: one audio`,s}:{m:5,go:'listen',t:`${T}: dictation`,s:'Write every word that you hear'}:{m:7,go:'best:listening',t:`${T}: ${p||'one audio'}`,s};
  if(area==='reading')return texts.length?big&&texts.some(t=>t.long&&!readDone(t))?{m:20,go:'best:reading:20',t:`${T}: a text of the real length`,s}:{m:15,go:'best:reading',t:`${T}: ${p||'one text'}`,s}:null;
  if(area==='writing')return !voice?null:big&&!n?{m:40,go:'best:writing:40',t:`${T}: ${p==='task 1'?'task 1':'a full essay'}`,s}:n?null:{m:12,go:'best:writing',t:`${T}: ${p==='task 1'?'task 1':'one good paragraph'}`,s};
  if(area==='speaking')return voice?{m:6,go:p?'talk-'+TALK_OF[p]:'best:speaking',t:`${T}: ${p||'part 2'}`,s}:null;
  if(area==='sounds')return canSpeak&&lab1.pairs.length?{m:4,go:'best:sounds',t:`${T}: ${p==='links'?'linking':p||'sounds'}`,s}:null;
  if(area==='sentences')return{m:5,go:'write',t:'Repair shop',s:`Fix sentences. ${s}`};
  return{m:6,go:'best:'+area,t:`${T}: ${weakTopics(area).weak[0]||'something new'}`,s};
}
const neverDone=(m=weakMap(true))=>['listening','reading','writing','speaking'].filter(a=>!areaOf(a,m).asked);
/** Has he done it today? The marks of today say it, so it is the same on every device. */
function doneArea(area,n){const d=did[today()]||new Set(), skill=area==='sounds'?'pronunciation':area;if(['words','grammar'].includes(area))return[...d].some(x=>x==='Weakest '+area);if(area==='sentences')return d.has('Repair shop');return marks.filter(m=>m.date===today()&&m.skill===skill&&!/Ten questions/.test(m.topic)&&(m.band||m.total)).length>n}
function path(){
  const min=dayMin(), map=weakMap(true), n=due().filter(r=>r.history.length).length, d=did[today()]||new Set(), out=[{m:'ten',t:'Ten questions, weakest first',s:tenLine(map)+'. 10 min',i:'spark',done:d.has('Ten questions')},{m:'today',t:"Today's round",s:(n?`${n} due, plus something new`:'Something new for you')+'. 6 min',i:'sun',done:d.has("Today's round")}];
  let left=min-14;if(d.has('words explained')||saved.length){out.push({m:'learn',t:'Learn what you saved',s:`${saved.length} to explain. 1 min each`,i:'spark',done:!saved.length});if(min>15)left-=3}
  if(min>=60&&(weekday()===0||neverDone(map).length>2)){out.push({m:'weekly',t:'Sunday exam',s:weekday()===0?'A bit of each skill. One hour, in parts':'Find your starting point: a bit of each skill, in parts',i:'exam',done:sundayDone()});left-=50}
  const seenN={};for(const x of Agent.spread(map,left,(a,k)=>todo1(a,k,min,map))){const k=seenN[x.area]=(seenN[x.area]??-1)+1;out.push({m:x.go,t:x.t,s:`${x.s}. ${x.m} min`,i:AREA[x.area][1],done:doneArea(x.area,k)})}
  return out;
}
const tenLine=map=>Object.entries(Agent.deal(map,TEN,canAsk())).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([a,n])=>`${n} ${AREA[a][0].toLowerCase()}`).join(', ')+', and new things';
const dayPills=()=>`<div class="pills day1" role="group" aria-label="How much time do you have today?">${DAY.map(([m,t])=>`<button data-day="${m}" aria-pressed="${dayMin()===m}">${t}</button>`).join('')}</div>`;

/* ---------- what he sees ---------- */
const weakCard=area=>{const x=areaOf(area), p=weakPart(x);return `<section class="weak1">${icon('spark',1)}<div><b>Your weakest here: ${esc(p?.sub==='links'?'linking':p?.sub||AREA[area][0].toLowerCase())}</b><small>${whyWeak(p?.asked?p:x)}</small></div><button class="go" data-m="best:${area}">Train it</button></section>`};
function weakList(){
  const M=weakMap();
  return `<div class="kinds need">${M.map((x,i)=>{const L=x.parts.filter(p=>p.asked).slice(0,5);return `<details ${i<1?'open':''}><summary><span>${icon(AREA[x.area][1],1)}${AREA[x.area][0]}</span><b>${x.asked?Math.round(x.ready*100)+'%':'?'}</b><i style="width:${x.asked?Math.max(2,x.ready*100):0}%"></i></summary><p>${whyWeak(x)}. It gets ${Math.max(1,Math.round(x.share*100))}% of your time.</p>${L.length?`<ul class="alts">${L.map(p=>`<li><b>${esc(cap(p.sub))}</b>: ${Math.round(p.ready*100)}% of the way, with ${p.asked} ${p.asked===1?'answer':'answers'}</li>`).join('')}</ul>`:''}<button class="wide1" data-m="best:${x.area}">Train it now</button></details>`}).join('')}</div>
  <details><summary>How is this calculated?</summary><p>100% is your goal: band ${goal?.band||7} in the four skills, and 85% right in words and grammar.</p><p>Each answer counts, and it loses half of its weight in ${tuned?.halfLife||Agent.HALF_LIFE} days. What you have not measured, or what you left weeks ago, goes up. The four skills of the exam count more than the rest.</p><p>After you train something, it rests for a day, so one weak point does not take all your week. And two or more of each ten questions are new.</p><p>${tuned?.learnt?`The model has adjusted itself with ${tuned.answers} of your answers: it guesses your results better than at the start.`:`With ${Agent.ENOUGH} answers that it can compare (now ${tuned?.answers||0}), the model starts to adjust itself to your memory.`} It is only arithmetic: no AI writes these numbers.</p></details>`;
}
function weakEvents(){
  app.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{store.set('dayMin',+b.dataset.day);const y=scrollY;home(null,'','today');scrollTo(0,y)});
  if($('[data-allweak]'))$('[data-allweak]').onclick=()=>newSession({...SPEC0,skills:SKILLS.map(x=>x[0]),min:spec.min});
}
