/* ---------- ten questions, weakest first: a bit of every skill, dealt by what he needs ----------
   Eight are shared out by his weights, and two are always new words or structures. */
const TEN=8, NEW=2;
/** Which areas can give a question now. */
const canAsk=()=>Object.keys(AREA).filter(a=>({listening:canSpeak||listens.length>0,reading:texts.length>0,speaking:ai||demo,writing:(ai||demo)&&prompts.task2.length>0,sounds:canSpeak&&lab1.pairs.length>0,grammar:rows.some(r=>isLab(r)&&r.history.length),words:rows.some(r=>!isLab(r)&&r.history.length),sentences:true})[a]);
const firstBy=(l,f)=>byNeed(l,x=>-f(x)-Math.random()*.25)[0];

/* Each maker gives one question: {area, tag, draw(box, done)}. "done" gets if it is right and what to show after. */
const optionsQ=(html,opts,good,after)=>(box,done)=>{box.innerHTML=`${html}<div class="opts">${opts.map((o,i)=>`<button data-n="${i+1}">${esc(o)}</button>`).join('')}</div>`;box.querySelectorAll('.opts button').forEach((b,i)=>b.onclick=()=>{box.querySelectorAll('.opts button').forEach((x,j)=>{x.disabled=true;if(opts[j]===good)x.classList.add('ok')});const ok=opts[i]===good;if(!ok)b.classList.add('no');done(ok,after(ok,opts[i]))})};
const writeQ=(html,check,rows1=0,start='')=>(box,done)=>{ // he writes, and "check" says if it is right
  box.innerHTML=`${html}<form id="f">${rows1?`<textarea id="a" rows="${rows1}" aria-label="Your answer" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">${esc(start)}</textarea>`:'<input id="a" aria-label="Your answer" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false">'}<button class="go" style="margin-top:12px">Check</button></form>`;
  const a=$('#a');if(matchMedia('(hover:hover)').matches)a.focus();$('#f').onsubmit=e=>{e.preventDefault();const g=tidy(a.value);if(!g||a.disabled)return;a.disabled=true;$('#f .go').hidden=true;done(...check(g))};
};
const player=(play,html)=>{const id='pl'+Math.random().toString(36).slice(2,7);setTimeout(()=>{const b=$('#'+id);if(b){b.onclick=()=>play();b.nextElementSibling.onclick=()=>play(true);play()}},60);return `<div class="play"><button type="button" id="${id}">Hear it</button><button type="button">Slowly</button></div>${html}`};

