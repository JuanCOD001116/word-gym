/* ---------- the sounds lab: his ear first, and then his mouth ---------- */
let lab1={pairs:[],endings:[],stress:[],links:[],aloud:[]}; // 00-System/sounds-lab.json
const LAB=[['pairs','ear','Two sounds','Ship or sheep? 10 questions'],['endings','sound','The end of the word','Worked, asked, months'],['stress','weight','The strong syllable','Photograph, photography'],['links','link','Words that join','An apple sounds like "a napple"'],['aloud','chat','Read it aloud','Gemini listens to your sounds']];
const slashed=w=>{const s=soundOf(w,1)||soundOf(w,0);return s?`<span class="ipa">/${esc(clean(s))}/</span>`:''};
function soundsTab(){
  return `${backTo}<h2 style="margin-top:10px">Sounds lab</h2><p>You cannot say a sound that you do not hear. First train your ear, and then your mouth. In IELTS, pronunciation is a quarter of your speaking mark.</p>${lab1.pairs.length&&canSpeak?weakCard('sounds'):''}<div class="modes">${LAB.map(([k,i,t,s])=>`<button data-lab="${k}" ${!lab1[k]?.length||k!=='aloud'&&!canSpeak?'disabled':''}>${icon(i,1)}<span><b>${t}</b><small>${s}</small></span></button>`).join('')}</div>${lab1.pairs.length?'':'<p class="soft">The sounds are not here yet. Try in a minute.</p>'}`;
}
/** One question of each kind: what it plays, what he can choose, and what he learns after. */
const LABQ={
  pairs:x=>{const w=pick1([x.a,x.b]);return{ask:'Which word do you hear?',say:w,opts:[x.a,x.b],good:w,words:[x.a,x.b],why:x.tip}},
  endings:x=>x.pair?{ask:'Which one do you hear?',say:pick1(x.pair),opts:x.pair,words:[],why:x.tip,get good(){return this.say}}:{ask:`How does it end? <b>${esc(x.w)}</b>`,say:x.w,quiet:true,opts:['/t/','/d/','/ɪd/'],good:x.e,words:[x.w],why:x.tip||{'/t/':'After a sound without voice (p, k, f, s, sh, ch), "-ed" is only a t. There is no extra syllable.','/d/':'After a sound with voice, "-ed" is only a d. There is no extra syllable.','/ɪd/':'Only after t or d, "-ed" is a new syllable.'}[x.e]},
  stress:x=>({ask:'Press the strong syllable',say:x.s.join(''),quiet:true,opts:x.s,good:x.i,byPlace:true,words:[x.s.join('')],why:x.tip}),
  links:x=>({ask:'Write what you hear',say:x.p,write:true,good:x.p,words:[],why:x.how}),
};
async function soundsRound(kind){
  if(kind==='aloud')return speaking('aloud');
  const list=mix(lab1[kind]).slice(0,kind==='links'?6:10).map(LABQ[kind]), me=page('Sounds lab',()=>home(null,'','sounds'));let right=0;const lost=[];await learnSounds(list.flatMap(q=>q.words)).catch(()=>{});
  const show1=i=>{
    if(R!==me)return;const q=list[i];if(!q)return end();dots(list.length,i);say(`${i+1} of ${list.length}`);scrollTo(0,0);const v=anyVoice(Math.random()+'');
    app.innerHTML=`<p class="ask">${q.ask}</p>${q.quiet?'':'<div class="play"><button id="v">Hear it</button><button id="sl">Slowly</button></div>'}${q.write?'<form id="f"><input id="a" aria-label="What you hear" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"><button class="go" style="margin-top:12px">Check</button></form>':`<div class="opts ${q.byPlace?'syl':''}">${q.opts.map((o,k)=>`<button data-k="${k}">${esc(o)}</button>`).join('')}</div>`}`;
    if($('#v')){$('#v').onclick=()=>speak(q.say,.95,v);$('#sl').onclick=()=>speak(q.say,.6,v);speak(q.say,.95,v)}
    const done=(ok,given)=>{right+=ok;if(!ok)lost.push(q);ping(ok?'right':'wrong');if(q.quiet)speak(q.say,.9,'ipa');
      app.insertAdjacentHTML('beforeend',`<div class="fb ${ok?'ok':'no'}"><b class="h">${ok?'Right.':'Listen again.'}</b>${q.write?`<p><b>${esc(q.good)}</b></p>${!ok&&given?`<p>You wrote: ${esc(given)}</p>`:''}`:''}${q.words.map(w=>`<p><b>${esc(w)}</b> ${slashed(w)} <button class="mini1" data-ipa data-say="${esc(w)}">Hear it</button></p>`).join('')}${q.words.length?'':`<p><button class="mini1" data-ipa data-say="${esc(q.say)}">Hear it again</button></p>`}<p>${esc(q.why||'')}</p></div><div class="dock ${ok?'ok':'no'}"><div>${kilo(ok?'cheer':'oops')}<p style="margin:0"><b>${ok?'Good ear':'Now you know it'}</b></p><button class="go next" id="next">${list[i+1]?'Continue':'See the result'}</button></div></div>`);
      $('#next').onclick=()=>show1(i+1);$('#next').focus({preventScroll:true});const b=$('.fb').getBoundingClientRect();if(b.bottom>innerHeight-130)scrollBy({top:b.bottom-innerHeight+140})};
    if(q.write){$('#f').onsubmit=e=>{e.preventDefault();const g=tidy($('#a').value);if(!g||$('#a').disabled)return;$('#a').disabled=true;$('#f .go').hidden=true;const w=x=>low(x).replace(/[^a-z' ]/g,'').trim();done(w(g)===w(q.good),g)};if(matchMedia('(hover:hover)').matches)$('#a').focus()}
    else app.querySelectorAll('.opts button').forEach((b,k)=>b.onclick=()=>{const good=q.byPlace?k===q.good:q.opts[k]===q.good;app.querySelectorAll('.opts button').forEach((x,j)=>{x.disabled=true;if(q.byPlace?j===q.good:q.opts[j]===q.good)x.classList.add('ok')});if(!good)b.classList.add('no');done(good)});
  };
  async function end(){
    const lv0=level(), data={date:today(),round:'Sounds: '+LAB.find(([k])=>k===kind)[2].toLowerCase(),minutes:minutes(),answers:[],exam:{skill:'pronunciation',right,total:list.length},skills:{sounds:{[kind]:[right,list.length]}}};if(!demo)keep(data);absorb(data);dots(list.length,list.length);say('');scrollTo(0,0);
    app.innerHTML=`<div class="end">${kilo(right>=list.length*.7?'cheer':'happy')}<h2>${right} of ${list.length}</h2><p>${right===list.length?'Perfect ear.':'Repeat these aloud, exaggerating the difference.'}</p><p id="sv" role="status">Saving to your progress…</p>${party1(lv0)}</div>${lost.map(q=>`<div class="rev">${(q.words.length?q.words:[q.say]).map(w=>`<p><b>${esc(w)}</b> ${slashed(w)} <button class="mini1" data-ipa data-say="${esc(w)}">Hear it</button></p>`).join('')}<p class="soft">${esc(q.why||'')}</p></div>`).join('')}<button class="go" id="e1">Another round</button><button id="e2" class="wide1">Back to the sounds lab</button>`;
    $('#e1').onclick=()=>soundsRound(kind);$('#e2').onclick=()=>home(null,'','sounds');ping('end');if(right===list.length)rain();await save($('#sv'));
  }
  show1(0);
}

/* ---------- five minutes to plan an essay: the part that decides the band ---------- */
const PLANQ=[['opinion','Your answer to the question, in one sentence'],['one','First main idea'],['ex1','An example or a reason for it'],['two','Second main idea'],['ex2','An example or a reason for it']];
const PLANF=obj({comments:arr({part:{type:'STRING',enum:PLANQ.map(x=>x[0])},good:BO,note:TX}),answers_question:BO,errors:ERR,better:arr({part:{type:'STRING',enum:PLANQ.map(x=>x[0])},text:TX}),next:TX});
function essayPlan(keepTask){
  const t=keepTask||old1('plan',prompts.task2), me=page('Plan an essay',()=>home(null,'','writing'));
  app.innerHTML=`<h2>Five minutes, one plan</h2><p class="ask">${esc(t.q)}</p><div class="lesson"><p><b>Do not write the essay.</b> Write only short notes. Two ideas that are really different, and one concrete example for each.</p></div><form id="wf">${PLANQ.map(([k,l])=>`<label for="p-${k}">${l}</label><textarea id="p-${k}" rows="2" spellcheck="false" autocomplete="off"></textarea>`).join('')}<p class="soft count"><span></span><span id="ck"></span></p><p class="err" id="ch" hidden></p><button class="go">Look at my plan</button></form>`;
  const clock=()=>{if(R!==me||me.done||!$('#ck'))return;const s=300-Math.floor((Date.now()-me.t)/1e3);$('#ck').textContent=s>=0?`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')} left`:'Time is up: finish your sentence';setTimeout(clock,1000)};clock();
  $('#wf').onsubmit=async e=>{e.preventDefault();const P=Object.fromEntries(PLANQ.map(([k])=>[k,tidy($('#p-'+k).value)])), empty=PLANQ.filter(([k])=>!P[k]), fail=x=>{$('#ch').hidden=false;$('#ch').textContent=x};
    if(empty.length>2)return fail('Write at least your answer and two ideas.');if(!ai&&!demo)return fail('This needs your Gemini key, in Settings.');
    const b=$('#wf .go');b.disabled=true;b.textContent='Reading your plan…';let o;
    try{o=demo?await new Promise(r=>setTimeout(()=>r({comments:PLANQ.map(([part],i)=>({part,good:i!==2,note:i===2?'This is general. Name one place, one person or one number.':'Clear and to the point.'})),answers_question:true,errors:[],better:[{part:'ex1',text:'In my city, the library lends 3D printers, and small shops use them.'}],next:'Choose examples that you have seen yourself.'}),900)):await gem('examiner',teach.plan,`QUESTION: ${t.q}\n\nHIS PLAN:\n${PLANQ.map(([k])=>`${k}: ${P[k]||'(empty)'}`).join('\n')}`,PLANF,{temperature:.3,ms:45000})}
    catch(x){if(R!==me)return;b.disabled=false;b.textContent='Try again';return fail(whyAI(x)+' Your plan is safe.')}
    if(R!==me)return;me.done=true;const whole=Object.values(P).join(' '), errors=okErrors(o.errors,whole), lv0=level(), data={date:today(),round:'Essay plan',chat:true,minutes:minutes(),answers:[],...(errors.length?{written:[{text:whole.slice(0,900),errors:errors.map(({rule,kind,wrong,right})=>({rule,kind,wrong,right})),now_right:[]}]}:{})};if(!demo)keep(data);absorb(data);scrollTo(0,0);
    app.innerHTML=`<div class="end">${kilo(o.answers_question?'cheer':'think')}<h2>${o.answers_question?'Your plan answers the question':'Careful: it does not answer the question yet'}</h2><p id="sv" role="status">Saving to your progress…</p>${party1(lv0)}</div>${PLANQ.map(([k,l])=>{const c=o.comments.find(x=>x.part===k)||{good:true,note:''}, g=o.better.find(x=>x.part===k)?.text;return `<div class="fb ${c.good?'ok':'mid'}"><b>${l}</b><p>${esc(P[k]||'Empty')}</p>${c.note?`<p>${esc(tidy(c.note))}</p>`:''}${g&&!c.good?`<p><b>Better:</b> ${esc(tidy(g))}</p>`:''}</div>`}).join('')}${errors.length?`<h2>Your English</h2>${errorList(errors)}`:''}<div class="fb mid"><b>Your next step</b><p>${esc(tidy(o.next))}</p></div><button class="go" id="e1">Write the essay with this plan</button><button id="e2" class="wide1">Plan another one</button>`;
    $('#e1').onclick=()=>desk('essay',t);$('#e2').onclick=()=>essayPlan();ping('end');await save($('#sv'))};
}

/* ---------- a real conversation: each question comes from what he has just said ---------- */
const TOPICS1=['something that you have learnt lately','a decision that you are thinking about','the best thing about your city, and the worst','a project that you are proud of','a habit that you would like to change','a person that you admire','what you would do with a free year','something that everybody likes and you do not'];
const NEXTQ=obj({heard:TX,question:TX});
function liveTalk(){ // the questions that speaking() asks are written one by one
  const about=pick1(TOPICS1);
  return {title:'A real conversation',about:'I ask, you answer, and my next question comes from what you said. Six turns. At the end you get every correction.',live:true,max:6,q:[{ask:`Let's talk about ${about}. What comes to your mind?`,secs:60}],
    async next(){const S=this, last=S.q.at(-1), before=S.q.slice(0,-1).map(q=>`YOU: ${q.ask}\nHE: ${q.heard||'(audio)'}`).join('\n');
      if(demo)return{ask:pick1(['Why do you think that happens?','Can you give me an example?','And how did you feel about it?']),secs:60};
      const parts=[{text:`${before}\nYOU: ${last.ask}\nHE: ${last.text?JSON.stringify(last.text):'(listen to the audio)'}\n\nTurn ${S.q.length} of ${S.max}.`}];if(last.blob)parts.push({inlineData:{mimeType:last.blob.type,data:await b64blob(last.blob)}});
      try{const o=await gem('coach',Agent.instructions(book.text,'talk'),parts,NEXTQ,{temperature:.7,ms:25000});last.heard=tidy(o.heard);return{ask:tidy(o.question)||'Tell me more about that.',secs:60}}catch(e){console.error(e);return{ask:['Why is that important to you?','Can you give me an example of that?','What would a friend say about it?'][S.q.length%3],secs:60}}}};
}
