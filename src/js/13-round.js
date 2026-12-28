/* ---------- a round ---------- */
let R=null;
const lateDays=r=>Math.min(10,Math.max(0,(new Date(today())-new Date(r.next))/864e5));
const weight1=r=>NEED[state(r)]*3+lateDays(r)*.2+(inFocus(r)?1.2:0)+topicNeed(r)*1.5, rank=a=>[...a].sort((x,y)=>weight1(y)-weight1(x));
const due=()=>rows.filter(r=>r.next<=today()&&!held(r)), doneToday=r=>(r.history||[]).at(-1)?.[0]===today();
const target1=()=>{const l=rows.flatMap(r=>r.history).filter(x=>x[0]>=plus(today(),-10)).map(x=>x[1]), a=l.length<20?.7:l.filter(x=>x==='right').length/l.length;return a>=.8?4:a<.5?2:3}; // the level of the new words follows his results
function fresh(n,f=()=>true){ // new items: what is already waiting for today, then his own material and new material, near his level
  const t=target1(), near=l=>l.map(r=>[Math.abs((LV.indexOf(r.cefr)+1||4)-t)-topicNeed(r)+Math.random()*1.6,r]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]), q=[near(queue.filter(q=>q.source)),near(queue.filter(q=>!q.source))], two=q[0].concat(q[1]).map((_,i)=>[q[0][i],q[1][i]]).flat().filter(Boolean);
  const a=[...rows.filter(r=>!r.history.length&&!held(r)),...two].filter(f),out=[],c={};
  for(const cap of [2,99])for(const r of a){if(out.length>=n)break;if(out.includes(r)||(c[r.type]||0)>=cap)continue;out.push(r);c[r.type]=(c[r.type]||0)+1}
  return out;
}
// Sentences to repair or to write from the audio. They train his writing and his ear, so any word is good for them.
function sentences(n,kind,f=()=>true){
  const has=(r,k)=>ways(r).some(w=>w.kind===k), known=mix(rows.filter(r=>r.history.length&&!held(r))), know=[...known.filter(f),...mix([...rows,...queue].filter(f)),...known], more=mix([...rows,...queue]).slice(0,120), pool=[...know,...more], out=[], used=new Set(), hard=repair1()>=2.4;
  if(kind!=='dictate')pool.sort((a,b)=>verbNeed(b)-verbNeed(a)); // first, the tenses that he fails
  for(let i=0;out.length<n&&i<pool.length*2;i++){const r=pool[i%pool.length], k=kind||(hard?(out.length%3===2?'fix':'verbs'):(out.length%3===2?'verbs':'fix'));if(used.has(r)||!has(r,k))continue;used.add(r);out.push({r,kinds:[k]})}
  return out;
}
async function start(mode,topic,push=0){
  if(mode==='coach')return coachPage();if(mode==='ten'){if(R&&!R.page)return;if(R)outside();return ten()}
  if(!Object.keys(bank).length&&!demo){const el=$('#wait1')||document.createElement('p');el.id='wait1';el.className='soft';el.textContent='Getting your exercises…';app.prepend(el);await bankReady;el.remove()}
  if(/^best:/.test(mode)){if(R&&!R.page)return;const [,a,m]=mode.split(':');return trainBest(a,+m||0)}
  if(R&&!R.page||mode==='fresh')return mode==='fresh'?freshRound():0;if(R)outside(); if(['ielts','listening','speaking','writing','weekly','practise','exam','words','progress','session','full','sounds','mistakes'].includes(mode)){scrollTo(0,0);return home(null,'',mode)}
  if(mode==='learn')return teachList(saved,'words');if(mode==='numbers')return numbers();if(mode==='hear'){await bankReady;const t=nextEar()||pick1(listens);return t?listening(t):home('The listenings are not here yet. Try in a minute.','fb mid')}
  if(/^talk-/.test(mode)||mode==='desk'){await bankReady;if(!prompts.part1.length)return home('The topics are not here yet. Try in a minute.','fb mid');return mode==='desk'?desk('para'):speaking(mode.slice(5))}
  let list=[],cards=[],more=[],title='',kinds=null,exam=false,head=null; const old=R;R={push,heat:0};
  const seen=rows.filter(r=>r.history.length&&!held(r)), lab=r=>(GRAM(r)&&r.type!=='concept'||r.type==='connector')&&exs(r).length>1;
  if(mode==='today'){list=rank(due().filter(r=>r.history.length)).slice(0,8);const extra=mix(seen.filter(r=>r.next>today()&&!doneToday(r))).slice(0,1);cards=fresh(Math.max(Agent.newOfTen(rows,today()),9-list.length-extra.length));list=[...list,...extra];more=[...sentences(1),...(canSpeak?sentences(1,'dictate'):[])];title="Today's round"}
  if(mode==='new'){cards=fresh(6);title='New words'}
  if(mode==='weak'){list=rank(seen.filter(r=>['not clear','struggling'].includes(state(r)))).slice(0,12);title='Hard ones'}
  if(mode==='listen'){list=mix(rank(seen.filter(typable)).slice(0,24)).slice(0,5);kinds=['listen'];more=canSpeak?sentences(5,'dictate'):[];title='Listen and write'}
  if(mode==='write'){more=sentences(8);title='Repair shop'}
  if(mode==='lab'){list=rank(seen.filter(lab)).slice(0,7);cards=fresh(Math.max(2,10-list.length),lab);kinds=['order','turn','pick','why','gap','verbs','use'];title='Grammar lab'}
  if(mode==='set'){const {f,n=10}=topic;kinds=topic.kinds||null;list=mix(rank(seen.filter(f)).slice(0,Math.ceil(n*1.6))).slice(0,n);if(topic.news)list=list.slice(0,n-topic.news);cards=fresh(Math.max(Math.min(3,n),n-list.length),f);if(list.length+cards.length<4&&!topic.more)list=seen.filter(f);more=(topic.more||[]).flatMap(k=>sentences(k.n,k.kind,f));title=topic.title}
  if(mode==='test'){list=mix(rank(seen.filter(r=>exs(r).length>1)).slice(0,30)).slice(0,12);exam=true;title=topic==='sunday'?'Sunday language':'No-help test'}
  if(mode==='check'){list=mix(queue).slice(0,12);title='What do I know?'}
  if(mode==='topic'){const f=r=>slug(r.topic||'other')===topic;list=rank(seen.filter(f)).slice(0,8);cards=fresh(Math.max(2,10-list.length),f);title=[...rows,...queue].find(f)?.topic||'Topic';title=cap(title)}
  R=old;
  if(mode==='test'&&list.length<6)return home('The test needs six words that you have already practised. Do a few rounds first.','fb mid');
  if(!list.length&&!cards.length&&!more.length){home(mode==='weak'?'Nothing is hard right now. Learn some new words.':'There is nothing here yet.');return}
  const steps=mix(list.map(r=>mode==='check'?{r,kind:'meaning',first:true,idk:true}:{r,...(kinds?{kinds}:{})}));
  cards.forEach((r,i)=>{const at=Math.min(steps.length,i*3);steps.splice(at,0,{r,kind:'card'});steps.splice(Math.min(steps.length,at+3),0,{r,first:true,...(kinds&&mode!=='listen'?{kinds}:{})})});
  more.forEach((s,i)=>steps.splice(['write','listen'].includes(mode)?mode==='listen'?Math.min(steps.length,i*2+1):steps.length:Math.min(steps.length,4+i*5),0,s));
  begin({mode,title,exam,push,steps,plan:slim(steps),i:0,answers:[],sent:0,total:list.length+cards.length+more.length});
}
const slim=steps=>steps.map(({r,ex,...x})=>({...x,item:r.item})), scored=()=>R.answers.filter(a=>!a.bonus);
function begin(x){
  document.body.classList.remove('home','setup');
  R={id:Math.random().toString(36).slice(2),kinds:[],heat:0,flow,...x,t:Date.now()};flow=R.flow||null;plates=R.exam?[]:scored().map(a=>a.result);document.body.classList.toggle('exam',!!R.exam);
  document.body.classList.add('playing');$('#quit').hidden=false;$('#set').hidden=true;$('#title').textContent=R.title;guard();show();
}
// A round he left. From the beginning: the same questions, nothing answered.
function resume(p,restart){
  const get=l=>l.map(({item,...x})=>({...x,r:find(item)})), all=get(restart?p.plan:p.steps), at=restart?0:p.i;
  const steps=all.filter(x=>x.r), i=all.slice(0,at).filter(x=>x.r).length;
  if(!steps.length||i>=steps.length){setPaused(paused.list.filter(x=>x.id!==p.id),true);return home('The words of that round have changed, so I took it off the list.')}
  begin({...p,steps,i,answers:restart?[]:p.answers,sent:restart?0:p.sent});
  autosave(0);
}
const snap=()=>{const {id,mode,title,exam,push,plan,i,answers,sent,total,flow}=R;return{flow,id,mode,title,exam,push,plan,i,answers,sent,total,steps:slim(R.steps),date:today()}};
function autosave(next){if(!R||R.practice)return;const p=snap();p.i+=next;setPaused([p,...paused.list.filter(x=>x.id!==p.id)])} // only on this device, in case he closes the page
const minutes=()=>Math.max(1,Math.min(60,Math.round((Date.now()-R.t)/6e4)));
const guard=()=>{if(!history.state?.wg)history.pushState({wg:1},'')};
addEventListener('popstate',()=>{if(R){guard();leave()}}); // the Back button of the phone
function leave(){
  const n=scored().length-R.answers.slice(0,R.sent).filter(a=>!a.bonus).length, d=$('#leave');
  if(R.page)return R.quit();
  if(R.reading){if(!$('#rq :checked')&&![...document.querySelectorAll('#rq input[type=text]')].some(x=>x.value.trim())||R.answered)return home(null,'',BACK[R.how]||'ielts');const w=$('#wd');w.innerHTML='<h2>Leave this text?</h2><p>Your answers here are not saved.</p><div class="row" style="margin-top:14px"><button id="wx" class="go">Keep reading</button><button id="wl1">Leave</button></div>';$('#wx').onclick=()=>w.close();$('#wl1').onclick=()=>{w.close();home(null,'',BACK[R.how]||'ielts')};if(!w.open)w.showModal();return}
  if(R.practice||(!R.i&&!R.answers.length))return home();
  $('#lm').textContent=n?`You have ${n} new ${n===1?'answer':'answers'} in "${R.title}".`:`You have no new answers in "${R.title}".`;
  if(!d.open)d.showModal();
}
$('#lstay').onclick=()=>$('#leave').close();
$('#lsave').onclick=async()=>{
  $('#leave').close(); const p=snap(), part=R.answers.slice(R.sent); p.i=R.i+(R.answered?1:0);
  if(part.length){const data=pack(today(),R.title,minutes(),part);keep(data);absorb(data)}
  p.sent=p.answers.length;
  setPaused(p.i<p.steps.length?[p,...paused.list.filter(x=>x.id!==p.id)]:paused.list.filter(x=>x.id!==p.id),true);
  home(null,'','today');const el=document.createElement('p');el.className='fb';el.setAttribute('role','status');el.textContent='Saving…';app.prepend(el);await save(el);
};
$('#llose').onclick=()=>{
  $('#leave').close(); const p={...snap(),steps:R.plan,i:0,answers:[],sent:0};
  setPaused([p,...paused.list.filter(x=>x.id!==p.id)],true);home(null,'','today');
};
const waiting=()=>R.steps.slice(R.i+(R.answered?1:0)).filter(x=>x.again);
function progress(fresh){
  const done=scored(), back=waiting().length, left=Math.max(0,R.total-done.length);
  bar(R.total,fresh); say(`${done.length} of ${R.total} done${back?`, ${back} to repeat`:''}`);
  $('#seg').innerHTML=done.map(a=>`<i class="${R.exam?'done1':a.result}"></i>`).join('')+Array.from({length:left},(_,i)=>`<i class="${i===0&&!R.answered?'now':''}"></i>`).join('')+'<i class="back"></i>'.repeat(back);
}
const ABOUT=['something that happened to you this week','your city','a person in your family','a problem at your university','the weather in your country','a film or a series','your last trip','food','your plans for next year','something that annoys you','technology','a sport','money','a friend','an animal','your childhood','a job you would like','the environment','music','health'];
function show(){
  const q=R.steps[R.i]; if(!q)return finish();
  resolve(q); R.answered=false; progress(); scrollTo(0,0);
  const r=q.r, x=q.ex, tag=R.exam?'':q.goal?'<p class="tag">Now with the word I wanted</p>':q.again&&!q.practice?`<p class="tag">${q.n>1?'One more try':'Second try'}${x&&q.x!==q.not?', in another sentence':''}</p>${q.was&&(!x||q.x===q.not)?`<p class="soft small">Last time: ${esc(q.was)}</p>`:''}`:'';
  const top=t=>`<div class="qtop"><p class="kind">${t}</p>${helpButton(q)}</div>`, use=`<p class="ask">Use: <b>${esc(r.item)}</b></p>`;
  const buttons=o=>`<div class="opts">${o.map((x,i)=>`<button data-i="${i}" data-n="${i+1}">${esc(x)}</button>`).join('')}</div>`, idk='<button id="idk" style="width:100%;text-align:center">No idea</button>';
  const choice=(html,opt,good,done)=>{ // four options, one right
    app.innerHTML=tag+html+buttons(opt)+idk;
    const off=()=>{app.querySelectorAll('.opts button').forEach(x=>x.disabled=true);$('#idk').hidden=true;if(!R.exam)app.querySelector(`[data-i="${opt.indexOf(good)}"]`).classList.add('ok')};
    app.querySelectorAll('.opts button').forEach((b,i)=>b.onclick=()=>{off();const ok=opt[i]===good;if(!ok&&!R.exam)b.classList.add('no');done(ok,opt[i],i)});
    $('#idk').onclick=()=>{off();done(false,'no idea',-1)};
  };
  const area=(label,text='',btn='Check')=>`<form id="f"><label for="a">${label}</label><textarea id="a" rows="3" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">${esc(text)}</textarea><div class="row" id="bt">${btn}</div></form>`;
  const typing=()=>{const a=$('#a');if(matchMedia('(hover:hover)').matches)a.focus();a.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('#f').requestSubmit()}};return a};
  const warn=(a,t)=>{a.dataset.w=1;let p=$('#ch');if(!p){p=document.createElement('p');p.id='ch';p.className='err';$('#f').prepend(p)}p.textContent=t};

  if(q.kind==='card'){
    app.innerHTML=`<p class="kind new1">${topicIcon(r.topic||'')}<span>New ${esc(r.type)}${lv(r.cefr)}<br><small>${esc(r.topic||'')}</small></span></p><p class="word">${esc(r.item)}</p>${sound(r.item,spoken(r))}<p class="ask">${esc(r.meaning)}</p>${lesson(r)}${r.example?`<div class="fb"><b>Example</b>${reader(r.example)}${hearAll(r.example)}</div>`:''}${extra(r)}${contrast(r)}${guideName(r.topic,r)?helpButton({r,kind:'order'}):''}${guide(r.item,r.example)}<div class="dock solo"><div><button class="go next" id="next" style="margin:0">Got it</button></div></div>`;
    $('#next').onclick=()=>{R.i++;autosave(0);show()};return;
  }
  if(q.kind==='meaning'||q.kind==='choose'){
    const f=q.kind==='meaning'?x=>x.meaning:x=>x.item, opt=mix([r,...others(r,f)]);
    return choice(q.kind==='meaning'?`${top('What does it mean?')}<p class="word">${esc(r.item)}</p>${sound(r.item,spoken(r))}`:`${top('Which one is it?')}<p class="ask">${esc(r.meaning)}</p>`,opt.map(f),f(r),(ok,given,i)=>result(q,ok?'right':'wrong',ok?{}:{picked:opt[i],given}));
  }
  if(q.kind==='say')return choice(`${top('What would you say?')}<p class="ask">${esc(x.s)}</p>`,mix([r.item,...x.no]),r.item,(ok,given)=>result(q,ok?'right':'wrong',ok?{}:{given,picked:find(given),want:r.item,whole:x.s,noAsk:given==='no idea',task:`What would you say in this situation? ${x.s}`}));
  if(q.kind==='pick'){
    const ask=x.s.endsWith('? {}'), fill=o=>ask?`${x.s.slice(0,-3)} ${o}`:x.s.replace('{}',()=>o);
    return choice(`${top(ask?'Think and choose':'Which one fits?')}<p class="ask">${ask?esc(x.s.slice(0,-3)):esc(x.s).replace('{}','<b>________</b>')}</p>`,mix([x.a,...x.no.map(o=>o[0])]),x.a,(ok,given)=>result(q,ok?'right':'wrong',{given,want:x.a,reasons:x.no,noAsk:given==='no idea',hisFull:fill(given),task:'Choose the option that completes the sentence.',wantFull:fill(x.a)}));
  }
  if(q.kind==='why'){
    q.w??=Math.random()*x.no.length|0;const [bad,why1]=x.no[q.w];
    return choice(`${top('Why is this wrong?')}<p class="ask">${esc(x.s).replace('{}',()=>`<s class="bad">${esc(bad)}</s>`)}</p>`,mix(x.no.map(o=>cap(o[1]))),cap(why1),(ok,given)=>result(q,ok?'right':'wrong',{given,want:cap(why1),reasons:x.no,noAsk:given==='no idea',hisFull:given,task:`Why is "${bad}" wrong in this sentence? ${x.s.replace('{}',()=>bad)}`,wantFull:cap(why1)}));
  }
  if(q.kind==='order'){
    const want=fullOf(x), words=want.split(/\s+/); let left=mix(words.map((w,i)=>({w,i}))), put=[];
    app.innerHTML=tag+top('Put the sentence in order')+use+`<p class="soft">${esc(r.meaning)}</p><div class="tiles line" id="put"></div><div class="tiles" id="left"></div><button class="go" id="ok" disabled>Check</button>`;
    const draw=()=>{for(const [id,a,b] of [['#put',put,left],['#left',left,put]]){$(id).innerHTML=a.map((x,i)=>`<button data-i="${i}">${esc(x.w)}</button>`).join('');$(id).querySelectorAll('button').forEach((e,i)=>e.onclick=()=>{b.push(...a.splice(i,1));draw()})}$('#ok').disabled=left.length>0};draw();
    $('#ok').onclick=async()=>{app.querySelectorAll('.tiles button').forEach(x=>x.disabled=true);$('#ok').hidden=true;$('#left').hidden=true;const given=put.map(x=>x.w).join(' ');
      let c=given===want?'right':'wrong',o={given,want,whole:1,task:`Put the words in order. Use: ${r.item}`,hisFull:given,wantFull:want};if(c==='wrong'){const v=await second(q,o);if(v===null)return;if(v?.valid){c='right';o.also1=v.note}else if(v)o.no=v.note}result(q,c,o)};return;
  }
  if(q.kind==='fix'||q.kind==='verbs'){
    const want0=fullOf(x), V=q.kind==='verbs'?[...x.s.matchAll(VERB)]:[]; if(q.typo===undefined)q.typo=(q.kind==='fix'?q.l>1||q.again:q.l>=4)?typo(want0):null;
    // his starting text: no capitals, no punctuation, one slip and the verbs without conjugating
    let base=q.kind==='verbs'?x.s.replace(VERB,(_,b)=>'\u0003'+b+'\u0004'):want0; if(q.typo&&q.kind==='fix')base=want0.split(' ').map((w,i)=>i===q.typo[0]?q.typo[1]:w).join(' ');
    if(q.typo&&q.kind==='verbs'){const g=tokens(wants(x)[0])[q.typo[0]];if(g&&g.v<0)base=base.replace(new RegExp('(^| )'+g.w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?= |$)'),(_,p)=>p+q.typo[1]);else q.typo=null}
    const text=flat(base), start=text.replace(/[\u0003\u0004]/g,''), commas=(want0.match(/,/g)||[]).length;
    const todo=[V.length?`${V.length} ${V.length===1?'verb':'verbs'} to put in the right form`:'',q.typo?'1 spelling mistake':'','capitals',commas?`${commas} ${commas===1?'comma':'commas'}`:'','final punctuation'].filter(Boolean);
    app.innerHTML=tag+top('Repair the sentence')+`<p class="ask" id="src">${esc(start)}</p><ul class="todo">${todo.map(t=>`<li>${t}</li>`).join('')}</ul>`+area('Your sentence',start,`${R.exam||!(V.length||q.typo)?'':'<button type="button" id="hint">Show me where</button>'}<button class="go" style="margin:0${R.exam||!(V.length||q.typo)?';grid-column:1/-1':''}">Check</button>`);
    const a=typing(); let helped=false;
    if($('#hint'))$('#hint').onclick=()=>{helped=true;$('#hint').disabled=true;const slip=q.typo&&low(q.typo[1]).replace(/[.,?!']/g,'');$('#src').innerHTML=esc(text).replace(/\u0003/g,'<mark>').replace(/\u0004/g,'</mark>').split(' ').map(w=>slip&&w===esc(slip)?`<mark>${w}</mark>`:w).join(' ')};
    $('#f').onsubmit=e=>{e.preventDefault();if(a.disabled)return;const given=tidy(a.value);if(!given)return warn(a,'Write the whole sentence.');
      const b=best(given,q.kind==='verbs'?wants(x):[want0],r.item.slice(0,60),false);
      if(b.odd.length&&!a.dataset.w)return warn(a,'Some words are missing or different. Keep the same words, and change only the form of the verbs, the spelling, the capitals and the punctuation. Then check again.');
      a.disabled=true;$('#bt').hidden=true;if($('#ch'))$('#ch').remove();const er=b.er.filter(e=>e.wrong!==e.right), n=todo.length;
      result(q,er.length?'wrong':helped?'unsure':'right',{given,want:b.want,whole:1,helped,why:x.why,task:'Write the sentence with the right verbs, spelling, capitals and punctuation.',hisFull:given,wantFull:b.want,score:er.length?`${Math.max(0,n-new Set(er.map(e=>e.kind==='verb tense'?'v'+e.v:e.kind+e.rule)).size)} of ${n} repaired`:'',form:{text:given,errors:er.map(({v,...e})=>e)},lost:er.filter(e=>e.kind==='verb tense').map(e=>e.v)})};return;
  }
  if(q.kind==='dictate'){
    const want=fullOf(x), v=anyVoice(Math.random()+'');
    app.innerHTML=tag+`<div class="qtop"><p class="kind">Write the sentence you hear</p></div><div class="play"><button id="v">Hear it</button><button id="sl">Slowly</button></div>`+area('The sentence','','<button class="go" style="margin:0;grid-column:1/-1">Check</button>')+`<p class="soft small">Every word counts, and so does its spelling. Capitals and punctuation do not count here.</p>`;
    const a=typing();$('#v').onclick=()=>{speak(want,.95,v);a.focus()};$('#sl').onclick=()=>speak(want,.6,v);speak(want,.95,v);
    $('#f').onsubmit=e=>{e.preventDefault();if(a.disabled)return;const given=tidy(a.value);if(!given&&!a.dataset.w)return warn(a,'Write what you heard, even if it is only a part.');
      a.disabled=true;$('#bt').hidden=true;if($('#ch'))$('#ch').remove();const b=best(given||'-',[want],'',true), er=b.er.filter(e=>e.wrong!==e.right);
      result(q,!er.length?'right':er.length===1&&/spelling|punctuation/.test(er[0].kind)?'unsure':'wrong',{given,want,whole:1,noAsk:1,form:{text:given,errors:given?er:[]},silent:er.length>2})};return;
  }
  if(q.kind==='use'){
    q.about??=ABOUT[Math.random()*ABOUT.length|0];
    app.innerHTML=tag+top('Write your own sentence')+use+`<p class="soft">${esc(r.meaning)}</p><p>Write about <b>${esc(q.about)}</b>, or anything you like. Eight words or more.</p>`+area('Your sentence','','<button type="button" id="skip">Skip</button><button class="go" style="margin:0">Check</button>');
    const a=typing();$('#skip').onclick=()=>{R.total=Math.max(0,R.total-(q.again?0:1));R.steps.splice(R.i,1);show()};
    $('#f').onsubmit=async e=>{e.preventDefault();if(a.disabled)return;const given=tidy(a.value);if(nw(given)<5)return warn(a,'Write a complete sentence, with five words or more.');
      a.disabled=true;$('#bt').hidden=true;const round=R,w=document.createElement('p');w.className='soft';w.setAttribute('role','status');w.textContent='Reading your sentence…';app.append(w);
      let o;try{o=await judgeUse(r,given)}catch{} w.remove();if(R!==round||R.steps[R.i]!==q)return;
      if(!o){a.disabled=false;$('#bt').hidden=false;return warn(a,'Gemini did not answer. Try again, or press Skip.')}
      const er=(o.errors||[]).map(x=>({rule:tidy(x.rule),kind:x.kind,wrong:tidy(x.wrong),right:tidy(x.right)})).filter(x=>x.wrong&&x.right&&x.rule&&x.wrong!==x.right&&given.includes(x.wrong));
      result(q,!o.uses?'wrong':er.length?'unsure':'right',{given,whole:1,own:1,noAsk:1,use:o,form:{text:given,errors:er}})};return;
  }
  // one word or a few words in a gap, or a word he has to remember
  const turn=q.kind==='turn', m=(q.kind==='gap'||turn)&&x?x.s.match(GAP):null, g=m?{before:x.s.slice(0,m.index),after:x.s.slice(m.index+m[0].length),answer:m[1].split('/')[0],x}:null, list=m?m[1].split('/'):[core(r)], clue=m?.[2]||'', strict=!!g&&(GRAM(r)||turn);
  const want=list[0], v=anyVoice(Math.random()+''), hint=want.split(' ').map(w=>w[0]+'_'.repeat(Math.max(1,w.length-1))).join(' '), easy=(q.l||2)<=2, showM=strict||R.exam||(q.l||2)<4; // in the test the meaning is the question, but there is no letter
  const about=g?`${strict&&(q.l||2)<4&&!R.exam||turn&&!GRAM(r)?`<p class="soft">${GRAM(r)?'Structure':'Use'}: <b>${esc(r.item)}</b></p>`:''}${!strict&&showM?`<p class="soft">${esc(r.meaning)}${easy&&!R.exam?`. It starts with <b>${esc(want[0])}</b>`:''}</p>`:''}${clue?`<p class="clue">${clue.split(', ').map(c=>`<span>${esc(c)}</span>`).join('')}</p>`:''}`:'';
  app.innerHTML=tag+(g?top(turn?'Say it another way':'Complete the sentence')+(turn?`<p class="from">${esc(x.from)}</p>`:'')+`<p class="ask">${esc(g.before)}<b>________</b>${esc(g.after)}</p>${about}`:q.kind==='listen'?`<div class="qtop"><p class="kind">Write what you hear</p></div><div class="play"><button id="v">Hear it</button><button id="sl">Slowly</button></div>`:`${top('What do we call this?')}<p class="ask">${esc(r.meaning)}</p><p class="soft">${esc(r.type)}, starts with <b>${esc(want[0])}</b></p>`)+`<form id="f"><label for="a">${nw(want)>2&&g?'The missing words':'Your answer'}</label><input id="a" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"><p class="soft" id="h" hidden>Hint: ${showM||!g?'':`${esc(r.meaning)}. `}<b>${esc(hint)}</b></p><div class="row" style="margin-top:12px">${R.exam?'':`<button type="button" id="hint">${q.kind==='listen'?'Meaning':'Hint'}</button>`}<button type="submit" class="go" style="margin:0${R.exam?';grid-column:1/-1':''}">Check</button></div></form>`;
  let helped=false; const a=$('#a'); if(matchMedia('(hover:hover)').matches)a.focus();
  if(q.kind==='listen'){$('#v').onclick=()=>{speak(spoken(r),.95,v);a.focus()};$('#sl').onclick=()=>speak(spoken(r),.6,v);speak(spoken(r),.95,v);$('#h').innerHTML='Meaning: <b>'+esc(r.meaning)+'</b>'}
  if($('#hint'))$('#hint').onclick=()=>{if(q.kind!=='listen')helped=true;$('#h').hidden=false;a.focus()};
  $('#f').onsubmit=async e=>{e.preventDefault();if(a.disabled)return;
    if(!a.value.trim()&&!a.dataset.w){a.dataset.w=1;a.placeholder='Write something, or press Check again';return}
    const typed=tidy(a.value).replace(/[.!?]$/,''), fill=x=>g?tidy(g.before+' '+x+(/^[\w]/.test(g.after)?' ':'')+g.after).replace(/ ([.,?!;:])/g,'$1'):x, starts=!!g&&(!g.before.trim()||/[.?!] $/.test(g.before));
    const slips=good=>{const er=formErrors(typed,good,starts,!g);return er.length?{text:fill(typed),errors:er}:null};
    const rankC={right:2,unsure:1,wrong:0}, [c0,w0]=list.flatMap(w=>[[check(typed,w,strict),w],...(/'/.test(typed+w)?longer(typed).flatMap(t=>longer(w).map(y=>[check(t,y,true)==='right'?'right':'wrong',w,1])):[])]).sort((p,q)=>rankC[q[0]]-rankC[p[0]])[0];
    let c=c0, form=null, alt=null, no='', also=null, wait=false, also1='', whole=strict?{task:turn?`Say the same as: "${x.from}". The structure to practise is: ${r.item}.`:`Complete the sentence. The structure to practise is: ${r.item}.${clue?` Words to use: ${clue}`:''}`,hisFull:fill(typed),wantFull:fill(want)}:{};
    const listed=list.some(w=>check(typed,w,strict)!=='wrong'), form1=c==='wrong'&&g&&!strict&&typed&&sameWord(typed,want,r); // the right word in the wrong form
    if(form1){c='unsure';form={text:fill(typed),errors:[{rule:'verb or word form: '+low(want),kind:'verb form',wrong:typed,right:want}]}}
    if(c==='wrong'&&typed&&!strict&&q.kind!=='listen')alt=valid(r,typed,g);
    if(c==='wrong'&&typed&&strict){const o=await second(q,whole);if(o===null)return;if(o?.valid){c='right';also1=o.note}else if(o)no=o.note}
    else if(c==='wrong'&&typed&&!alt&&ai&&!demo&&!R.exam&&q.kind!=='listen'){
      const round=R;a.disabled=true;$('#f .row').hidden=true;const w=document.createElement('p');w.className='soft';w.setAttribute('role','status');w.textContent='Checking if your answer is also right…';app.append(w);
      try{
        const o=await judge(r,typed,g), base=tidy(o.base)||typed;
        if(o.valid&&norm(base)!==norm(r.item)){
          const y={answer:base,cefr:o.cefr,gap:g?.x.own?tidy(o.form):'',note:tidy(o.note),by:1};r.also=[...(r.also||[]),y];also=y;
          alt=g&&!(o.fits&&check(typed,o.form||typed)!=='wrong')?{a:y,fits:false,form:!!o.form,good:tidy(o.form)||base}:{a:y,fits:true,good:g?tidy(o.form)||typed:base.replace(/^(to|a|an|the) /i,'')};
        }else no=o.note;
      }catch{wait=true} // no quota, no connection or no clear answer: it waits, and counts for nothing until somebody decides
      w.remove();if(R!==round||R.steps[R.i]!==q)return; // he left while it was checking
    }
    if(c!=='wrong'&&!form&&!also1&&listed)form=slips(w0);else if(alt?.fits)form=slips(alt.good);
    if(form&&c!=='wrong')c='unsure';
    if(c==='right'&&helped)c='unsure';
    a.disabled=true;$('#f .row').hidden=true;$('#h').hidden=true;
    result(q,c,{given:typed,want:c==='wrong'||also1?want:w0,helped,form,alt,no,also,also1,wait,gap:g,target:g?.answer||'',sentence:alt?.fits&&(g?fill(alt.good):null),...whole,form1});
  };
}
const cap=s=>s[0].toUpperCase()+s.slice(1);
// A second opinion before saying that a sentence is wrong. undefined: there is none. null: he left while it was thinking.
async function second(q,o){
  if(!ai||demo||R.exam||allResting()||!o.hisFull)return undefined;
  const round=R,w=document.createElement('p');w.className='soft';w.setAttribute('role','status');w.textContent='Checking if your answer is also right…';if($('#a')){$('#a').disabled=true;$('#f .row').hidden=true}app.append(w);
  let v;try{v=await judgeWhole(o)}catch{} w.remove();return R!==round||R.steps[R.i]!==q?null:v;
}
function formErrors(typed,want,starts,alone){ // what is wrong in the way he wrote a word that is right. Alone, with no sentence, a first capital is fine
  const cut=x=>x.replace(/^(to|a|an|the) /i,'');let mine=cut(typed),good=cut(tidy(want)),er=[];if(/^be /.test(good)&&!/^be /i.test(mine))good=good.slice(3);if(alone&&mine[0]!==good[0]&&low(mine[0]||'')===good[0])mine=good[0]+mine.slice(1);if(mine===good)return er;
  const x=mine.split(' '),y=good.split(' ');if(x.length!==y.length)return[{rule:'spelling: '+low(good),kind:'spelling',wrong:mine,right:good}];
  y.forEach((w,i)=>er.push(...(wordErrors(x[i],w,starts&&i===0)||[{rule:'spelling: '+low(w),kind:'spelling',wrong:x[i],right:w}])));return er;
}
const extra=r=>`${r.parts?`<p><b>Built from:</b> ${esc(r.parts)}</p>`:''}${r.collocations?`<p><b>Goes with:</b> ${esc(r.collocations)}</p>`:''}${r.watch_out?`<p><b>Watch out:</b> ${esc(r.watch_out)}</p>`:''}`;
const small=(t,s=t)=>lazy(small,t,[t,s],`<span class="mini">${soundOf(t,0)||soundOf(t,1)?`<span class="ipa">${both(us=>{const s=soundOf(t,us);return s?`${guess(t)}/${esc(clean(s))}/`:''})}</span>`:''}${canSpeak?`<button data-ipa data-say="${esc(s)}" aria-label="Hear ${esc(t)}">${icon('sound')}</button>`:''}</span>`);
const contrast=(r,skip)=>{const l=(r.also||[]).filter(a=>a.answer!==skip);return l.length?`<details><summary>Other ways to say it (${l.length})</summary><ul class="alts">${l.map(a=>`<li><b>${esc(a.answer)}</b>${lv(a.cefr)}${small(a.answer)}${esc(a.note)}</li>`).join('')}</ul></details>`:''};
const slipList=er=>er.length?`<ul class="fix">${er.map(e=>`<li><s>${esc(e.wrong)}</s> <b>${esc(e.right)}</b>: ${esc(e.kind==='verb tense'?'verb':e.rule.replace(/^spelling: .*/,'spelling').replace(/^verb or word form.*/,'right word, but the sentence needs this form'))}</li>`).join('')}</ul>`:'';
const about1=r=>`<div class="goal"><p><b>${esc(r.item)}</b>${lv(r.cefr)}</p>${GRAM(r)?'':sound(r.item,spoken(r))}<p>${esc(r.meaning)}</p>${lesson(r)}</div>`;
/** What this answer says about a part of a skill: his ear, or each tense of the sentence. */
function detOf(q,c,lost){
  if(q.kind==='dictate')return[['listening','dictation',c!=='wrong']];if(q.kind==='listen')return[['listening','single words',c!=='wrong']];
  if(q.kind==='verbs'&&q.ex)return[...q.ex.s.matchAll(VERB)].map((m,i)=>['sentences',tenseOf(m[1],m[2]),!lost.includes(i)]);
}
function result(q,c,o={}){
  const lost=o.lost||[], {given='',want,helped,form,alt,picked}=o, r=q.r, fix=SENT(q), er=form?.errors||[], practice=R.practice, right=q.ex?fullOf(q.ex):'';
  const newId=()=>new Date().toISOString().replace(/\D/g,'')+'-'+Math.random().toString(36).slice(2,6);
  const waiting1=(tutor)=>({item:r.item,of:r.item,result:'wait',given,want,wait:1,pend:{id:newId(),at:new Date().toISOString(),item:r.item,typed:o.hisFull||given,gap:o.gap&&!o.wantFull?{before:o.gap.before,answer:o.gap.answer,after:o.gap.after}:null,then:null,...(o.wantFull?{want:o.wantFull,task:o.task||'',counts:!fix}:{}),...(tutor?{tutor:true,note:o.no||''}:{})}});
  const paused1=o.wait&&!q.again&&!practice&&!R.exam;
  const works=!!alt?.fits&&!q.goal, a=alt?.a; // works: another valid answer. The word of the lesson comes back at the end.
  if(alt&&!works)c='unsure';
  R.answered=true; let raised='';if(form&&EXERCISE[q.kind])form.exercise=EXERCISE[q.kind];
  const back1=more=>({r,kinds:fix&&q.kind==='verbs'?['verbs','fix']:RETRY[q.kind],not:q.x,again:true,...more}); // the same word in another sentence
  const slip1=c!=='right'&&!paused1&&!works&&(c==='wrong'||er.length||alt)&&!practice, log=slip1?attemptOf(q,c,o,er,newId()):null; // his wrong answer, for the coach
  if(R.exam){ // no help and no answers until the end. Any mistake counts, as in the real one
    const ok=works||c==='right'||(c==='unsure'&&er.length&&er.every(e=>e.kind==='capital letter'));
    R.answers.push({item:fix?right||want:r.item,of:r.item,result:ok?'right':'wrong',mode:MODE[q.kind],given,want,full:right,why:o.why,...(detOf(q,c,lost)?{det:detOf(q,c,lost)}:{}),task:o.task,hisFull:o.hisFull,wantFull:o.wantFull,noAsk:o.noAsk,reasons:o.reasons,ask1:app.querySelector('.ask')?.textContent||'',...(fix?{fix:1}:{}),...(log&&!ok?{log}:{}),...(er.length&&!o.silent?{form}:{})});saw(q,ok?'right':'wrong');autosave(1);R.i++;return show();
  }
  if(paused1){
    const w=waiting1();R.answers.push(w);plates.push('wait');R.steps.push(back1({goal:true,waits:w.pend.id}));
  }else if(q.waits){ // the word of the lesson, after an answer that waits: how he does now travels with it
    const res=c==='right'?'right':'unsure', i=R.answers.findIndex(a=>a.pend?.id===q.waits);
    if(i>=R.sent)R.answers[i].pend.then=res;else R.answers.push({bonus:1,then:{id:q.waits,result:res}});
    if(c==='wrong'||er.length||alt)if((q.n||0)<3)R.steps.push(back1({goal:true,counted:true,n:(q.n||0)+1,was:given||undefined}));
  }else if(works){
    const mine=find(a.answer), step=a.cefr&&r.cefr?LV.indexOf(a.cefr)-LV.indexOf(r.cefr):0;
    // The word he used goes up too. If it was not in his memory and it is not more basic, it is added now.
    const learned=!mine&&!practice&&step>=0&&a.note?{item:a.answer,type:r.type,meaning:r.meaning,example:o.sentence||'',topic:r.topic||'',cefr:a.cefr||'',watch_out:a.note,also:[{answer:r.item,cefr:r.cefr||a.cefr||'B2',gap:o.sentence?o.target:'',note:a.note}]}:null;
    raised=mine||learned?(learned?'new':'up'):'';
    if(!practice&&(raised||er.length||o.also))R.answers.push({...(raised?{item:mine?mine.item:a.answer,result:er.length?'unsure':'right',mode:'recall'}:{}),bonus:1,...(er.length?{form}:{}),...(learned?{learned}:{}),...(o.also?{also:{item:r.item,also:o.also}}:{})});
    R.steps.push(back1({goal:true,practice}));
  }else{
    const count=!practice&&(!q.again||(q.goal&&!q.counted));
    if(count){const res=q.goal&&c==='wrong'?'unsure':c;R.answers.push({item:fix?o.own?given:right||want:r.item,of:r.item,result:res,mode:q.first||q.goal?'taught':MODE[q.kind],given,...(want?{want}:{}),...(fix?{fix:1}:{}),...(er.length&&!o.silent?{form}:{}),...(o.also?{also:{item:r.item,also:o.also}}:{}),full:right,why:o.why,...(detOf(q,c,lost)?{det:detOf(q,c,lost)}:{})});plates.push(res)}
    if(R.mode!=='check'&&(c==='wrong'||(er.length&&!o.own)||(alt&&!works))&&(q.n||0)<3)R.steps.push(back1({n:(q.n||0)+1,was:given||undefined,practice,...(q.goal?{goal:true,counted:true}:{})}));
  }
  if(log){const last=R.answers.at(-1);if(last&&last.of===r.item&&!last.log&&!last.bonus&&!q.again)last.log=log;else R.answers.push({bonus:1,log})}
  const good0=works||c==='right';if(!paused1){R.heat=good0?Math.max(0,R.heat||0)+1:c==='wrong'?Math.min(0,R.heat||0)-1:R.heat||0;saw(q,good0?'right':c);if(['fix','verbs'].includes(q.kind))learnRepair(good0)}
  progress(!q.again&&!works&&!paused1);
  const sorry=['Not this time.','Not yet.'][Math.random()*2|0], up=works&&a.cefr&&r.cefr?LV.indexOf(a.cefr)-LV.indexOf(r.cefr):null;
  const tomorrow=()=>'Around 9 a.m., or with your tutor before that,';
  const head=paused1?'Saved for later.':o.also1?'Right, and it is not the answer I had.':works?(up>0?'Impressive.':up<0?'That works. Now aim higher.':'That works too.'):alt?(alt.fits?'You already know that one.':alt.form?'Right word, wrong form.':'Right idea, different grammar.'):c==='right'?['Right.','Yes, exactly.','Good.'][Math.random()*3|0]:o.form1?'Right word, wrong form.':o.score||(er.length&&!o.silent?(er.length===1?'One mistake.':`${er.length} mistakes.`):c==='unsure'?'Right, with a hint.':sorry);
  const d=document.createElement('div');d.className='fb '+(works||c==='right'?'ok':c==='wrong'&&!paused1?'no':'mid');
  const target=`<b>${esc(want||r.item)}</b>${want&&norm(want)!==norm(r.item)?` (${esc(r.item)})`:''}`, S=o.gap||q.ex?right:r.example, line=S?reader(S)+hearAll(S):'';
  let body='';
  if(alt){
    const w=`<b>${esc(works&&alt.good?alt.good:a.answer)}</b>`;
    body=works?`<p>${w} is a valid answer${up===null?'':up>0?`, and it is more advanced ${lv(a.cefr)} than the one I wanted ${lv(r.cefr)}. Keep using it`:up<0?`, but it is more basic ${lv(a.cefr)}. The goal is a step up ${lv(r.cefr)}`:`, at the same level ${lv(a.cefr)}`}.</p>${raised&&!practice?`<p><b>${raised==='new'?'I added it to your words, and it already has its first right answer.':'It also goes up in your progress.'}</b></p>`:''}${slipList(er)}${o.sentence?reader(o.sentence):''}`
      :alt.fits?`<p>${w} is valid, but this time the goal is ${target}.</p>`:alt.form?`<p>${w} is valid. In this sentence it has to be <b>${esc(alt.good)}</b>.</p>`:`<p>${w} has the right meaning, but it does not fit in this sentence.</p>`;
    body+=`<div class="goal"><p><b>The goal:</b> ${target}${lv(r.cefr)}</p>${sound(r.item,spoken(r))}<p>${esc(r.meaning)}</p>${a.note?`<p><b>The difference:</b> ${esc(a.note)}</p>`:''}${line?`<p><b>The sentence</b></p>${line}`:''}</div>`;
  }else if(paused1)body=`<p><b>${esc(given)}</b> could also be right, but I cannot check it now: ${allResting()?'the free limit of Gemini is used up':'Gemini did not answer'}. It does not count as right or wrong yet. ${tomorrow()} it is decided, and your progress changes only then.</p><div class="goal"><p><b>The goal:</b> ${target}${lv(r.cefr)}</p>${sound(r.item,spoken(r))}<p>${esc(r.meaning)}</p>${line}</div>`;
  else if(o.own)body=`<p>You wrote: ${esc(given)}</p>${slipList(er)}<p>${esc(tidy(o.use.note))}</p>${tidy(o.use.better)&&tidy(o.use.better)!==given?`<div class="goal"><p><b>How a Band 8 student would say it</b></p>${reader(tidy(o.use.better))}${hearAll(tidy(o.use.better))}</div>`:''}${c==='right'?'':about1(r)}`;
  else if(o.reasons)body=`${q.kind==='why'?(c!=='right'?`<p><b>The reason:</b> ${esc(want)}.</p>`:''):''}${line||`<p><b>${esc(q.ex.a)}</b></p>`}<ul class="alts why">${[...o.reasons].sort((x,y)=>(y[0]===given)-(x[0]===given)).map(([w,y])=>`<li><s>${esc(w)}</s>: ${esc(y)}.</li>`).join('')}</ul>${about1(r)}`;
  else if(q.kind==='say')body=`${c==='right'?'':given==='no idea'?'':`<p>You chose: ${esc(given)}</p>`}<p>${target}${lv(r.cefr)}</p>${sound(r.item,spoken(r))}<p>${esc(r.meaning)}</p>${lesson(r)}${r.example?reader(r.example)+hearAll(r.example):''}`;
  else if(o.whole)body=`${c!=='right'&&given&&!fix&&q.kind!=='verbs'?`<p>You wrote: ${esc(given)}</p>`:''}${o.silent?`<p>You wrote: ${esc(given||'nothing')}</p>`:slipList(er)}${o.also1?`<p>${esc(o.also1)}</p>`:''}${o.no?`<p><b>Why not:</b> ${esc(o.no)}</p>`:''}${line||reader(want)}${o.why?`<p><b>The verbs:</b> ${esc(o.why)}</p>`:''}${q.kind==='order'||q.kind==='verbs'?about1(r):''}`;
  else body=`${slipList(er)}${c==='wrong'&&given&&!picked?`<p>You answered: ${esc(given)}</p>`:''}${o.also1?`<p>${esc(o.also1)}</p><p>The answer I had:</p>`:''}${o.no?`<p><b>Why not:</b> ${esc(o.no)}</p>`:''}${GRAM(r)&&q.ex?`${c==='right'&&!o.also1?'':`<p>${target}</p>`}${line}${about1(r)}`:`<p>${target}${lv(r.cefr)}</p>${sound(r.item,spoken(r))}<p>${esc(r.meaning)}</p>${lesson(r)}${line}`}${c!=='right'?extra(r):''}`;
  const other=picked||(c==='wrong'&&!alt&&!paused1&&given&&!o.whole?find(given):null);
  if(other&&other!==r&&!(log?.mixed&&team.ready()))body+=`<div class="goal"><p><b>Do not mix them up:</b> <b>${esc(other.item)}</b> means "${esc(other.meaning)}".</p></div>`;
  d.innerHTML=`<b class="h">${head}</b>${body}${contrast(r,a?.answer)}${c==='right'&&!alt?'':guide(S||r.item)}`;
  app.append(d);
  if(log&&(o.wait!==true))whyBox(d,log);
  // He can always disagree. Gemini reads it now, or it waits for the morning or for his tutor. Until then it does not count.
  const canAsk=!paused1&&!works&&!o.also1&&!o.noAsk&&given&&(c==='wrong'||er.length||(alt&&!alt.fits))&&!['meaning','choose','listen'].includes(q.kind);
  if(canAsk){
    const b=document.createElement('button');b.className='mine';b.id='mine';b.textContent=o.no?'I still think it is right. Ask my tutor':'I think my answer is also right';d.firstChild.after(b);
    const e=!q.again&&!practice?R.answers.at(-1):null, wholeQ=o.wantFull?o:{task:`Complete the sentence with a word that means "${r.meaning}".`,hisFull:o.gap?tidy(o.gap.before+' '+given+' '+o.gap.after).replace(/ ([.,?!;:])/g,'$1'):given,wantFull:o.gap?right:r.item};
    const undo=()=>{const k=R.steps.findIndex((x,i)=>i>R.i&&x.again&&x.r===r);if(k>0)R.steps.splice(k,1);return k}, tell=(t,cls='small')=>{const p=document.createElement('p');p.className=cls;p.setAttribute('role','status');p.textContent=t;b.after(p);return p};
    b.onclick=async()=>{
      if(demo){b.replaceWith(Object.assign(document.createElement('p'),{className:'small',textContent:'In the demo nothing is sent.'}));return}
      if(ai&&!allResting()&&!o.no){
        const round=R;b.disabled=true;b.textContent='Asking Gemini…';let v;try{v=await judgeWhole(wholeQ)}catch{}
        if(R!==round||R.steps[R.i]!==q)return;b.disabled=false;
        if(v?.valid){undo();if(e){e.result='right';delete e.form;delete e.log;plates[plates.length-1]='right'}saw(q,'right');R.heat=1;R.row=(R.row||0)+1;d.className='fb ok';$('.h',d).textContent='You were right.';b.remove();$('.fix',d)?.remove();$('.h',d).insertAdjacentHTML('afterend',`<p role="status">${esc(tidy(v.note))}</p>`);const k=$('.dock');k.className='dock ok';$('.kilo',k).outerHTML=kilo('cheer');$('b',k).textContent='Point for you';$('span',k).textContent=e?'+10 kg':'';progress();autosave(1);ping('right');if(R.i+1>=R.steps.length)$('#next').textContent='See the result';return}
        if(v){o.no=tidy(v.note);tell(o.no,'why0');b.textContent='I still think it is right. Ask my tutor';return}
      }
      // the same queue: the wrong answer is taken back and waits for a decision
      if(!e){b.replaceWith(Object.assign(document.createElement('p'),{className:'small',textContent:'This try does not count, so there is nothing to change. Read the explanation and go on.'}));return}
      const w=waiting1(!!o.no);R.answers[R.answers.length-1]=w;plates[plates.length-1]='wait';if(w.pend.want)undo();
      else{const k=R.steps.findIndex((x,i)=>i>R.i&&x.again&&x.r===r), step=back1({goal:true,waits:w.pend.id});if(k>0)R.steps[k]=step;else R.steps.push(step)}
      progress();autosave(1);tell(`It does not count as wrong any more. It waits ${o.no?'for your tutor: open Antigravity and it is the first thing it decides.':'for the morning review or your tutor.'}`);b.remove();
    };
  }
  const back=[...new Set(waiting().map(x=>SENT({...x,kind:x.kinds?.[0]})?'a sentence to write':x.r.item))];
  if(back.length){const b=document.createElement('p');b.className='small';b.innerHTML=`<b>Coming back before you finish (${back.length}):</b> ${back.map(esc).join(', ')}`;app.append(b)}
  const clean1=c==='right'&&!er.length&&!helped; if(!q.again||q.goal)R.row=works||clean1?(R.row||0)+1:0; R.best=Math.max(R.best||0,R.row||0);
  const good1=works||clean1, combo=good1&&R.row>=3, look=good1?'ok':c==='wrong'&&!paused1?'no':'mid';
  const gain=practice||(q.again&&!q.goal)?'':paused1?'It counts when it is decided':works?`+10 kg${raised?' for your word':' at the end, with the goal'}`:good1?'+10 kg':'+5 kg for trying';
  const cheer=combo?`${R.row} in a row`:good1?['Nice lift','Solid','Up it goes','That is yours'][Math.random()*4|0]:paused1?'On hold':c==='wrong'?['Now you know it','Read why, then go on','This one gets another try'][Math.random()*3|0]:'Almost there';
  const dock=document.createElement('div');dock.className='dock '+look;dock.innerHTML=`<div>${kilo(good1?'cheer':look==='no'?'oops':'think')}<p style="margin:0"><b>${cheer}</b><span>${gain}</span></p></div>`;
  const n=document.createElement('button');n.className='go next';n.id='next';n.textContent=R.i+1<R.steps.length?'Continue':'See the result';n.onclick=()=>{R.i++;show()};dock.firstChild.append(n);app.append(dock);n.focus({preventScroll:true});
  const box=d.getBoundingClientRect(), hidden1=box.bottom+16-(innerHeight-dock.offsetHeight);if(hidden1>0)scrollBy({top:Math.min(hidden1,box.top-14)}); // the correction is never behind the button
  ping(combo?'combo':good1?'right':look==='no'?'wrong':'mid');
  autosave(1);
  if(canSpeak&&c!=='wrong'&&!['listen','dictate','use'].includes(q.kind)){const here=R;setTimeout(()=>{if(R===here&&R.answered)speak(S&&(fix||GRAM(r)||q.ex)?S:spoken(r),.95)},sfx?380:0)}
}
// What is saved: words go to the vocabulary, and mistakes when writing go to his list of mistakes.
function pack(date,round,minutes,all){
  const s=all.filter(a=>a.fix), written=all.filter(a=>a.form).map(a=>a.form);
  return {date,round,minutes,answers:all.filter(a=>a.item&&!a.fix&&!a.wait).map(({item,result,mode})=>({item,result,mode})),...(written.length?{written}:{}),...(all.some(a=>a.pend)?{pending:all.filter(a=>a.pend).map(a=>a.pend)}:{}),...(all.some(a=>a.log)?{attempts:all.filter(a=>a.log).map(a=>attemptOut(a.log)),diagnoses:all.filter(a=>a.log?.cause).map(a=>diagnosisOut(a.log))}:{}),...(all.some(a=>a.then)?{then:all.filter(a=>a.then).map(a=>a.then)}:{}),...(all.some(a=>a.learned)?{learned:all.filter(a=>a.learned).map(a=>a.learned)}:{}),...(all.some(a=>a.also)?{also:all.filter(a=>a.also).map(a=>a.also)}:{}),...(all.some(a=>a.det)?{skills:all.filter(a=>a.det).reduce((D,a)=>{for(const [k,n,ok] of a.det)tally(D[k]??={},n,ok);return D},{})}:{}),...(s.length?{sentences:{right:s.filter(a=>a.result==='right').length,total:s.length}}:{})};
}
const when=d=>{const n=Math.round((new Date(d)-new Date(today()))/864e5);return n<=0?'today':n===1?'tomorrow':n<7?'on '+new Date(d+'T12:00:00').toLocaleDateString('en-GB',{weekday:'long'}):`in ${n} days`};
async function finish(){
  const R0=R.answers, all=scored(), good=all.filter(a=>a.result==='right'), bad=all.filter(a=>!['right','wait'].includes(a.result)), later=all.filter(a=>a.wait), {title,practice,id}=R, part=R.answers.slice(R.sent), mode=R.mode, m=minutes(), best0=R.best||0;
  setPaused(paused.list.filter(x=>x.id!==id)); outside();
  if(practice)return home('Practice finished. It does not change your progress, because you had just seen the answers.','fb ok');
  if(!all.length)return home();
  if(part.length){const data=pack(today(),title,m,part);keep(data);absorb(data)}flowDone(`${good.length} of ${all.length-later.length} right`);
  const lv0=level(total()-(part.length?kgOf(part.filter(a=>a.item&&a.result==='right').length,part.filter(a=>a.item&&!a.bonus&&a.result!=='right').length):0)), lv1=level();
  const party=demo?0:done1(), won=kgOf(good.length,all.length-good.length), next=flowNext()||(title==='Sunday language')?flowNext()||{m:'weekly',t:'back to the Sunday exam'}:path().find(x=>!x.done&&x.m), best=best0;
  plates=all.map(a=>a.result);bar(all.length,false,good.length>=all.length*.5?'cheer':'happy'); say(`${good.length} of ${all.length-later.length} right${later.length?`, ${later.length} to decide`:''}`);scrollTo(0,0);
  const review=a=>{const r=find(a.of||a.item);if(!r)return'';const er=a.form?.errors||[];
    const ap=mode==='test'&&a.hisFull&&!a.noAsk?`<button class="mine" data-ap="${all.indexOf(a)}">I think my answer is also right</button>`:'', q1=mode==='test'&&a.ask1?`<p class="soft">${esc(a.ask1)}</p>`:'';
    return a.fix?`<div class="rev"><h3>${esc(a.item)}</h3><p>You wrote: ${esc(a.given||'')}</p>${slipList(er)}${a.why?`<p>${esc(a.why)}</p>`:''}${ap}</div>`
    :a.full?`<div class="rev"><h3>${esc(r.item)}</h3>${GRAM(r)?'':sound(r.item,spoken(r))}<p>${esc(r.meaning)}</p>${q1}${a.given?`<p>You answered: ${esc(a.given)}</p>`:''}${slipList(er)}${reader(a.full)}${a.reasons?`<ul class="alts why">${a.reasons.map(([w,y])=>`<li><s>${esc(w)}</s>: ${esc(y)}.</li>`).join('')}</ul>`:''}${a.why?`<p>${esc(a.why)}</p>`:''}${lesson(r)}${contrast(r)}${ap}<p class="small"><b>Comes back ${when(r.next)}</b></p></div>`
    :`<div class="rev"><h3>${esc(r.item)}</h3>${sound(r.item,spoken(r))}<p>${esc(r.meaning)}</p>${a.given?`<p>You answered: ${esc(a.given)}</p>`:''}${slipList(er)}${r.example?reader(r.example):''}${r.watch_out?`<p><b>Watch out:</b> ${esc(r.watch_out)}</p>`:''}${contrast(r)}<p class="small"><b>Comes back ${when(r.next)}</b></p></div>`};
  document.body.classList.remove('home');
  app.innerHTML=`<div class="end"><h2>${!good.length&&!bad.length?'Round finished':good.length===all.length-later.length?'Every plate is on the bar':good.length>=all.length*.7?'Strong round':'Good training'}</h2><div class="nums"><div><b>+${won}</b>kg lifted</div><div><b>${all.length-later.length?Math.round(good.length/(all.length-later.length)*100):0}%</b>right</div><div><b>${best}</b>best row</div></div></div>${lv1>lv0?`<p class="party">Level ${lv1}. ${GEAR.find(([l])=>l>lv0&&l<=lv1)?`Kilo wins: ${GEAR.find(([l])=>l>lv0&&l<=lv1)[1].toLowerCase()}.`:'Kilo is stronger.'}</p>`:''}<p id="sv" role="status">Saving to your progress…</p>${mode==='test'?'<p class="soft">This was a test: no hints and no corrections until now. Read each mistake below.</p>':''}${party?`<p class="party">Today counts. ${party===1?'Your streak starts now: 1 day.':`${party} days in a row.`}</p>`:''}${later.length?`<div class="rev"><h3>Waiting for a decision (${later.length})</h3><p>${later.map(a=>`<b>${esc(a.given)}</b> for ${esc(a.item)}`).join('<br>')}</p><p class="small">They count for nothing until they are decided. These words are not asked again meanwhile.</p></div>`:''}${bad.length?`<h2>To review (${bad.length})</h2>${bad.map(review).join('')}<button class="go" id="re">Practise ${bad.length===1?'it':`these ${bad.length}`} now</button>`:''}${good.length?`<details><summary>${good.length} right</summary><ul class="done">${good.map(a=>`<li><span>${esc(a.item)}</span><span class="soft">${a.fix||!find(a.item)?'':when(find(a.item).next)}</span></li>`).join('')}</ul></details>`:''}<div id="cb"></div><h2>One more step</h2><p>Say one of these words out loud in a sentence about your day. That is how it becomes yours.</p>${party||path().every(x=>x.done)?'<p class="soft">Your day is complete. Stopping here is fine too.</p>':''}<button id="again" class="go" style="margin-top:16px">${next?`Next: ${next.t}`:'One more round'}</button><button id="hm" style="width:100%;text-align:center;margin-top:10px">Back to today</button>`;
  ping('end');if(party||lv1>lv0||(good.length===all.length&&all.length>4))rain();
  $('#again').onclick=()=>start(next?next.m:'today');$('#hm').onclick=()=>{home(null,'','today');scrollTo(0,0)};
  app.querySelectorAll('[data-ap]').forEach(b=>b.onclick=async()=>{ // after a test: he disagrees with one correction
    const a=all[b.dataset.ap], done=t=>b.replaceWith(Object.assign(document.createElement('p'),{className:'why0',textContent:t}));b.disabled=true;b.textContent='Asking…';
    let v;if(ai&&!demo&&!allResting()&&!b.dataset.no)try{v=await judgeWhole(a)}catch{}
    if(v?.valid){if(!a.fix){const x={date:today(),round:'second look',answers:[{item:a.of,result:'right',mode:'recall'}]};keep(x);absorb(x);push().catch(()=>{})}return done('You were right. '+tidy(v.note))}
    if(v){b.disabled=false;b.dataset.no=tidy(v.note);b.insertAdjacentHTML('beforebegin',`<p class="why0">${esc(tidy(v.note))}</p>`);b.textContent='I still think it is right. Ask my tutor';return}
    if(demo)return done('In the demo nothing is sent.');
    keep({date:today(),round:'second look',answers:[],pending:[{id:new Date().toISOString().replace(/\D/g,'')+'-'+Math.random().toString(36).slice(2,6),at:new Date().toISOString(),item:a.of,typed:a.hisFull,gap:null,then:null,want:a.wantFull,task:a.task||'',counts:!a.fix,...(b.dataset.no?{tutor:true,note:b.dataset.no}:{})}]});push().catch(()=>{});done(b.dataset.no?'Your tutor will decide it.':'It waits for the morning review or your tutor.');
  });
  if($('#re'))$('#re').onclick=()=>{const steps=bad.map(a=>{const r=find(a.of||a.item);return r&&{r,...(a.fix?{kinds:['fix','verbs']}:{}),again:true,practice:true}}).filter(Boolean);begin({mode:'practice',practice:true,title:'Practice',steps,plan:[],i:0,answers:[],sent:0,total:0})};
  coachBox($('#cb'),all.map(a=>a.log).concat(R0.filter(a=>a.bonus&&a.log).map(a=>a.log)).filter(Boolean));
  await save($('#sv'));syncPaused();
}
const outside=()=>{document.querySelectorAll('.bit').forEach(b=>b.remove());R?.off?.();R?.A?.stop();if(canSpeak)speechSynthesis.cancel();R=null;document.body.classList.remove('playing','reading','exam');$('#seg').innerHTML='';$('#quit').hidden=true;$('#title').textContent='Word gym';if(location.hash)history.replaceState(history.state,'',location.pathname+location.search)};
async function save(el){
  if(demo){el.textContent='This is the demo, so nothing was saved.';return}
  try{await push();el.textContent='Saved. My progress updates in about a minute.'}
  catch(e){el.className='err';el.textContent='Not saved yet. '+why(e)+' Your answers are safe on this device and I will try again when you open the app.'}
}

