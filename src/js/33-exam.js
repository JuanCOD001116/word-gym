/* ---------- the exam zone: the four skills, no help, and the corrections only at the end ---------- */
const FULL=[['l1','ear','Listening, part 1','5 min','listening'],['l2','ear','Listening, part 2','5 min','listening'],['l3','ear','Listening, part 3','5 min','listening'],['l4','ear','Listening, part 4','5 min','listening'],['r1','book','Reading, text 1','20 min','reading'],['r2','book','Reading, text 2','20 min','reading'],['r3','book','Reading, text 3','20 min','reading'],['w1','bars','Writing, task 1','20 min','writing'],['w2','pen','Writing, task 2','40 min','writing'],['s1','chat','Speaking, three parts','14 min','speaking']];
/** Each part is saved with the name "Full <day of the exam> <part> <text>", so it continues on any device. */
function fullNow(){
  const G={};for(const m of marks){const x=(m.topic||'').match(/^app: Full (\S+) (\w\d)(?: (.*))?$/);if(x)(G[x[1]]??={})[x[2]]={...m,text:x[3]||''}}
  const id=Object.keys(G).sort().at(-1), open=id&&Object.keys(G[id]).length<FULL.length&&plus(id.slice(0,10),14)>=today()&&!store.get('full-closed',[]).includes(id);
  return {id:open?id:null,parts:open?G[id]:{},last:id&&!open?{id,parts:G[id]}:null,all:G};
}
const newFull=()=>{const used1=Object.keys(fullNow().all).filter(x=>x.startsWith(today()));return today()+(used1.length?String.fromCharCode(97+used1.length):'')};
function bandsFull(P){
  const sum=(l,k)=>l.reduce((a,m)=>a+(m[k]||0),0), of=(skill,ks)=>{const l=ks.map(k=>P[k]).filter(Boolean);return l.length?markOf(skill,sum(l,'correct'),sum(l,'total')):null}, w=[P.w1?.band,P.w2?.band,P.w2?.band].filter(Boolean);
  const B={listening:of('listening',['l1','l2','l3','l4']),reading:of('reading',['r1','r2','r3']),writing:w.length?half(w.reduce((a,b)=>a+b)/w.length):null,speaking:P.s1?.band||null}, l=Object.values(B).filter(Boolean);
  return {B:Object.fromEntries(Object.entries(B).filter(([,v])=>v)),all:l.length?half(l.reduce((a,b)=>a+b)/l.length):null,four:l.length===4};
}
const reviews=()=>store.get('full-reviews',{});
function sealPart(k,html){ // the correction waits, closed, until the end of the exam
  const id=flow?.id||today(), r=reviews(), d=document.createElement('div');d.innerHTML=html;d.querySelectorAll('button,audio,.end,#sv,form>.err').forEach(x=>x.remove());store.set('full-reviews',{[id]:{...(r[id]||{}),[k]:d.innerHTML.slice(0,90000)}});
}
function examTab(){
  const F=fullNow(), n=Object.keys(F.parts).length, sun=WEEK1.filter(([k])=>sundayOf()[k]).length, L=F.last&&bandsFull(F.last.parts), tile=(attr,i,t,s)=>`<button ${attr}>${icon(i,1)}<span><b>${t}</b><small>${s}</small></span></button>`;
  return `<h2 style="margin-top:14px">Exam</h2><p>Here nobody helps you: no hints, no corrections until the end, and a clock. It is the only way to know your real level.</p>
  <section class="coach1 full1"><header>${kilo(n?'happy':'cheer')}<div><h2>Full IELTS test</h2><p>The four skills, 2 hours and 40 minutes.</p></div></header>${n?`<div class="meter" role="img" aria-label="${n} of ${FULL.length} parts done"><i style="width:${n/FULL.length*100}%"></i></div>`:''}<button class="go" data-go="full">${n?`Continue: ${n} of ${FULL.length} parts done`:'Open the full test'}</button><p class="soft small">You can stop between two parts and go on later, on any device.</p></section>
  ${L?`<p class="soft">Your last full test, ${esc(F.last.id.slice(0,10))}: <b>${L.all?`around band ${L.all}`:'not finished'}</b>. <button class="link" data-res="${esc(F.last.id)}">See the results</button></p>`:''}
  <div class="modes" style="margin-top:14px"><button data-go="weekly" class="wide sun1">${icon('exam',1)}<span><b>Sunday exam</b><small>${sun===6?'Done this week':sun?`${sun} of 6 parts done`:'The short version. One hour, in parts'}</small></span></button></div>
  <h2>Only one skill</h2><div class="modes">${tile('data-one="listening"','ear','Listening','One audio, one time')}${tile('data-one="reading"','book','Reading','One text, 20 minutes')}${tile('data-desk="chart"','bars','Writing, task 1','A chart. 20 minutes')}${tile('data-desk="essay"','pen','Writing, task 2','An essay. 40 minutes')}${tile('data-talk="full"','chat','Speaking','The three parts')}${tile('data-m="test"','bell','Your own words','12 questions, no help')}</div>
  ${ai||demo?'':'<p class="soft small">Writing and speaking need your Gemini key, in Settings.</p>'}`;
}
function fullTab(){
  const F=fullNow(), P=F.parts, n=Object.keys(P).length, now=FULL.findIndex(([k])=>!P[k]);
  return `<button data-go="exam" class="back1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7"/></svg>Exam</button><h2 style="margin-top:10px">Full IELTS test</h2><p>${n?`${n} of ${FULL.length} parts done. You see the marks and every correction when you finish.`:'Do it in the order of the real one. Prepare water, paper and a quiet room. Your marks and corrections come at the end.'}</p>
  <ol class="path">${FULL.map(([k,i,t,m],j)=>`<li class="${P[k]?'done':j===now?'now':''}"><span class="dot">${icon(P[k]?'check':i)}</span><button data-full="${k}" ${P[k]?'disabled':''}><b>${t}</b><small>${P[k]?'Saved. No marks yet':m}</small></button></li>`).join('')}</ol>${n?'<button id="fe" class="wide1">Finish now and see my results</button>':''}`;
}
function fullPart(k){
  const F=fullNow(), id=F.id||newFull(), usedT=new Set(Object.values(F.all).flatMap(P=>Object.values(P).map(x=>x.text)));flow={type:'full',k,id};
  if(k[0]==='l'){const part=+k[1], l=listens.filter(t=>t.part===part), t=l.filter(t=>!heardDone(t)&&!usedT.has(t.id)).sort((a,b)=>!sound1[a.id]-!sound1[b.id])[0]||l.filter(t=>!usedT.has(t.id))[0]||pick1(l);return t?listening(t,'full'):home('The listenings are not here yet. Try in a minute.','fb mid','full')}
  if(k[0]==='r'){const want=[6.5,7,7.5][k[1]-1], l=texts.filter(t=>!t.mine), t=l.filter(t=>!readDone(t)&&!usedT.has(t.id)).sort((a,b)=>Math.abs(a.band-want)-Math.abs(b.band-want))[0]||l.filter(t=>!usedT.has(t.id))[0]||pick1(l);return t?reading(t,'full'):home('The texts are not here yet. Try in a minute.','fb mid','full')}
  if(!ai&&!demo)return setup();
  if(k==='w1')return desk('chart',null,'full');if(k==='w2')return desk('essay',null,'full');speaking('full','full');
}
const fullName=text=>`Full ${flow.id} ${flow.k}${text?' '+text:''}`;
/** After a part of the full test: nothing about the marks, only what comes next. */
async function fullSaved(){
  app.querySelectorAll('option:checked').forEach(x=>x.setAttribute('selected',''));app.querySelectorAll('input').forEach(x=>{x.setAttribute('value',x.value);x.toggleAttribute('checked',x.checked)});sealPart(flow.k,app.innerHTML);const F=fullNow(), left=FULL.filter(([k])=>!F.parts[k]);document.body.classList.remove('reading');scrollTo(0,0);dots(FULL.length,FULL.length-left.length);say('');
  app.innerHTML=`<div class="end">${kilo('cheer')}<h2>${left.length?'Part saved':'You finished the exam'}</h2><p>${left.length?'No marks yet, as in the real one. Breathe, drink water and go on when you are ready.':'Now, your marks and every correction.'}</p><p id="sv" role="status">Saving…</p></div><button class="go" id="n1">${left.length?`Next: ${left[0][2]}`:'See my results'}</button>${left.length?'<button id="n2" class="wide1">Stop here for now</button>':''}`;
  const id=flow.id;$('#n1').onclick=()=>{if(left.length){outside();fullPart(left[0][0])}else results(id)};if($('#n2'))$('#n2').onclick=()=>home(null,'','full');await save($('#sv'));
}
function results(id){
  const P=fullNow().all[id]||{}, {B,all,four}=bandsFull(P), rev=reviews()[id]||{};page('Results',()=>home(null,'','exam'));
  app.innerHTML=`<div class="end">${kilo(all>=6.5?'cheer':'happy')}<h2>${all?`Around band ${all}`:'No marks yet'}</h2><p class="soft">${four?'':'Only with the parts that you did. '}An estimate: the texts here are shorter than the real ones.</p></div>${Object.keys(B).length?bandsHTML(B):''}
  ${FULL.filter(([k])=>P[k]).map(([k,i,t])=>`<details><summary>${t}: ${P[k].total?`${P[k].correct} of ${P[k].total}`:`band ${P[k].band}`}</summary>${rev[k]?`<div class="sealed">${rev[k]}</div>`:'<p class="soft">The correction of this part is on the device where you did it.</p>'}</details>`).join('')}
  <button class="go" id="c1">Ask the coach what to do now</button><button id="c2" class="wide1">Back to the exam zone</button>`;
  $('#c2').onclick=()=>home(null,'','exam');$('#c1').onclick=()=>{const t=`I finished a full IELTS test. My bands: ${Object.entries(B).map(([k,v])=>`${k} ${v}`).join(', ')}. What should I do this week, and why?`;outside();coachPage(t)};if(four){ping('end');rain()}
}
function examEvents(){
  app.querySelectorAll('[data-full]').forEach(b=>b.onclick=()=>fullPart(b.dataset.full));app.querySelectorAll('[data-res]').forEach(b=>b.onclick=()=>results(b.dataset.res));
  app.querySelectorAll('[data-one]').forEach(b=>b.onclick=()=>{flow=null;if(b.dataset.one==='listening')return start('hear');const t=texts.filter(t=>!readDone(t)).sort((a,b)=>Math.abs(a.band-7)-Math.abs(b.band-7))[0]||pick1(texts);t?reading(t):home('The texts are not here yet. Try in a minute.','fb mid','exam')});
  if($('#fe'))$('#fe').onclick=()=>sure('Finish the test now?','The parts that you have not done stay empty. You cannot go back to this test.','Finish it',()=>{const id=fullNow().id;store.set('full-closed',[...store.get('full-closed',[]),id].slice(-9));results(id)});
}
