/* ---------- what Gemini costs: how many questions today, and which limit stopped it ---------- */
const dayPT=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles'}).format(new Date()); // the free day starts at midnight in California
let used=store.get('used',{});
const spend=(m,what)=>{const d=dayPT();if(used.day!==d)used={day:d,m:{},stops:(used.stops||[]).slice(-14)};const x=used.m[m]??={ok:0,busy:0};if(what==='ok')x.ok++;else if(what==='busy')x.busy++;else used.stops=[...(used.stops||[]),[d,m,what]].slice(-15);store.set('used',used)};
function limitNote(){const d=dayPT(), t=used.day===d?Object.values(used.m).reduce((a,x)=>a+x.ok,0):0, s=(used.stops||[]).filter(x=>x[0]===d), days=new Set((used.stops||[]).filter(x=>x[2]==='day').map(x=>x[0])).size;
  return `Today: ${t} ${t===1?'question':'questions'} to Gemini on this device. ${s.some(x=>x[2]==='day')?'You reached a limit of the day.':s.length?`It asked to wait a minute ${s.length} ${s.length===1?'time':'times'}.`:'No limits reached.'}${days>1?` The limit of the day stopped you on ${days} days: if it happens often, a paid key is worth it.`:''}`}
const whyAI=e=>e.status===429?(MODELS.every(m=>(rest[m]||0)>Date.now()+12e4)?'The free limit of Gemini for today is used up. It starts again at about 3 a.m.':'Gemini asks you to wait one minute: too many questions in a row.'):[400,401,403].includes(e.status)?'Google does not accept your key. Check it in Settings.':e.status===402?'The credit of your Google key is finished.':['slow',500,503,404].includes(e.status)?'Gemini is very busy right now. It is not your limit.':navigator.onLine===false?'You have no connection.':'Gemini did not answer well.';
const TEACH=[MODELS[1],MODELS[2],MODELS[0]]; // fast ones first: the best one often takes a minute or more

