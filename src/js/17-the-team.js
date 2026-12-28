/* ---------- the team of agents: who asks Gemini, with which model and how many times a day ----------
   The agents live in src/agent, without anything of this page, so they are tested alone.
   Their instructions live in the vault: 00-System/agent. Here they only get what they need. */
const AI=window.WG_AI||'https://generativelanguage.googleapis.com', MODELS=['gemini-3.5-flash-lite','gemini-3.1-flash-lite','gemini-3.8-flash'];
let book={text:'',contract:null,config:null,profile:null}, plan=null, shelves=[], pushInfo=null, tries=[]; // what the coach reads, its plan of the morning, the sections of his notes, the reminders and his wrong answers
const MY_LIMIT=300, myLimit=()=>store.get('budget',0)||book.config?.questions_per_day||MY_LIMIT;
const gemini=new Agent.GeminiClient({key:()=>ai,models:MODELS,base:AI,store,budget:who=>who?book.config?.team?.[who]?.per_day||Infinity:myLimit()});
const allResting=()=>gemini.allResting()||!gemini.allowed();
/** One question to Gemini, with a fixed form of answer. "who" is the agent that asks. */
const gem=(who,rules,input,schema,{temperature=0,ms=14000,key}={})=>team.ask(who,{system:rules,input,schema,temperature,ms,key});

/** What the agents can know about him: a few questions, never the whole page. */
const memory={
  today, words:()=>[...rows,...queue], find, attempts:()=>tries,
  stateOf:r=>({mastered:'mastered','getting there':'getting there',new:'new'})[state(r)]||'hard', infoOf:info,
  countMistakes:o=>{const c=countMistakes(o);return{...c,sentences_fixed:o.exercise==='Fix the sentence'||!o.exercise?fixedWell(o.days):undefined,kinds:c.kinds.slice(0,8).map(k=>({...k,rules:k.rules.slice(0,4)}))}},
  weakPoints:()=>weakMap().map(x=>({area:x.area,ready:x.asked?Math.round(x.ready*100):null,answers:x.asked,days_ago:x.ago,share_of_time:Math.round(x.share*100),why:whyWeak(x),parts:x.parts.filter(p=>p.asked).slice(0,8).map(p=>({part:p.sub,ready:Math.round(p.ready*100),answers:p.asked}))})),
  writingRules:()=>book.profile?.writing_mistakes||[],
  exercisesOf:r=>exs(r).filter(e=>!seenAny(e.id)&&e.k!=='q').map(e=>({level:e.l,question:e.k==='v'?e.s.replace(VERB,'[$1]'):e.k==='c'?`${e.s.replace('{}','____')} (${mix([e.a,...e.no.map(x=>x[0])]).join(' / ')})`:`${e.from?e.from+' > ':''}${e.s.replace(GAP,'____')}`,answer:fullOf(e)||e.a})),
  topics:()=>[...new Set([...rows,...queue].map(r=>r.topic).filter(Boolean))],
  skill:async name=>(await gh(`.agents/skills/${name}/SKILL.md`)).text(),
};
const team=new Agent.Team({client:gemini,memory,book:()=>book,kinds:KINDS});
async function loadAgents(get){ // after the bank, in the background
  const [text,contract,config,profile,morning,shelf,push1,log]=await Promise.all([get('agent/coach.md'),get('agent/contract.json','json'),get('agent/config.json','json'),get('learner.json','json'),get('coach.json','json'),get('shelves.json','json'),get('push.json','json'),get('attempts.jsonl'),get('weak-points.json','json').then(x=>{tuned=x?.model||null;mapMemo={}})]);if(contract&&!contract.correction)console.warn('contract.json is old');
  book={text:text||'',contract,config,profile};plan=morning;shelves=shelf||[];pushInfo=push1;tries=lines(log||'');for(const d of later)attemptsOf(d);
  if(config?.models)gemini.models=[...new Set(Object.values(config.models).flat())];
}
function attemptsOf(d){ // what a round says about his wrong answers, before GitHub adds it
  for(const x of d.attempts||[])if(!tries.some(a=>a.id===x.id))tries.push({...x,date:d.date});
  for(const x of d.diagnoses||[]){const a=tries.find(a=>a.id===x.id);if(a)Object.assign(a,x)}
}

/* ---------- what it costs ---------- */
const deviceId=()=>{let d=store.get('device','');if(!d){d=Math.random().toString(36).slice(2,10);store.set('device',d)}return d};
function usageNow(){const u=gemini.usage(), stops=u.stops.filter(x=>x[0]===u.day);return{day:u.day,device:deviceId(),ok:gemini.asked(),minute:stops.filter(x=>x[2]==='minute').length,stopped:stops.some(x=>x[2]==='day')}}
function limitNote(){
  const {ok,minute,stopped}=usageNow(), full=gemini.usage().stops.filter(x=>x[0]===gemini.usage().day&&x[2]==='day'&&x[3]), days=new Set(gemini.usage().stops.filter(x=>x[2]==='day').map(x=>x[0])).size;
  return `Today: ${ok} ${ok===1?'question':'questions'} to Gemini on this device. ${stopped?`You reached the free limit of the day${full.length?` (${full.map(x=>`${x[3]} for ${x[1]}`).join(', ')})`:''}.`:minute?`It asked to wait a minute ${minute} ${minute===1?'time':'times'}.`:'No limits reached.'}${days>1?` The limit of the day stopped you on ${days} days: if it happens often, a paid key is worth it.`:''}`;
}
/** Is GitHub still enough as his memory? The time that the app needs to open says it, not a feeling. */
const SLOW=6000;
function speedNote(){const l=store.get('loads',[]), n=rows.reduce((a,r)=>a+r.history.length,0);if(!l.length||!n)return'';const m=[...l].sort((a,b)=>a-b)[l.length>>1];return `<h2>Your memory</h2><p class="small soft">${n} answers saved in GitHub. The app opens in about ${(m/1000).toFixed(1)} seconds on this device. ${m>SLOW&&l.length>4?'<b>That is slow. If your connection is good, it is time to think about a database: tell Claude.</b>':'That is fine: there is no need for a database.'}</p>`}
const whyAI=e=>e.status==='budget'?'You reached your own limit of questions for today. You can change it in Settings.':e.status===429?(gemini.restUntilTomorrow()?'The free limit of Gemini for today is used up. It starts again at about 3 a.m.':'Gemini asks you to wait one minute: too many questions in a row.'):[400,401,403].includes(e.status)?'Google does not accept your key. Check it in Settings.':e.status===402?'The credit of your Google key is finished.':['slow',500,502,503,504,404].includes(e.status)?'Gemini is very busy right now. It is not your limit.':e.status==='offline'||navigator.onLine===false?'You have no connection.':'Gemini did not answer well.';
