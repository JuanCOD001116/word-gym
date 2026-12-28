/* ---------- learn what he saved: the lesson of Antigravity, here ---------- */
const NUM={type:'NUMBER'}, INT={type:'INTEGER'}, STRS={type:'ARRAY',items:TX}, obj=p=>({type:'OBJECT',properties:p,required:Object.keys(p)}), CE={type:'STRING',enum:LV};
const TYPES=['word','phrasal','expression','collocation','connector','grammar'];
const EXPLAIN=obj({kind:{type:'STRING',enum:['word','phrase','sentence']},clean:TX,fixed:TX,idea:TX,tone:TX,when:TX,skeleton:TX,pieces:arr({item:TX,type:{type:'STRING',enum:TYPES},cefr:CE,meaning:TX,topic:TX,form:TX,use:TX,parts:TX,collocations:TX,examples:arr({level:INT,s:TX}),similar:arr({word:TX,cefr:CE,same:BO,gap:TX,note:TX}),mistakes:arr({wrong:TX,right:TX,why:TX}),watch_out:TX})});
function lessonOf(o,text){ // checks what Gemini wrote and turns it into words and exercises of the app
  const t=x=>tidy(String(x??'')), out={said:text,kind:o.kind,clean:t(o.clean)||text,fixed:t(o.fixed),idea:t(o.idea),tone:low(t(o.tone)),when:t(o.when),skeleton:t(o.skeleton),pieces:[]};
  if(!out.idea)throw Object.assign(new Error('ai'),{status:'bad'});
  for(const p of (o.pieces||[]).slice(0,3)){
    const item=t(p.item).replace(/[.,;:!]+$/,''), meaning=t(p.meaning);if(!item||!meaning||/[{}|]/.test(item))continue;
    const r={project:'english',item,type:TYPES.includes(p.type)?p.type:'word',meaning,topic:low(t(p.topic)).slice(0,60)||'everyday conversation',cefr:LV.includes(p.cefr)?p.cefr:'B2',watch_out:t(p.watch_out),parts:t(p.parts),collocations:t(p.collocations)}, ex=[];
    for(const e of p.examples||[]){const s=t(e.s), m=s.match(/^([^{}]*)\{([^{}|/]+)\}([^{}]*)$/);if(!m||/[|[\]]/.test(s))continue;const whole=m[1]+m[2]+m[3];
      const g=gap({...r,example:whole}), x={k:'s',l:Math.min(4,Math.max(1,e.level|0)),s:g&&!GRAM(r)?`${g.before}{${g.answer}}${g.after}`:s};if(nw(whole)<4||nw(whole)>30||!/^[^a-z].*[.?!"']$/.test(whole))continue;ex.push({...x,by:'gemini'})}
    if(!ex.length)continue; r.example=fullOf(ex[0]);
    const sim=(p.similar||[]).map(s=>({answer:t(s.word),cefr:LV.includes(s.cefr)?s.cefr:'B2',same:!!s.same,gap:t(s.gap),note:t(s.note)})).filter(s=>s.answer&&s.note&&norm(s.answer)!==norm(item));
    out.pieces.push({r,ex,sim,form:t(p.form),use:t(p.use),slips:(p.mistakes||[]).map(m=>[t(m.wrong),t(m.right),t(m.why)]).filter(m=>m.every(Boolean)&&m[0]!==m[1]).slice(0,3)});
  }
  if(out.kind!=='sentence'&&out.pieces.length){out.pieces.length=1;out.clean=out.pieces[0].r.item}
  return out;
}
async function explain(text,known){
  if(demo)return new Promise(r=>setTimeout(()=>r(sortSimilar(lessonOf(SAMPLE_LESSON,text))),900));
  const L=lessonOf(await gem('teacher',teach.explain,`HIS TEXT: ${JSON.stringify(text.slice(0,300))}${known?`\nHe already has it in his notes with this meaning: "${known.meaning}". Explain exactly that meaning, as a ${known.type}, and use this same item: "${known.item}".`:''}`,EXPLAIN,{temperature:.2,ms:45000}),text);
  // a second reading: what is not surely right does not reach him
  const q=[];L.pieces.forEach(p=>{p.slips.forEach(m=>q.push([m,'MISTAKE',`wrong: "${m[0]}" right: "${m[1]}"`]));p.sim.filter(s=>s.same).forEach(s=>q.push([s,'SWAP',`"${p.r.example}" becomes "${s.gap?p.ex[0].s.replace(GAP,()=>s.gap):s.answer}"`]));p.ex.forEach(e=>q.push([e,'EXAMPLE',`target: "${p.r.item}" (${p.r.meaning}). "${fullOf(e)}"`]))});
  if(q.length&&teach['explain-check'])try{const v=await gem('reviewer',teach['explain-check'],q.map(([,k,s],i)=>`${i+1}. ${k}: ${s}`).join('\n'),arr({n:INT,why:TX,ok:BO}),{ms:24000});
    const bad=new Set(v.filter(x=>x.ok===false).map(x=>q[x.n-1]?.[0]));for(const p of L.pieces){p.slips=p.slips.filter(m=>!bad.has(m));p.sim.forEach(s=>{if(bad.has(s))s.same=false});const good=p.ex.filter(e=>!bad.has(e));if(good.length){p.ex=good;p.r.example=fullOf(good[0])}}}catch{L.alone=true}
  return sortSimilar(L);
}
const sortSimilar=L=>{for(const p of L.pieces){p.r.also=p.sim.filter(s=>s.same).map(({same,...s})=>s);p.near=p.sim.filter(s=>!s.same).map(({same,gap,...s})=>s)}return L}; // the ones that can take its place, and the ones that only look similar
const soundsOf=L=>learnSounds([L.clean,...L.pieces.flatMap(p=>[p.r.item,...p.ex.map(fullOf),...p.sim.map(s=>s.answer),...p.slips.map(m=>m[1])])]);
const pieceHTML=(p,head)=>{const {r}=p, list=[...(r.also||[]),...p.near];return `${head?`<h3>${esc(r.item)}${lv(r.cefr)}</h3>${GRAM(r)?'':sound(r.item,spoken(r))}`:''}<p class="${head?'':'ask'}">${esc(r.meaning)}</p>${p.form||p.use?`<div class="lesson">${p.form?`<p class="form">${esc(p.form)}</p>`:''}${p.use?`<p>${esc(p.use)}</p>`:''}</div>`:''}
  <h4>Examples</h4>${p.ex.map(e=>`<div class="exa">${reader(fullOf(e))}${canSpeak?`<button class="say1" data-say="${esc(fullOf(e))}" aria-label="Hear the sentence">${icon('sound')}</button>`:''}</div>`).join('')}
  ${list.length?`<h4>Similar words</h4><ul class="alts">${list.map(a=>`<li><b>${esc(a.answer)}</b>${lv(a.cefr)}${small(a.answer)}${esc(a.note)}</li>`).join('')}</ul>`:''}${slipsHTML(p.slips)}${extra(r)}`};
const slipsHTML=l=>l?.length?`<h4>Typical mistakes</h4><ul class="alts why">${l.map(([w,g,y])=>`<li><s>${esc(w)}</s>${reader(g)}${esc(y)}</li>`).join('')}</ul>`:'';
const TONE={slang:'Slang: only with friends',informal:'Informal',formal:'Formal',academic:'Academic: good for essays',literary:'Literary',neutral:'Neutral: anywhere'};
function lessonHTML(L){
  const one=L.pieces.length===1&&L.kind!=='sentence', p0=L.pieces[0];
  return `${low(L.said)!==low(L.clean)?`<p class="soft small">You saved: ${esc(L.said)}</p>`:''}<p class="word ${L.kind==='sentence'?'long':''}">${esc(L.clean)}${one?lv(p0.r.cefr):''}</p>${L.kind==='sentence'?reader(L.clean)+hearAll(L.clean):sound(L.clean,one?spoken(p0.r):L.clean)}${L.fixed?`<p class="why0">${esc(L.fixed)}</p>`:''}
  <p class="ask">${esc(L.idea)}</p><p><span class="tone1">${esc(TONE[L.tone]||cap(L.tone||'neutral'))}</span></p>${L.when?`<p><b>When:</b> ${esc(L.when)}</p>`:''}${L.skeleton&&L.kind==='sentence'?`<div class="lesson"><p><b>Make your own:</b></p><p class="form">${esc(L.skeleton)}</p></div>`:''}
  ${one?pieceHTML({...p0,r:{...p0.r,meaning:low(p0.r.meaning)===low(L.idea)?'':p0.r.meaning}},false):L.pieces.length?`<h2>Worth keeping (${L.pieces.length})</h2>${L.pieces.map((p,i)=>`<section class="rev">${pieceHTML(p,true)}<label class="keep1"><input type="checkbox" data-keep="${i}" checked> Learn this piece</label></section>`).join('')}`:'<p class="soft">There is nothing special to memorise here.</p>'}${L.alone?'<p class="soft small">The second reading did not answer this time, so read the typical mistakes with care.</p>':''}${guide(L.clean,...L.pieces.map(p=>p.r.item))}`;
}
function keepLesson(L,pieces,known,wantOff=true){ // everything goes to his memory: the words, how they work, the examples as exercises and the whole sentence
  const now=Date.now(), min1=wantOff?Math.max(1,Math.min(5,Math.round((now-(R?.last||now))/6e4))):0;if(R)R.last=now;const d={date:today(),round:'words explained',...(min1?{minutes:min1}:{}),answers:[],learned:[],explain:[],bank:[],wake:[],unwanted:wantOff?[L.said]:[]};
  for(const p of pieces){const old=find(p.r.item), item=old?old.item:p.r.item;
    if(!old)d.learned.push({...p.r,project:undefined,seen_in:L.kind==='sentence'?L.clean:''});else if(queue.includes(old))d.wake.push(old.item);
    d.explain.push({item,form:p.form,use:p.use,slips:p.slips,near:p.near,also:p.r.also,parts:p.r.parts,collocations:p.r.collocations,watch_out:p.r.watch_out});d.bank.push(...p.ex.map(({by,...ex})=>({item,ex})));if(known)d.answers.push({item,result:'right',mode:'recognise'})}
  if(L.kind==='sentence')d.sentences_kept=[{text:L.clean,said:L.said,idea:L.idea,tone:L.tone,when:L.when,skeleton:L.skeleton,fixed:L.fixed,pieces:pieces.map(p=>p.r.item)}];
  if(demo)absorb(d);else{keep(d);absorb(d)}
  return pieces.map(p=>find(p.r.item)).filter(Boolean);
}
const TUTOR_SAYS='break-down my saved list';
function teachList(list,back='words'){
  const out=()=>{home(null,'',back);if(!demo)push().catch(()=>{})};
  if(!list.length)return home('Your list is empty. Save a word or a sentence first.','fb mid','words');
  if(!ai&&!demo){const me=page('Learn what you saved',out);app.innerHTML=`<div class="end">${kilo('think')}<h2>Two ways to learn them</h2></div><section class="rev"><h3>Here, in a few seconds</h3><p>Gemini explains each one with its sound, examples, similar words and typical mistakes. You need your free key on this device.</p><button class="go" id="k1">Add my key</button></section><section class="rev"><h3>With your tutor</h3><p>In Antigravity, in a new chat of your project.</p><button id="k2" style="width:100%">Copy "${TUTOR_SAYS}"</button></section>`;$('#k1').onclick=()=>{setup();$('#ak')?.scrollIntoView({block:'center'});$('#ak')?.focus()};$('#k2').onclick=e=>copyTo(e.currentTarget,TUTOR_SAYS);return me}
  const me=page('Learn what you saved',out);me.list=[...list];me.new=[];me.n=0;me.last=Date.now();const C={};
  const get=i=>C[i]??=bankReady.then(()=>explain(me.list[i])).then(async L=>{await soundsOf(L).catch(()=>{});return L}).catch(e=>{delete C[i];throw e});
  const go=d=>{me.i+=d;draw()};
  async function draw(){
    if(R!==me)return;if(me.i>=me.list.length)return end();
    const i=me.i, text=me.list[i];dots(me.list.length,i);say(`${i+1} of ${me.list.length}`);scrollTo(0,0);let L,html;
    app.innerHTML=thinking('Preparing your lesson',`<b>${esc(text)}</b>: its sound, examples, similar words and typical mistakes. A second reading checks it.`);
    try{L=await get(i);html=lessonHTML(L)}catch(e){console.error(e);if(R!==me||me.i!==i)return;
      app.innerHTML=`<div class="end">${kilo('oops')}<h2>Not this time</h2><p>${whyAI(e)} "${esc(text)}" stays on your list.</p></div><button class="go" id="r1">Try again</button><div class="row" style="margin-top:10px"><button id="r2">Skip it</button><button id="r3">Ask my tutor</button></div>`;$('#r1').onclick=draw;$('#r2').onclick=()=>go(1);$('#r3').onclick=e=>copyTo(e.currentTarget,TUTOR_SAYS);return}
    if(R!==me||me.i!==i)return; if(me.list[i+1])get(i+1).catch(()=>{});
    app.innerHTML=`${html}<div class="dock solo teach"><div><button class="go" id="t1" style="margin:0">${L.pieces.length?'Save it and go on':'Take it off my list'}</button><div class="three"><button id="t2" ${L.pieces.length?'':'hidden'}>I know it</button><button id="t3">Later</button><button id="t4">Delete</button></div></div></div>`;
    const chosen=()=>L.pieces.filter((_,k)=>app.querySelector(`[data-keep="${k}"]`)?.checked??true);
    $('#t1').onclick=()=>{me.new.push(...keepLesson(L,chosen()));me.n++;ping('right');go(1)};
    $('#t2').onclick=()=>{keepLesson(L,chosen(),true);me.n++;ping('mid');go(1)};
    $('#t3').onclick=()=>go(1);
    $('#t4').onclick=()=>{const d={date:today(),round:'word deleted',answers:[],unwanted:[text]};if(!demo)keep(d);absorb(d);go(1)};
    if(canSpeak&&!sfx)return;if(canSpeak)setTimeout(()=>{if(R===me&&me.i===i)speak(L.pieces.length===1&&L.kind!=='sentence'?spoken(L.pieces[0].r):L.clean,.9,'ipa')},250);
  }
  function end(){
    const l=[...new Set(me.new)];dots(me.list.length,me.list.length);say('');scrollTo(0,0);
    app.innerHTML=`<div class="end">${kilo(me.n?'cheer':'happy')}<h2>${me.n?`${me.n} explained`:'They stay on your list'}</h2><p>${l.length?'Now make them yours: a short round while they are fresh.':saved.length?'You can come back when you want.':'Your list is clean.'}</p><p id="sv" role="status"></p></div>${l.length?`<button class="go" id="e1">Practise ${l.length===1?'it':`these ${l.length}`} now</button><ul class="done" style="margin-top:14px">${l.map(r=>`<li><span>${esc(r.item)}</span><span class="soft">${esc(r.type)}</span></li>`).join('')}</ul>`:''}<button id="e2" style="width:100%;text-align:center;margin-top:12px">Back to my words</button><p class="soft small">They are in your words now. Search them there at any time to see all of this again, and they come back in your daily rounds.</p>`;
    $('#e2').onclick=out;if(l.length){ping('end');$('#e1').onclick=()=>{const a=mix(l).slice(0,8),steps=a.map(r=>({r,first:true})).concat(a.map(r=>({r,kinds:['gap','order','recall','turn','pick','listen']})));begin({mode:'learned',title:'What I saved',steps,plan:slim(steps),i:0,answers:[],sent:0,total:steps.length})}}
    if(me.n)save($('#sv'));
  }
  me.i=0;draw();
}
async function deepen(r,el){ // more about a word that he already has
  if(!ai&&!demo){el.textContent='You need your Gemini key for this. It is free: Settings.';return}
  el.disabled=true;el.textContent='Asking Gemini…';
  try{const L=await explain(r.item,r), p=L.pieces[0];if(!p)throw Object.assign(new Error('ai'),{status:'bad'});p.r={...p.r,item:r.item};await soundsOf(L).catch(()=>{});L.kind='word';keepLesson(L,[p],false,false);if(!demo)push().catch(()=>{});if($('#wd').open)card1(r)}
  catch(e){el.disabled=false;el.textContent=whyAI(e)+' Try again'}
}
function sentence1(k){ // one of his sentences, with its explanation
  const d=$('#wd');learnSounds([k.text]).then(()=>{if(d.open&&d.dataset.s===k.text)$('#srd').innerHTML=reader(k.text)});d.dataset.s=k.text;
  d.innerHTML=`<p class="kind" style="margin:0">sentence</p><p class="word long" style="margin-top:6px">${esc(k.text)}</p><div id="srd">${reader(k.text)}</div>${hearAll(k.text)}<p class="ask">${esc(k.idea)}</p>${k.tone?`<p><span class="tone1">${esc(TONE[k.tone]||cap(k.tone))}</span></p>`:''}${k.when?`<p><b>When:</b> ${esc(k.when)}</p>`:''}${k.skeleton?`<div class="lesson"><p><b>Make your own:</b></p><p class="form">${esc(k.skeleton)}</p></div>`:''}${k.fixed?`<p class="why0">${esc(k.fixed)}</p>`:''}${k.pieces?.length?`<h2>Its pieces</h2><div class="list">${k.pieces.map(find).filter(Boolean).map(r=>`<button data-w="${esc(r.item)}"><i class="${STATE[state(r)][0]}"></i><b>${esc(r.item)}</b><small>${esc(r.meaning)}</small></button>`).join('')}</div>`:''}<button class="go" id="wx" style="margin-top:14px">Close</button>`;
  $('#wx').onclick=()=>d.close();d.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>card1(find(b.dataset.w)));if(!d.open)d.showModal();d.scrollTop=0;
}