const MAKE={
  async listening(used){
    const x=areaOf('listening'), l=x.parts.filter(p=>['numbers','dictation'].includes(p.sub)?canSpeak:/^part/.test(p.sub)&&listens.some(t=>'part '+t.part===p.sub)&&!used.has('no audio')), p=firstBy(l,p=>p.priority-(used.has(p.sub)?.35:0))?.sub;if(!p)return null;used.add(p);
    if(p==='numbers'){const kind=numKind(Math.round(numL),''), q=NUMQ[kind](Math.round(numL)), v=anyVoice(q.say);return{sub:['numbers',NUM_NAME[kind]],tag:'Numbers and names',draw:(box,done)=>writeQ(player(slow=>speak(q.say,slow?.7:.98,v),`<p class="ask">${esc(q.q)}</p>`),g=>{const ok=q.a.some(z=>heard(z)===heard(g));return[ok,`<p><b>${esc(q.show||q.a[0])}</b></p>${ok?'':`<p>You wrote: ${esc(g)}</p>`}<p>“${esc(q.say)}”</p>${q.note&&!ok?`<p>${esc(q.note)}</p>`:''}`]})(box,done)}}
    if(p==='dictation'){const s=sentences(1,'dictate')[0], e=s&&exs(s.r).find(e=>e.k==='s'&&nw(fullOf(e))<=12);if(e){const want=fullOf(e), v=anyVoice(want);return{sub:['dictation'],tag:'Dictation',draw:(box,done)=>writeQ(player(slow=>speak(want,slow?.6:.95,v),'<p class="ask">Write the sentence that you hear</p>'),g=>{const er=best(g,[want],'',true).er.filter(e=>e.wrong!==e.right);return[er.length<2,`${slipList(er)}${reader(want)}`]},2)(box,done)}}}
    const part=/^part/.test(p)?p:null, t=mix(listens.filter(t=>(!part||'part '+t.part===part)&&!used.has(t.id))).sort((a,b)=>heardDone(b)-heardDone(a))[0], A=t&&await audioOf(t);if(!A){used.add('no audio');return null}
    used.add(t.id);const q=firstBy(t.q.filter(q=>q.t==='gap'||q.t==='mc'),q=>needOf('listening',KIND_NAME[q.t]));if(!q){A.stop();return null}
    const hear=()=>A.clip(Math.max(0,q.line-1),q.line), after=`<p class="hl">“${esc(t.lines[q.line][1])}”</p>`, head=`<p class="soft">${esc(t.title)}. A piece of ${PART[t.part].split(': ')[1]}.</p>`;
    return{sub:['part '+t.part,KIND_NAME[q.t]],tag:'Listening, part '+t.part,off:()=>A.stop(),draw:(box,done)=>q.t==='mc'?optionsQ(head+player(hear,`<p class="ask">${esc(q.s)}</p>`),mix([q.a,...q.no]),q.a,()=>after)(box,done):writeQ(head+player(hear,`<p class="ask">${esc(q.s).replace(/\{.*?\}/,'________')}</p>`),g=>{const ok=goodAnswers(q).some(z=>heard(z)===heard(g));return[ok,`<p><b>${esc(goodAnswers(q)[0])}</b></p>${ok?'':`<p>You wrote: ${esc(g)}</p>`}${after}`]})(box,done)};
  },
  reading(used){ // one paragraph and one question about it
    const asked=store.get('ten-read',[]), id=(t,q)=>t.id+':'+t.q.indexOf(q), L=[];
    for(const t of texts)if(!t.mine&&!t.long)for(const q of t.q){if(!['tfn','mc','gap'].includes(q.t)||used.has(t.id))continue;const quote=low(q.why?.match(/"([^"]{12,})"/)?.[1]||'').replace(/[ .?!,]+$/,'').split('...')[0], i=quote?t.text.findIndex(p=>low(p).includes(quote)):q.a==='Not given'?t.q.indexOf(q)%t.text.length:-1;if(i>=0)L.push([t,q,i])}
    if(!L.length)return null;const lv=levelText(), [t,q,i]=firstBy(L,([t,q])=>needOf('reading',KIND_NAME[groupOf(q)])-Math.abs(t.band-lv)*.15-(asked.includes(id(t,q))?2:0)+(readDone(t)?.2:0));used.add(t.id);store.set('ten-read',[...asked,id(t,q)].slice(-200));
    const head=`<article class="text mini2"><p>${esc(t.text[i])}</p></article><p class="ask">${esc(q.s).replace(/\{.*?\}/,'________')}</p>`, why1=`<p>${esc(q.why||'')}</p>`;
    return{sub:[KIND_NAME[groupOf(q)]],tag:q.t==='tfn'?q.yn?'Does the writer think so?':'True, false or not given?':'Reading',draw:q.t==='gap'?writeQ(head+'<p class="soft small">One or two words from the text.</p>',g=>{const ok=goodAnswers(q).some(z=>simple(z)===simple(g));return[ok,`<p><b>${esc(goodAnswers(q)[0])}</b></p>${why1}`]}):optionsQ(head,q.t==='tfn'?TFN(q):mix([q.a,...q.no]),q.a,()=>why1)};
  },
  speaking(){ // one answer with his voice. It is corrected at the end
    const p=weakPart(areaOf('speaking'))?.sub, q=p==='part 3'?pick1(old1('cards',prompts.cards).part3):pick1(old1('part1',prompts.part1).q);
    return{late:true,tag:'Speaking',ask:q,sub:[p==='part 3'?p:'part 1'],draw(box,done){
      box.innerHTML=`<p class="ask">${esc(q)}</p><p class="soft">Answer in two or three sentences: up to 40 seconds.</p><div class="micbox"><button id="mic" aria-label="Record"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button><p id="mt" role="status">Press and talk. Press again to stop.</p></div><button class="link" id="wr">I cannot talk now</button>`;
      if(canSpeak)speak(q,.98);let rec=null,mic=null,timer=0;const me=R, stop=()=>{clearTimeout(timer);mic?.getTracks().forEach(t=>t.stop());mic=null};me.off=()=>{if(rec?.state==='recording'){rec.onstop=null;rec.stop()}stop()};
      const typed=()=>{stop();writeQ(`<p class="ask">${esc(q)}</p><p class="soft">Write it as you would say it.</p>`,g=>{this.text=g;return[null,'<p>Your correction comes at the end.</p>']},4)(box,done)};$('#wr').onclick=typed;
      $('#mic').onclick=async()=>{if(rec?.state==='recording')return rec.stop();if(rec)return;if(canSpeak)speechSynthesis.cancel();const b=$('#mic');
        try{mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})}catch{return typed()}if(R!==me)return stop();
        const chunks=[], type=mimeOf(), t0=Date.now();rec=new MediaRecorder(mic,{...(type?{mimeType:type}:{}),audioBitsPerSecond:32000});rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);b.classList.add('on');b.setAttribute('aria-label','Stop');$('#wr').hidden=true;$('#mt').textContent='Talk now. Press to stop.';
        rec.onstop=()=>{stop();if(R!==me)return;b.classList.remove('on');b.disabled=true;this.secs=Math.round((Date.now()-t0)/1e3);this.blob=new Blob(chunks,{type:(rec.mimeType||type||'audio/webm').split(';')[0]});done(null,'<p>Recorded. Your correction comes at the end.</p>')};rec.start(1000);timer=setTimeout(()=>rec?.state==='recording'&&rec.stop(),40000)};
    }};
  },
  writing(){
    const one=weakPart(areaOf('writing'))?.sub==='task 1'?mix(prompts.task1.filter(c=>c.x))[0]:null, t2=one?null:old1('task2',prompts.task2), ask=one?`Write the overview of this chart, in one or two sentences: ${one.title}`:t2.q;
    return{late:true,tag:one?'Writing, task 1':'Writing, task 2',ask,data:one,sub:[one?'task 1':'task 2'],draw(box,done){writeQ(`<p class="ask">${one?'Write the overview, in one or two sentences':esc(t2.q)}</p>${one?chartSVG(one):'<p class="soft">Give your opinion and one reason, in two sentences.</p>'}`,g=>{this.text=g;return[null,'<p>Your correction comes at the end.</p>']},4)(box,done)}};
  },
  sounds(){const k=firstBy(areaOf('sounds').parts.filter(p=>lab1[p.sub]?.length),p=>p.priority)?.sub;if(!k)return null;const q=LABQ[k](pick1(lab1[k])), v=anyVoice(q.say), after=()=>q.words.map(w=>`<p><b>${esc(w)}</b> ${slashed(w)}</p>`).join('')+(q.why?`<p>${esc(q.why)}</p>`:''), top=q.quiet?`<p class="ask">${q.ask}</p>`:player(slow=>speak(q.say,slow?.6:.95,v),`<p class="ask">${q.ask}</p>`);
    if(q.write)return{sub:[k],tag:'Pronunciation',draw:writeQ(top,g=>{const w=x=>low(x).replace(/[^a-z' ]/g,'').trim();return[w(g)===w(q.good),`<p><b>${esc(q.good)}</b></p>${after()}`]})};
    const opts=q.byPlace?q.opts.map((o,i)=>`${i+1}. ${o}`):q.opts;return{sub:[k],tag:'Pronunciation',draw:optionsQ(top,opts,q.byPlace?opts[q.good]:q.good,after)}},
  sentences(used){
    const L=mix(rows.filter(r=>r.history.length)).flatMap(r=>exs(r).filter(e=>e.k==='v'&&!used.has(e.id)).map(e=>[r,e])), got=firstBy(L,([,e])=>exNeed(e)-(seenAny(e.id)?1:0));if(!got){const s=sentences(1,'fix')[0], e=s&&exs(s.r).find(e=>e.k==='s'&&fixText(fullOf(e)));if(!e)return null;return repairQ(fullOf(e),flat(fullOf(e)),g=>best(g,[fullOf(e)],s.r.item,false))}
    const [r,e]=got;used.add(e.id);return{...repairQ(fullOf(e),flat(e.s.replace(VERB,(_,b)=>b)),g=>best(g,wants(e),r.item.slice(0,60),false),e.why),tenses:tensesOf(e),x:e.id,kind:'verbs'};
  },
  grammar:used=>wordQ('grammar',used), words:used=>wordQ('words',used),
};
const repairQ=(want,start,check,why='')=>({tag:'Repair the sentence',sub:[],draw(box,done){writeQ('<p class="soft">Put the verbs in the right form, and write the capitals and the punctuation.</p>',g=>{const er=check(g).er.filter(e=>e.wrong!==e.right);this.lost=er.filter(e=>e.kind==='verb tense').map(e=>e.v);this.form={text:g,errors:er.map(({v:_v,...e})=>e),exercise:'Fix the sentence'};return[!er.length,`${slipList(er)}${reader(want)}${why?`<p>${esc(why)}</p>`:''}`]},3,start)(box,done)}});
/** A question about one of his weak words or structures, or about a new one, with its explanation first. */
function wordQ(area,used,isNew){
  const {weak,fresh:other}=weakTopics(area), T=new Set([...weak,other]), ok=r=>isLab(r)===(area==='grammar')&&r.type!=='concept'&&!held(r)&&!used.has(r), r=isNew?fresh(1,ok)[0]:rank(rows.filter(r=>ok(r)&&r.history.length&&T.has(r.topic||'other')))[0]||rank(rows.filter(r=>ok(r)&&r.history.length))[0];if(!r)return null;used.add(r);
  const l=exs(r).filter(e=>e.k==='c'&&e.s.includes('{}')&&!e.s.endsWith('? {}')||e.k==='s'&&GAP.test(e.s)&&!e.own), e=firstBy(l,e=>-Math.abs(e.l-(isNew?1:grade(r)))-(seenAny(e.id)?2:0)), after=`${e?reader(fullOf(e)):''}<p><b>${esc(r.item)}</b>: ${esc(r.meaning)}</p>${lesson(r)}`;
  const Q=!e?{kind:'meaning',draw:optionsQ(`<p class="word">${esc(r.item)}</p>${sound(r.item,spoken(r))}<p class="ask">What does it mean?</p>`,mix([r,...others(r,x=>x.meaning)]).map(x=>x.meaning),r.meaning,()=>r.example?reader(r.example):'')}
    :e.k==='c'?{kind:'pick',x:e.id,draw:optionsQ(`<p class="ask">${esc(e.s).replace('{}','<b>________</b>')}</p>`,mix([e.a,...e.no.map(o=>o[0])]),e.a,(good,o)=>(good?'':`<p><s>${esc(o)}</s>: ${esc(e.no.find(n=>n[0]===o)?.[1]||'')}</p>`)+after)}
    :{kind:'gap',x:e.id,draw:writeQ(`<p class="ask">${esc(e.s.slice(0,e.s.search(GAP)))}<b>________</b>${esc(e.s.slice(e.s.search(GAP)+e.s.match(GAP)[0].length))}</p><p class="soft">${isLab(r)?`Structure: <b>${esc(r.item)}</b>`:`${esc(r.meaning)}. It starts with <b>${esc(e.s.match(GAP)[1][0])}</b>`}</p>${e.s.match(GAP)[2]?`<p class="clue">${e.s.match(GAP)[2].split(', ').map(c=>`<span>${esc(c)}</span>`).join('')}</p>`:''}`,g=>{const good=e.s.match(GAP)[1].split('/').some(z=>simple(z)===simple(g));return[good,`${good?'':`<p>You wrote: ${esc(g)}</p>`}${after}`]})};
  const taught=isNew&&!r.history?.length;
  return{...Q,r,mode:taught?'taught':MODE[Q.kind],sub:[],tag:taught?`New ${r.type}`:area==='grammar'?'Grammar':'Words',card:taught?`<p class="word">${esc(r.item)}</p>${sound(r.item,spoken(r))}<p class="ask">${esc(r.meaning)}</p>${lesson(r)}${r.example?`<div class="fb"><b>Example</b>${reader(r.example)}${hearAll(r.example)}</div>`:''}`:''};
}
/** The questions of the round: which area each one is from, already mixed. */
function tenPlan(map=weakMap()){
  const D=Agent.deal(map,TEN,canAsk()), l=[];for(const [a,n] of Object.entries(D))for(let i=0;i<n;i++)l.push([(i+.5)/n+Math.random()*.1,a]);const out=l.sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
  out.splice(3,0,'new words');out.splice(7,0,'new grammar');return{deal:D,list:out};
}
async function ten(){
  if(!Object.keys(bank).length&&!demo){app.insertAdjacentHTML('afterbegin','<p class="soft" role="status">Getting your exercises…</p>')}await bankReady;
  const map=weakMap(), {deal:D,list}=tenPlan(map), used=new Set(), Q=[], S={}, me=page('Ten questions',()=>Q.some(q=>q.res!==undefined)&&!me.done?sure('Leave the ten questions?','These answers are not saved.','Leave',()=>{stop();home()}):(stop(),home())), stop=()=>{me.off?.();Q.forEach(q=>q.off?.());if(canSpeak)speechSynthesis.cancel()};
  app.innerHTML=`<h2>Ten questions, weakest first</h2><p>${Object.entries(D).sort((a,b)=>b[1]-a[1]).map(([a,n])=>`<b>${n}</b> of ${AREA[a][0].toLowerCase()}`).join(', ')}, and <b>${NEW}</b> new things.</p><p class="soft">${AREA[map[0].area][0]} is first: ${whyWeak(map[0]).toLowerCase()}.</p><button class="go" id="g1">Start</button>`;
  const bars=now=>$('#seg').innerHTML=list.map((_,k)=>`<i class="${Q[k]?Q[k].res===false?'wrong':Q[k].res===null?'unsure':'right':k===now?'now':''}"></i>`).join('');
  const next=async()=>{
    if(R!==me)return;me.off=null;scrollTo(0,0);const i=Q.length;if(i>=list.length)return end();bars(i);say(`${i+1} of ${list.length}`);
    const want=list[i], isNew=want.startsWith('new '), area=isNew?want.slice(4):want;app.innerHTML='<p class="soft" role="status">One second…</p>';
    let q=null;try{q=isNew?wordQ(area,used,true)||wordQ(area==='words'?'grammar':'words',used,true):await MAKE[area](used)}catch(e){console.error(e)}if(R!==me)return q?.off?.();
    const a1=q?q.r?isLab(q.r)?'grammar':'words':area:'words';q??=wordQ('words',used)||wordQ('grammar',used);if(!q){list.splice(i,1);return next()}q.area=q.r?isLab(q.r)?'grammar':'words':a1;Q.push(q);
    const learnt=q.r?learnSounds([q.r.item]).catch(()=>{}):null;await learnt;if(R!==me)return;
    app.innerHTML=`<p class="kind ten1">${icon(AREA[q.area][1],1)}<span>${esc(q.tag)}</span></p><div id="tq"></div>`;const box=$('#tq');
    const play=()=>q.draw(box,(ok,html)=>{q.res=ok;q.off?.();if(ok!==null){tallyQ(S,q,ok);if(q.x&&q.kind)saw({x:q.x,kind:q.kind},ok?'right':'wrong');ping(ok?'right':'wrong')}
      box.insertAdjacentHTML('beforeend',`<div class="fb ${ok===null?'mid':ok?'ok':'no'}"><b class="h">${ok===null?'Saved.':ok?'Right.':'Not this time.'}</b>${html}</div><div class="dock ${ok===false?'no':'ok'}"><div>${kilo(ok===false?'oops':'cheer')}<div><b>${AREA[q.area][0]}</b><span>${ok===null?'Your correction comes at the end':ok?'It goes up':'It comes back soon'}</span></div><button class="go" id="next">${i+1<list.length?'Continue':'See the result'}</button></div></div>`);$('#next').onclick=next;$('#next').focus({preventScroll:true});const b=box.querySelector('.fb').getBoundingClientRect();if(b.bottom>innerHeight-130)scrollBy({top:b.bottom-innerHeight+140})});
    if(q.card){box.innerHTML=`${q.card}<button class="go" id="kn">Now a question about it</button>`;$('#kn').onclick=()=>{scrollTo(0,0);play()}}else play();
  };
  async function end(){
    stop();me.done=true;const late=Q.filter(q=>q.late&&(q.text||q.blob)), m=minutes();bars(-1);say('');let B={};
    if(late.length){app.innerHTML=thinking('Correcting what you said and wrote','A few seconds. The rest is ready.');B=await lateMarks(late);if(R!==me)return}
    const right=Q.filter(q=>q.res).length, marked=Q.filter(q=>q.res!==null&&q.res!==undefined).length, of=a=>Q.filter(q=>q.area===a&&typeof q.res==='boolean'), exam=['listening','reading','sounds'].filter(a=>of(a).length).map(a=>({skill:a==='sounds'?'pronunciation':a,right:of(a).filter(q=>q.res).length,total:of(a).length})), fix=of('sentences'), forms=[...fix.map(q=>q.form).filter(f=>f?.errors.length),...Object.values(B).flatMap(b=>b.written)];
    for(const [a,b] of Object.entries(B)){exam.push({skill:a,band:b.band,note:b.next});S[a]={...b.bands,...Object.fromEntries(b.subs.map(k=>[k,b.band]))}}
    const data={date:today(),round:'Ten questions',minutes:m,answers:Q.filter(q=>q.r&&typeof q.res==='boolean').map(q=>({item:q.r.item,result:q.res?'right':'wrong',mode:q.mode})),...(exam.length?{exam}:{}),...(fix.length?{sentences:{right:fix.filter(q=>q.res).length,total:fix.length}}:{}),...(Object.keys(S).length?{skills:S}:{}),...(forms.length?{written:forms}:{})}, lv0=level();
    if(!demo)keep(data);absorb(data);const M=weakMap(), first=M[0], line=a=>{const l=Q.filter(q=>q.area===a), n=l.filter(q=>q.res).length;return `<li><b>${AREA[a][0]}</b>: ${B[a]?`around band ${B[a].band}, with very little to judge`:l.some(q=>q.late)?'not corrected this time':`${n} of ${l.length}`}</li>`};
    scrollTo(0,0);app.innerHTML=`<div class="end">${kilo(right>=marked*.7?'cheer':'happy')}<h2>${right} of ${marked}</h2><p id="sv" role="status">Saving to your progress…</p>${party1(lv0)}</div><ul class="alts">${[...new Set(Q.map(q=>q.area))].map(line).join('')}</ul>${Object.entries(B).map(([a,b])=>`<h2>${AREA[a][0]}</h2>${b.html}`).join('')}<section class="weak1">${icon('spark',1)}<div><b>Next, ${AREA[first.area][0].toLowerCase()}${weakPart(first)?`: ${esc(weakPart(first).sub==='links'?'linking':weakPart(first).sub)}`:''}</b><small>${whyWeak(first)}</small></div></section><button class="go" id="n1">Ten more</button><button id="n2" class="wide1">Ask the coach to plan my lesson</button><button id="n3" class="wide1">Back to today</button>`;
    $('#n1').onclick=()=>{outside();ten()};$('#n2').onclick=()=>{outside();coachPage(`I finished ten questions: ${right} of ${marked} right. Look at my weak points, teach me the first one in a few lines and tell me what to do now.`)};$('#n3').onclick=()=>home(null,'','today');ping('end');if(marked&&right===marked)rain();await save($('#sv'));
  }
  $('#g1').onclick=next;
}
function tallyQ(S,q,ok){const add=(k,good)=>tally(S[q.area]??={},k,good);if(q.tenses)q.tenses.forEach((t,i)=>add(t,!q.lost?.includes(i)));else if(!q.r)q.sub.forEach(k=>add(k,ok))}
/** What he said and wrote, corrected together: at most one question to Gemini for each skill. If it fails, the rest is saved the same. */
async function lateMarks(late){
  const out={}, talk=late.filter(q=>q.tag==='Speaking'), text=late.filter(q=>q.tag!=='Speaking'), show2=(A,next)=>A.map(a=>`<div class="rev"><h3>${esc(a.ask)}</h3><p>${esc(a.text)}</p>${slipList(a.errors)}${a.better?`<p><b>Better:</b></p>${reader(a.better)}`:''}</div>`).join('')+(next?`<div class="fb mid"><b>Your next step</b><p>${esc(next)}</p></div>`:'');
  const mark=(a,o,keys,A,l)=>{const bands=Object.fromEntries(keys.map(k=>[k,band1(o[k])])), next=tidy(o.next||'');out[a]={bands,band:half(Object.values(bands).reduce((x,y)=>x+y,0)/keys.length),next,subs:[...new Set(l.flatMap(q=>q.sub))],html:show2(A,next),written:A.filter(x=>x.errors.length).map(x=>({text:x.text.slice(0,900),where:a==='speaking'?'app speaking':'app writing',errors:x.errors.map(({rule,kind,wrong,right})=>({rule,kind,wrong,right})),now_right:[]}))}};
  await Promise.all([talk.length&&(async()=>{const parts=[];for(const [i,q] of talk.entries()){parts.push({text:`QUESTION ${i+1}: ${q.ask}${q.text?`\nHE WROTE HIS ANSWER: ${JSON.stringify(q.text)}`:'\nHIS ANSWER:'}`});if(q.blob)parts.push({inlineData:{mimeType:q.blob.type,data:await b64blob(q.blob)}})}parts.push({text:`TARGETS: \nGive one object in "answers" for each of the ${talk.length} questions, in order.`});
      const o=demo?SAMPLE_TALK(talk.length):await gem('examiner',teach.speaking,parts,SPEAKING,{temperature:.2,ms:60000}), A=talk.map((q,i)=>{const a=o.answers.find(x=>x.n===i+1)||o.answers[i]||{}, text=tidy(a.transcript||'');return{ask:q.ask,text,better:tidy(a.better||''),errors:okErrors(a.errors,text,true)}});if(A.some(a=>a.text))mark('speaking',o,['fluency','vocabulary','grammar','pronunciation'],A,talk)})().catch(e=>console.error(e)),
    text.length&&(async()=>{const whole=text.map(q=>q.text).join('\n\n'), o=demo?SAMPLE_TEXT(whole):await gem('examiner',teach.writing,`THESE ARE VERY SHORT ANSWERS, of one to three sentences each. Judge each band by the quality of the sentences and not by their length.\n${text.map((q,i)=>`TASK ${i+1}: ${q.ask}${q.data?`\nDATA: ${JSON.stringify({unit:q.data.unit,x:q.data.x,...q.data.y})}`:''}\nHIS TEXT ${i+1}: ${q.text}`).join('\n\n')}`,WRITING,{temperature:.2,ms:60000}), errors=okErrors(o.errors,tidy(whole)), A=text.map((q,i)=>({ask:q.data?'The overview of a chart':q.ask,text:q.text,better:i===text.length-1?tidy(o.better||''):'',errors:errors.filter(e=>tidy(q.text).includes(e.wrong))}));mark('writing',o,['task','coherence','vocabulary','grammar'],A,text)})().catch(e=>console.error(e))]);
  return out;
}
