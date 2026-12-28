/* ---------- streak: same rule as progress.py. 10 answers or 15 minutes, adding the app and the tutor ---------- */
let pend=[], judged=[], aiRules=''; // answers that wait, answers already decided, and the instructions for Gemini
const HOLD=3, held=r=>pend.some(p=>norm(p.item)===norm(r.item)&&plus(p.date,HOLD)>=today()); // a word that waits is not asked again meanwhile
let did={}; // what he finished each day: titles of rounds, or "tutor"
const finished=(d,x)=>(did[d]??=new Set()).add(x);
let work={}; const NEED_N=10, NEED_M=15;
const addWork=d=>{const E=[d.exam||[]].flat(),sum=k=>E.reduce((a,x)=>a+(x[k]||0),0),n=(d.answers||[]).length+(d.pending||[]).length+(d.sentences?.total||0)+sum('total'),w=work[d.date]??=[0,0,0];if(n||E.length||d.explain||d.chat){const ok=(d.answers||[]).filter(a=>a.result==='right').length+(d.sentences?.right||0)+sum('right');w[0]+=n;w[1]+=d.minutes||0;w[2]+=kgOf(ok,n-ok)+(E.some(x=>!x.total)||d.chat||d.explain&&!n?(d.minutes||0)*10:0)}};
const counts=d=>!!work[d]&&(work[d][0]>=NEED_N||work[d][1]>=NEED_M);
function streak(){let n=0,d=today();if(!counts(d))d=plus(d,-1);while(counts(d)){n++;d=plus(d,-1)}const [a,m]=work[today()]||[0,0];return{n,done:counts(today()),a,m}}
const done1=()=>{const s=streak();return s.done&&!store.get('party','').startsWith(today())?(store.set('party',today()),s.n):0}; // only once a day

/* ---------- kilos and levels: they come from the sessions, so they are the same on every device ---------- */
const kgOf=(right,rest)=>right*10+rest*5, total=()=>Object.values(work).reduce((a,w)=>a+(w[2]||0),0);
const need=l=>50*l*(l-1), level=(k=total())=>{let l=1;while(need(l+1)<=k)l++;return l};
const GEAR=[[3,'Headband'],[6,'Lifting belt'],[9,'Sunglasses'],[12,'Medal'],[16,'Crown'],[20,'Cape']];
const kg=n=>n.toLocaleString('en-US')+' kg';

