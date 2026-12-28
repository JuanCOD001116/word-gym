/* ---------- how hard: from 1 to 4, for each word, each topic and each moment ---------- */
function topicSkill(t){const h=rows.filter(r=>(r.topic||'other')===t).flatMap(r=>r.history).filter(x=>x[0]>=plus(today(),-21)).sort((a,b)=>a[0]<b[0]?-1:1).slice(-12);return{n:h.length,acc:h.length?h.filter(x=>x[1]==='right').length/h.length:0}}
function grade(r){
  const s=state(r), k=topicSkill(r.topic||'other');let g={new:1,'not clear':1,struggling:2,mastered:4}[s]||(r.level>=3?3:2);
  if(k.n>=6)g+=k.acc>=.85?1:k.acc<.5?-1:0; if(R){g+=(R.push||0)+(R.heat>=4?1:R.heat<=-2?-1:0)+(R.exam?1:0)} return Math.max(1,Math.min(4,g));
}
const LEVELS4=['Base','Builder','Strong','Champion'];
function topicLevel(t){const s=rows.filter(r=>(r.topic||'other')===t&&r.history.length);if(!s.length)return 1;const m=s.reduce((a,r)=>a+SCORE[state(r)],0)/s.length, k=topicSkill(t);return Math.max(1,Math.min(4,1+(m>=25)+(m>=50)+(m>=75)+(k.n>=8&&k.acc>=.9&&m<75)))}
const plates4=n=>`<span class="lvls" role="img" aria-label="Level ${n} of 4">${[1,2,3,4].map(i=>`<i class="${i<=n?'on':''}"></i>`).join('')}</span>`;

/* ---------- which exercise: his level, never the same twice in a row, and the oldest ones first ---------- */
const TESTS=['meaning','choose','say','pick','order','gap','recall','listen','turn','verbs','why','use']; // the kinds that prove he knows the word
const fixText=t=>/^[A-Z][A-Za-z0-9' ,-]*[.?]$/.test(t)&&(t.match(/,/g)||[]).length<=1&&nw(t)>=4&&nw(t)<=15;
function ways(r){
  const out=[], add=(kind,l,x)=>out.push({kind,l,x}), g=GRAM(r);
  if(r.type!=='concept')add('meaning',1); if(!g){add('choose',1);if(typable(r)){add('recall',3);if(canSpeak)add('listen',2)}}
  if(ai&&!demo&&!allResting()&&r.type!=='concept')add('use',4);
  for(const x of exs(r)){
    const t=fullOf(x), n=nw(t);
    if(x.k==='s'){
      if(GAP.test(x.s))add('gap',Math.max(2,x.l),x); if(x.o)add('order',n<=7?1:n<=9?2:3,x);
      if(canSpeak&&n<=14&&!/[\d":;]/.test(t))add('dictate',n<=7?2:n<=10?3:4,x); if(fixText(t))add('fix',x.l>=3?3:2,x);
    }else if(x.k==='r')add('turn',x.l,x); else if(x.k==='v')add('verbs',x.l,x); else if(x.k==='q')add('say',2,x);
    else{add('pick',x.l,x);if(new Set(x.no.map(o=>o[1])).size===3&&!x.s.endsWith('? {}'))add('why',Math.min(4,x.l+1),x)}
  } return out.length?out:[{kind:'meaning',l:1}];
}
function resolve(q){ // chosen at the last moment, so it can follow how he is doing
  if(q.kind==='card')return;
  if(q.kind&&!q.x&&['gap','order','fix','dictate','turn','verbs','pick','why'].includes(q.kind)){const w=ways(q.r).filter(w=>w.kind===q.kind), o=w.find(w=>w.x.own)||w[0];if(o)q.x=o.x.id;else delete q.kind} // a round from before
  if(q.kind){q.ex=q.x?exs(q.r).find(x=>x.id===q.x):null;if((!q.x||q.ex)&&!(q.kind==='use'&&(!ai||allResting()))){R.kinds.push(q.kind);return}delete q.kind;delete q.x}
  const g=Math.max(1,q.first?1:(q.kinds?.[0]==='fix'||q.kinds?.includes('verbs')&&!q.r.history?.length?Math.round(repair1()):grade(q.r))-(q.again?1:0)), L=R.kinds, want=q.kinds||(R.exam?['pick','gap','turn','verbs','why']:TESTS);
  const old=w=>{if(!w.x)return .5;const a=seen[w.x.id+':'+w.kind], b=seenAny(w.x.id);return(w.x.own?.9:0)+(w.x.id===q.not?5:0)+(a?2.5+(ago(a[0])<7?2:ago(a[0])<21?1:0):b?.7+(ago(b)<1?2:0):0)};
  const score=w=>Math.abs(w.l-g)*1.1+(w.l>g+1?2:0)+old(w)+(L.at(-1)===w.kind?.8:0)+(L.at(-2)===w.kind?.4:0)+(['meaning','choose'].includes(w.kind)?.9:0)-(w.kind==='verbs'?exNeed(w.x):0)+(w.kind==='use'&&L.filter(k=>k==='use').length>1?9:0)+Math.random()*.9;
  const all=ways(q.r); let l=all.filter(w=>want.includes(w.kind)&&(!q.first||w.l<=2&&!['use','recall','listen'].includes(w.kind)));
  if(!l.length)l=all.filter(w=>TESTS.includes(w.kind)&&!(R.exam&&w.kind==='use'));if(!l.length)l=all;
  const w=l.map(w=>[score(w),w]).sort((a,b)=>a[0]-b[0])[0][1];
  q.kind=w.kind;q.l=g;if(w.x){q.x=w.x.id;q.ex=w.x}else{delete q.x;q.ex=null} L.push(w.kind);
}
// After a mistake, the word comes back in another sentence.
const RETRY={meaning:['choose','say','pick','order'],choose:['meaning','say','pick','order'],say:['say','choose','gap'],pick:['pick','order','gap'],why:['pick','gap'],order:['order','gap'],gap:['gap'],turn:['turn','gap','pick'],verbs:['verbs','pick','gap'],recall:['gap','recall'],listen:['listen'],dictate:['dictate'],fix:['fix'],use:['use','turn','gap']};
const SENT=q=>q.kind==='fix'||q.kind==='dictate'||(q.kind==='verbs'&&!q.r.history?.length); // these train his writing or his ear, not the memory of one word

