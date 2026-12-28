/* ---------- the coach: why he fails, and a conversation with somebody who has seen all his work ---------- */
const attemptOut=({id,item,kind,ask,given,want,full,result})=>({id,item,kind,ask,given,want,...(full?{full}:{}),result});
const diagnosisOut=({id,cause,confidence,rule_name,why})=>({id,cause,confidence:confidence||'medium',rule_name:rule_name||'',why});

/** One wrong answer, with everything that helps to understand it. */
function attemptOf(q,c,o,slips,id){
  const {r,ex:x,kind}=q, gap1=x?.s?.replace(GAP,'____').replace('{}','____')||'';
  const ask={meaning:r.item,choose:r.meaning,say:x?.s,pick:gap1,why:gap1,gap:gap1,turn:`${x?.from||''} > ${gap1}`,verbs:x?.s.replace(VERB,'[$1]'),recall:r.meaning,listen:'Write the word that you hear',dictate:'Write the sentence that you hear',order:`Put the words in order. Use: ${r.item}`,fix:'Repair the capitals, the spelling and the punctuation',use:`Write a sentence with "${r.item}"`}[kind]||r.meaning;
  const given=o.picked?(kind==='meaning'?o.picked.meaning:o.picked.item):o.given, want=o.want||(kind==='meaning'?r.meaning:r.item), reason=o.reasons?.find(([w])=>w===o.given)?.[1];
  const mixed=o.picked?{item:o.picked.item,meaning:o.picked.meaning}:null;
  return {id,item:r.item,kind,ask,given:given||'no idea',want:o.own?(o.use?.better||''):want,...(q.ex&&!o.own?{full:fullOf(q.ex)}:{}),result:c==='wrong'?'wrong':'unsure',meaning:r.meaning,trap:info(r).trap||r.watch_out||'',slips,...(reason?{reason}:{}),...(mixed?{mixed}:{}),fails:(r.history||[]).filter(h=>h[1]==='wrong').length};
}
const canAsk1=()=>(ai&&!allResting()||demo)&&team.ready();
const investigate=async list=>demo?new Promise(r=>setTimeout(()=>r(SAMPLE_WHY(list)),900)):team.investigate(list);
const know=(log,x)=>{Object.assign(log,x);const a=tries.find(a=>a.id===log.id);if(a)Object.assign(a,diagnosisOut(log));return log};

