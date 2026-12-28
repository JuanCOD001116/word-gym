/* ---------- the Sunday exam: one piece of each skill, once a week ---------- */
const monday=d=>plus(d,-((new Date(d+'T12:00:00Z').getUTCDay()+6)%7));
const WEEK1=[['listening','ear','Listening: a phone call','4 min',/^app: Sunday listening /],['talk','ear','Listening: a talk','4 min',/^app: Sunday talk /],['reading','book','Reading: one text','15 min',/^app: Sunday reading /],['language','bell','Language: 12 questions','6 min',/^app: Sunday language/],['writing','pen','Writing: two paragraphs','18 min',/^app: Sunday writing/],['speaking','chat','Speaking: five questions','8 min',/^app: Sunday speaking/]];
const sundayOf=(w=monday(today()))=>Object.fromEntries(WEEK1.map(([k,,,,re])=>[k,marks.filter(m=>monday(m.date)===w&&re.test(m.topic)&&m.skill===({talk:'listening',language:'vocabulary'}[k]||k)).at(-1)]));
const scoreOf=m=>m.band??(m.total?markOf(m.skill==='listening'?'listening':'reading',m.correct,m.total):null);
function sundayDone(){const s=sundayOf();return WEEK1.every(([k])=>s[k])}
function weeklyTab(){
  const s=sundayOf(), n=WEEK1.filter(([k])=>s[k]).length, now=WEEK1.findIndex(([k])=>!s[k]), four=['listening','reading','writing','speaking'].map(k=>{const l=(k==='listening'?[s.listening,s.talk]:[s[k]]).filter(Boolean);if(!l.length)return null;return k==='listening'?markOf('listening',l.reduce((a,m)=>a+m.correct,0),l.reduce((a,m)=>a+m.total,0)):scoreOf(l[0])}), all=four.every(Boolean)?half(four.reduce((a,b)=>a+b)/4):0;
  return `<button data-go="exam" class="back1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7"/></svg>Exam</button><h2 style="margin-top:10px">Sunday exam</h2><p>${n===6?'You finished the exam of this week.':'A small mock test, about one hour. No hints. You can stop between the parts and go on later, on any device.'}</p>
  ${n===6?`<div class="end" style="padding-top:0">${kilo(all>=6.5?'cheer':'happy')}<h2>${all?`Around band ${all}`:'Done'}</h2><p class="soft">An estimate with few questions. What matters is the line of the coming weeks.</p></div>${bandsHTML(Object.fromEntries(['listening','reading','writing','speaking'].map((k,i)=>[k,four[i]])))}`:''}
  <ol class="path">${WEEK1.map(([k,i,t,m],j)=>`<li class="${s[k]?'done':j===now?'now':''}"><span class="dot">${icon(s[k]?'check':i)}</span><button data-sun="${k}" ${s[k]?'disabled':''}><b>${t}</b><small>${s[k]?(s[k].total?`${s[k].correct} of ${s[k].total} right`:`Around band ${s[k].band}`):m}</small></button></li>`).join('')}</ol>${ai||demo?'':'<p class="soft small">Writing and speaking need your Gemini key, in Settings.</p>'}<button data-go="progress" style="width:100%;text-align:center">See my graph</button>`;
}
function sundayPart(k){
  if(k==='listening'||k==='talk'){const f=t=>k==='listening'?t.part===1:t.part>1, t=nextEar(f)||pick1(listens.filter(f));return t?listening(t,'sunday'):home('The listenings are not here yet. Try in a minute.','fb mid','weekly')}
  if(k==='reading'){const l=texts.filter(t=>!readDone(t)), t=l.sort((a,b)=>Math.abs(a.band-7)-Math.abs(b.band-7))[0]||pick1(texts);return t?reading(t,'sunday'):home('The texts are not here yet. Try in a minute.','fb mid','weekly')}
  if(k==='language')return start('test','sunday');if(!ai&&!demo){setup();return}
  if(k==='writing')return desk('sunday');speaking('sunday');
}