const TONE_OF={slip:'t2',spelling:'t2',new:'t2',form:'t3',ear:'t3',reading:'t3'};
const checkHTML=(c,id)=>c?`<div class="chk" data-chk="${esc(id)}"><p><b>Did you get it?</b> ${esc(c.sentence)}</p><div class="opts1">${mix([c.answer,...c.wrong]).map(o=>`<button type="button" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>`:'';
const causeHTML=x=>`<p class="cause ${TONE_OF[x.cause]||''}">${icon('spark')}<b>${esc(x.confidence==='high'||x.by==='code'?x.label:`Probably: ${low(x.label[0])+x.label.slice(1)}`)}</b></p><p>${esc(x.why)}</p>${x.rule?`<p><b>The rule:</b> ${esc(x.rule)}</p>`:''}${x.trick?`<p class="trick"><b>Next time:</b> ${esc(x.trick)}</p>`:''}`;
function checkEvents(el,items){ // the question that shows if he understood the reason
  el.querySelectorAll('[data-chk]').forEach(box=>{const c=items.find(x=>x.id===box.dataset.chk).check;box.querySelectorAll('button').forEach(b=>b.onclick=()=>{
    const ok=b.dataset.o===c.answer;box.querySelectorAll('button').forEach(x=>{x.disabled=true;x.classList.toggle('ok',x.dataset.o===c.answer)});if(!ok)b.classList.add('no');
    box.insertAdjacentHTML('beforeend',`<p role="status"><b>${ok?'You got it.':'Not yet.'}</b> ${esc(c.because)}</p>`);ping(ok?'right':'mid')})});
}
/** Inside a correction: the reason, if the code knows it, or a button to ask for it. */
function whyBox(d,log){
  if(!team.ready())return; const {items}=team.look([log]), el=document.createElement('div');el.className='why1';
  const show1=x=>{know(log,x);el.innerHTML=causeHTML(x)+checkHTML(x.check,x.id);checkEvents(el,[x])};
  if(items[0])show1(items[0]);
  else if(canAsk1()){
    el.innerHTML=`<button type="button" class="mine">${icon('spark')} Why did I get it wrong?</button>`;
    $('button',el).onclick=async e=>{const b=e.currentTarget;b.disabled=true;b.textContent='Looking at how you think…';
      try{const o=await investigate([log]);if(el.isConnected)show1(o.items[0]);if(R)autosave(1)}catch(x){if(el.isConnected){b.disabled=false;b.textContent=whyAI(x)+' Try again'}}};
  }else return;
  $('.h',d).after(el); // first the reason, and then the rest
}
/** At the end of a round: what all his mistakes have in common. The code explains what it can, and only the rest costs a question. */
function coachBox(el,logs){
  if(!el||!logs.length||!team.ready())return;
  const back=logs.filter(l=>l.cause), {items,unknown,ask}=team.look(logs.filter(l=>!l.cause)), found=[];
  for(const x of items){know(logs.find(l=>l.id===x.id),x);found.push(x)}
  const all=()=>[...back,...found].filter((x,i,L)=>L.findIndex(y=>y.item===x.item&&y.cause===x.cause)===i), late=l=>{if(!l.length)return;const data={date:today(),round:'coach',answers:[],diagnoses:l.map(diagnosisOut)};if(!demo){keep(data);push().catch(()=>{})}absorb(data)};
  late(items.map(x=>logs.find(l=>l.id===x.id)));
  const groups=()=>{const g={};for(const x of all())(g[x.cause]??=[]).push(x);return Object.entries(g).sort((a,b)=>b[1].length-a[1].length)};
  const draw=(o,note='')=>{
    const L=groups(), next=o?.next;if(!L.length&&!note)return el.innerHTML='';
    el.innerHTML=`<section class="coach1"><header>${kilo('think')}<div><h2>Why it happened</h2><p>${esc(o?.pattern?.name?cap(o.pattern.name)+'.':L.length?`${L[0][1][0].label}: ${L[0][1].length} ${L[0][1].length===1?'time':'times'}.`:'')}</p></div></header>
      ${o?.pattern?`<p>${esc(o.pattern.evidence)}</p><p class="trick">${esc(o.pattern.advice)}</p>`:''}
      ${L.map(([,l])=>`<details ${l.some(x=>x.check)||L.length===1?'open':''}><summary>${esc(l[0].label)} (${l.length})</summary>${l.map(x=>`<div class="cs"><h3>${esc(x.item||logs.find(q=>q.id===x.id)?.item||'')}</h3>${causeHTML(x)}${checkHTML(x.check,x.id)}</div>`).join('')}</details>`).join('')}
      ${o?.good?`<p><b>What went well:</b> ${esc(o.good)}</p>`:''}${note}${next?`<button class="go" id="cn">${esc(next.activity==='topic'&&next.topic?cap(next.topic):book.contract.activities[next.activity])}</button><p class="soft small">${esc(next.reason)}</p>`:''}</section>`;
    checkEvents(el,all().filter(x=>x.check));if($('#cn',el))$('#cn',el).onclick=()=>begin1(next.activity,next.topic);
    if($('#ca',el))$('#ca',el).onclick=think;
  };
  const think=async()=>{
    draw(null,`<p class="soft" role="status">Looking at ${unknown.length===1?`"${esc(unknown[0].item)}"`:`the other ${unknown.length}`}. A few seconds…</p>`);
    try{const o=await investigate(unknown);if(!el.isConnected)return;const l=o.items.map(x=>{const log=logs.find(q=>q.id===x.id);know(log,x);found.push(log);return log});late(l);draw(o)}
    catch(e){if(el.isConnected){draw(null,`<p class="soft">${whyAI(e)}</p><button id="ca">Try again</button>`)}}
  };
  const mode=book.config?.analysis||'smart';
  if(unknown.length&&canAsk1()&&(mode==='always'||mode==='smart'&&ask))think();
  else draw(null,unknown.length&&canAsk1()?`<button id="ca">Explain ${unknown.length===1?`"${esc(unknown[0].item)}"`:`the other ${unknown.length}`} too</button>`:'');
}
/** The same for listening and reading, where the answers are not words of his memory. */
function examLogs(t,mine,rights,skill){
  const id=()=>new Date().toISOString().replace(/\D/g,'')+'-'+Math.random().toString(36).slice(2,6);
  return t.q.map((q,i)=>rights[i]?null:{id:id(),item:t.title,kind:q.t==='tfn'?'reading-tfn':skill,ask:q.s.replace(/\{.*?\}/,'____'),given:mine[i]?shown(q,t,mine[i]):'no idea',want:shown(q,t,goodAnswers(q)[0]),full:skill==='listening'?t.lines[q.line][1]:q.why||'',result:'wrong',slips:[]}).filter(Boolean);
}
function begin1(activity,topic){ // from the name of an activity to the activity
  if(activity==='topic'&&topic)return start('topic',slug(topic)); return start(activity==='topic'?'weak':activity);
}

/* ---------- the conversation ---------- */
const TALKS=[['Why do I fail?','What do I fail most, and why?'],['Ask me something','Ask me three questions about my hard words, one at a time.'],['Plan my day','What should I do today, and why?'],['Correct my English','I want to write you something, and you correct it.'],['Explain a word','Explain the difference between two words that I mix up.']];
const md1=t=>esc(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/(^|[\s(])\*([^*\n]+)\*/g,'$1<i>$2</i>').split(/\n+/).map(l=>/^\s*[-•*] /.test(l)?`<li>${l.replace(/^\s*[-•*] /,'')}</li>`:`<p>${l}</p>`).join('').replace(/(<li>.*?<\/li>)+/g,'<ul>$&</ul>');
const chatOf=()=>{const c=store.get('chat',null);return c?.date===today()?c:{date:today(),list:[],out:null}};
function flushChat(){ // one conversation is one file, not one for each message
  const c=store.get('chat',null);if(!c?.out)return;const o=c.out;c.out=null;store.set('chat',c);
  keep({date:o.date,round:'coach chat',chat:true,minutes:Math.max(1,Math.min(60,Math.round(o.secs/60))),answers:o.answers,...(o.wanted.length?{wanted:o.wanted}:{}),...(o.written.length?{written:o.written}:{}),...(o.notes.length?{coach_notes:o.notes}:{})});push().catch(()=>{});
}
addEventListener('visibilitychange',()=>{if(document.hidden&&cfg&&!demo)flushChat()});
function applyEffects(effects,c,secs){ // what the tools of the coach wanted to change. Here it really happens
  const o=c.out??={date:today(),secs:0,answers:[],wanted:[],written:[],notes:[]};o.secs+=secs;let said=[];
  const now={date:today(),round:'coach chat',chat:true,minutes:Math.round(secs/60*10)/10,answers:[]};
  for(const e of effects){
    if(e.type==='word'&&!saved.some(x=>low(x)===low(e.text))){o.wanted.push(e.text);saved.push(e.text);said.push(`On your list: ${e.text}`)}
    if(e.type==='answer'){o.answers.push({item:e.item,result:e.result,mode:'use'});now.answers.push(o.answers.at(-1));said.push(`${e.item}: ${e.result==='right'?'goes up':'comes back soon'}`)}
    if(e.type==='writing'){o.written.push({text:e.text,where:'app coach',errors:e.errors,now_right:[]});wroteOf({date:today(),written:[o.written.at(-1)]})}
    if(e.type==='note'){o.notes.push(e.text);said.push('I will remember that')}
  }
  absorb(now);return said;
}
const pencil=f=>f.errors.length?`<div class="pencil"><b>Your English: ${f.errors.length} ${f.errors.length===1?'mistake':'mistakes'}</b>${slipList(f.errors)}${f.better?`<p><b>Better:</b> ${esc(f.better)}</p>`:''}</div>`:`<p class="pencil well">✓ Well written.${f.better?` <span class="soft">More natural: ${esc(f.better)}</span>`:''}</p>`;
async function coachPage(first){
  if(!ai&&!demo)return coachNeeds(); await bankReady;if(!team.ready())return home('The coach is not here yet. Try again in a minute.','fb mid');
  if(R&&!R.page)return; const c=demo?{date:today(),list:[],out:null}:chatOf(), me=page('Coach',()=>{if(!demo)flushChat();home()},'reading chat'); let busy=false, last=Date.now();
  app.innerHTML=`<div id="cl" aria-live="polite"></div><form id="cf"><textarea id="ct" rows="1" aria-label="Your message" placeholder="Write in English. I correct it too." maxlength="1500"></textarea><button class="go" aria-label="Send"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>`;
  const hello=plan?.date===today()?plan.message:`I have your ${rows.length} words, your last ${tries.length} mistakes and your exam in front of me. Ask me anything.`;
  const act=a=>a?`<button class="act" data-act="${esc(a.activity)}" data-top="${esc(a.topic||'')}">${icon('bell',1)}<span><b>${esc(a.topic?cap(a.topic):book.contract.activities[a.activity])}</b><small>${esc(a.why)}</small></span></button>`:'';
  const draw=wait=>{
    $('#cl').innerHTML=`<div class="msg him">${kilo('happy')}<div>${md1(hello)}</div></div>`+c.list.map(m=>m.role==='user'?`<div class="msg me">${md1(m.text)}</div>${m.fix?pencil(m.fix):''}`:`<div class="msg him">${kilo('happy')}<div>${md1(m.text)}${act(m.act)}${m.said?.length?`<small class="done2">${m.said.map(esc).join(' · ')}</small>`:''}</div></div>`).join('')+(wait?`<div class="msg him">${kilo('think')}<div class="soft" role="status">Thinking…</div></div>`:'')+(!wait&&c.list.length<2?`<div class="pills wrap">${TALKS.map(([t],i)=>`<button type="button" data-q="${i}">${t}</button>`).join('')}</div>`:'');
    $('#cl').querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>send(TALKS[b.dataset.q][1],true));$('#cl').querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{if(!demo)flushChat();outside();begin1(b.dataset.act,b.dataset.top)});
    $('#cl').lastElementChild.scrollIntoView({block:'end'});
  };
  const send=async(text,preset)=>{
    if(busy||!text.trim())return;busy=true;c.list.push({role:'user',text:text.trim()});draw(true);
    try{
      const check1=!demo&&nw(text)>2&&!TALKS.some(x=>x[1]===text)&&!preset?team.correct(text).catch(e=>{console.error(e);return null}):null;
      const [o,fixed]=demo?await new Promise(r=>setTimeout(()=>r([SAMPLE_CHAT(text),null]),800)):await Promise.all([team.chat(c.list),check1]), secs=Math.min(180,Math.round((Date.now()-last)/1000));last=Date.now();
      if(fixed?.english)o.effects.push({type:'writing',text:fixed.text,errors:fixed.errors});const said=applyEffects(o.effects,c,secs), a=o.effects.find(e=>e.type==='activity');if(fixed?.english)c.list.at(-1).fix={errors:fixed.errors,better:fixed.better};c.list.push({role:'model',text:o.text,...(a?{act:{activity:a.activity,topic:a.topic,why:a.why}}:{}),...(said.length?{said}:{})});c.list=c.list.slice(-40);if(!demo)store.set('chat',c);
      if(R===me)draw();
    }catch(e){console.error(e);c.list.pop();if(R===me){draw();$('#ct').value=text;$('#cl').insertAdjacentHTML('beforeend',`<p class="err">${whyAI(e)} Your message is still here.</p>${/mistake|error|wrong|fail|how many/i.test(text)?'<p>Your numbers do not need Gemini. They are always here:</p><button class="go" id="cnum">Your mistakes, counted</button>':''}`);if($('#cnum'))$('#cnum').onclick=()=>home(null,'','mistakes');$('#cl').lastElementChild.scrollIntoView({block:'end'})}}
    busy=false;
  };
  const t=$('#ct');t.oninput=()=>{t.style.height='auto';t.style.height=Math.min(180,t.scrollHeight+4)+'px'};t.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(hover:hover)').matches){e.preventDefault();$('#cf').requestSubmit()}};
  $('#cf').onsubmit=e=>{e.preventDefault();const v=t.value;t.value='';t.style.height='auto';send(v)};
  draw();if(first)send(first,true);
}
function coachNeeds(){page('Coach',()=>home());app.innerHTML=`<div class="end">${kilo('think')}<h2>Your coach needs a key</h2><p>It answers with your whole memory in front: your words, your mistakes and your exam. It uses your free Gemini key on this device.</p></div><button class="go" id="k1">Add my key</button><button id="k2" style="width:100%;text-align:center;margin-top:10px">Or copy "study" for my tutor in Antigravity</button>`;$('#k1').onclick=()=>{setup();$('#ak')?.scrollIntoView({block:'center'});$('#ak')?.focus()};$('#k2').onclick=e=>copyTo(e.currentTarget,'study')}
const coachCard=()=>{ // on the first screen: what matters today, and one button
  const p=plan?.date===today()?plan:null, name=p?p.pick.activity==='topic'&&p.pick.topic?cap(p.pick.topic):book.contract?.activities[p.pick.activity]:'';
  return p&&name?`<section class="coach1"><h2>${esc(p.headline)}</h2><p>${esc(p.message)}</p><div class="row"><button class="go" data-act1="1">${esc(name)}</button><button data-m="coach">Ask the coach</button></div><p class="soft small">${esc(p.pick.why)}</p></section>`:'';
};
const inFocus=r=>plan?.date===today()&&plan.focus.some(x=>norm(x)===norm(r.item)); // the words that the coach chose this morning go first
