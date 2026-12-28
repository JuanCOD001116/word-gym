/* ---------- listening: like the exam. The audio plays once, and the corrections come at the end ---------- */
const MON='january february march april may june july august september october november december'.split(' ');
function heard(x){ // the same answer written in different ways: £27.50, 27.50 pounds, 3rd March, March 3. Same rules as listening.py
  let s=low(tidy(x).replace(/[£$€%]/g,'')).replace(/^[ .,]+|[ .,]+$/g,'');
  if(/\d/.test(s)){s=s.replace(/(\d),(\d{3})\b/g,'$1$2').replace(/(\d)[.:](\d\d)\b/g,'$1:$2').replace(/(\d)(st|nd|rd|th)\b/g,'$1').replace(/(\d)(am|pm|kg|cm)\b/g,'$1').replace(/\b(of|the|am|pm|a\.m\.?|p\.m\.?|o'clock|pounds?|euros?|dollars?|kg|kilos?|cm|per cent|percent)(?![a-z])/g,' ');
    const m=s.trim().match(new RegExp(`^(${MON.join('|')})\\s+(\\d+)$`));return(m?m[2]+m[1]:s).replace(/[\s-]/g,'')}
  return s.replace(/[^a-z' ]/g,' ').split(/\s+/).filter(Boolean).join(' ').replace(/^(the|a|an) /,'');
}
const markOf=(skill,right,total)=>{const p=right/total*40, T=skill==='listening'?[[39,9],[37,8.5],[35,8],[32,7.5],[30,7],[26,6.5],[23,6],[18,5.5],[16,5],[13,4.5],[10,4],[6,3.5]]:[[39,9],[37,8.5],[35,8],[33,7.5],[30,7],[27,6.5],[23,6],[19,5.5],[15,5],[13,4.5],[10,4],[8,3.5]];return T.find(([n])=>p>=n)?.[1]??3};
const half=n=>Math.round(n*2)/2;
const PART=['','Part 1: a phone call','Part 2: a talk about a place','Part 3: students at work','Part 4: a lecture'];
const heardDone=t=>Object.values(did).some(s=>['Listening ','Sunday listening ','Sunday talk '].some(x=>s.has(x+t.id))||[...s].some(n=>/^Full \S+ l\d /.test(n)&&n.endsWith(' '+t.id)));
const levelEar=()=>{const l=marks.filter(m=>m.skill==='listening'&&m.total&&/^app: (Listening|Sunday)/.test(m.topic)).slice(-4);if(!l.length)return 6;const p=l.reduce((a,m)=>a+m.correct,0)/l.reduce((a,m)=>a+m.total,0);return p>.85?7.5:p>.65?7:p>.45?6.5:6};
const nextEar=(f=()=>true)=>listens.filter(t=>!heardDone(t)&&f(t)).sort((a,b)=>Math.abs(a.band-levelEar())-Math.abs(b.band-levelEar())||!sound1[a.id]-!sound1[b.id])[0];
async function audioOf(t){ // the recorded voices, or the voices of the browser if they are not ready
  const info=sound1[t.id];
  if(info&&!demo)try{const buf=await (await gh(`00-System/audio/${t.id}.mp3?v=${info.secs}`,{cache:'force-cache'})).arrayBuffer(), a=new Audio(URL.createObjectURL(new Blob([buf],{type:'audio/mpeg'})));a.preload='auto';if(info.by==='kokoro')a.playbackRate=a.defaultPlaybackRate=Math.max(.82,Math.min(1,165/(t.lines.reduce((n,l)=>n+nw(l[1]),0)/info.secs*60))); // these voices run: the real exam speaks at about 165 words a minute
    let until=0,end=()=>{};
    a.onended=()=>{end()};a.ontimeupdate=()=>{if(until&&a.currentTime>=until){until=0;a.pause()}};
    return{real:true,accent:info.accent,unlock(){a.muted=true;a.play().then(()=>{a.pause();a.currentTime=0;a.muted=false}).catch(()=>{a.muted=false})},play(f){end=f;until=0;a.muted=false;return a.play()},pause(){a.pause()},resume(){a.play()},back(){a.currentTime=Math.max(0,a.currentTime-8)},line(i){until=info.marks[i+1]??info.secs;a.currentTime=info.marks[i];a.play()},at:()=>a.currentTime/(a.duration||info.secs),stop(){a.pause();until=0;end=()=>{}}}}catch{}
  if(!canSpeak)return null; let V=null,on=0,i=0,paused1=false,run=0;
  const vs=()=>{if(V)return V;const l=mix([...new Set(voices.map(land))]).map(c=>voices.filter(v=>land(v)===c)[0]);const k=Object.keys(t.voices);return V=Object.fromEntries(k.map((x,n)=>[x,l[n%Math.max(1,l.length)]]))};
  const read=(n,then)=>{const u=new SpeechSynthesisUtterance(t.lines[n][1]),v=vs()[t.lines[n][0]];if(v){u.voice=v;u.lang=v.lang}else u.lang='en-GB';u.pitch=t.lines[n][0]==='B'?1.15:.95;u.rate=.97;u.onend=then;u.onerror=then;speechSynthesis.speak(u)};
  const from=(n,f)=>{const me=++run;const step=k=>{if(me!==run)return;i=k;if(k>=t.lines.length)return f();read(k,()=>{if(me===run)setTimeout(()=>step(k+1),160)})};step(n)};let fin=()=>{};
  return{real:false,accent:'',unlock(){},play(f){fin=f;speechSynthesis.cancel();from(0,f);return Promise.resolve()},pause(){run++;speechSynthesis.cancel()},resume(){from(i,fin)},back(){run++;speechSynthesis.cancel();from(Math.max(0,i-1),fin)},line(n){run++;speechSynthesis.cancel();const me=run;read(n,()=>{})},at:()=>i/t.lines.length,stop(){run++;speechSynthesis.cancel()}};
}
async function listening(t,how){ // how: 'sunday', 'full' or 'session', or nothing if he only practises
  const sunday=how==='sunday', full=how==='full', again=heardDone(t)&&!full, back=BACK[how]||'listening', leave1=()=>{me.A?.stop();home(null,'',back)};
  const me=page('IELTS listening',()=>me.busy&&!me.done?sure('Leave this listening?','Your answers here are not saved.','Leave',leave1):leave1());
  app.innerHTML=`<h2>${esc(t.title)}</h2><p class="soft">${PART[t.part]}. ${t.q.length} questions, about ${Math.round(t.lines.reduce((a,l)=>a+l[1].split(' ').length,0)/150)+1} minutes.</p><div class="lesson"><p><b>How it works:</b> first you have 40 seconds to read the questions. Then the audio plays <b>once</b>. Write while you listen.</p><p>${t.part===1?'Listen for people who change their mind: the first number is often a trap.':'The questions use other words. Listen for the idea, not for the word.'}</p></div><p id="au" class="soft" role="status">Getting the audio…</p><button class="go" id="g1" disabled>Start: one time, like the exam</button>${sunday||full?'':'<button id="g2" disabled style="width:100%;text-align:center;margin-top:10px">Train: I can stop and go back</button>'}`;
  const A=me.A=await audioOf(t);if(R!==me){A?.stop();return} if(!A){$('#au').textContent='This browser has no voices, so it cannot play this one.';return}
  $('#au').textContent=A.real?`Accent: ${A.accent}.`:'The real voices of this one are still being recorded. For now, your browser reads it.';
  const begin1=train=>{A.unlock();me.busy=true;me.t=Date.now();
    app.innerHTML=`<div class="tape"><button id="p1" class="go">Play now</button><div><b id="p2">Read the questions</b><div class="meter"><i id="p3" style="width:0"></i></div></div>${train?'<div class="row" id="p4" hidden><button id="p5">Pause</button><button id="p6">Back 8 seconds</button></div>':''}</div><form id="rq"><h2 style="margin-top:14px">${esc(t.head)}</h2>${t.map?planSVG(t.map):''}${questionsHTML(t)}<p class="err" id="ch" hidden></p><button class="go">Finish and check</button></form>`;
    scrollTo(0,0);let left=40,playing=false,over=false;const say2=x=>{if($('#p2'))$('#p2').textContent=x};
    const play=()=>{if(playing||R!==me)return;playing=true;$('#p1').hidden=true;if($('#p4'))$('#p4').hidden=false;say2(train?'Listen':'Listen: it plays only once');A.play(()=>{over=true;if(R===me&&!me.done){say2('End. Check your answers.');$('#p3').style.width='100%'}})?.catch?.(()=>{playing=false;$('#p1').hidden=false;say2('Press to play')})};
    $('#p1').onclick=play;if(train){let stop=false;$('#p5').onclick=e=>{stop=!stop;stop?A.pause():A.resume();e.target.textContent=stop?'Continue':'Pause'};$('#p6').onclick=()=>{A.back();stop=false;$('#p5').textContent='Pause'}}
    const tick=()=>{if(R!==me||me.done)return;if(!playing){say2(`Read the questions. It starts in ${left} s`);if(left--<=0)play()}else if(!over)$('#p3').style.width=A.at()*100+'%';setTimeout(tick,1000)};tick();
    $('#rq').onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&e.target.type==='text'){e.preventDefault();const l=[...app.querySelectorAll('#rq input[type=text]')];l[l.indexOf(e.target)+1]?.focus()}};
    $('#rq').onsubmit=async e=>{e.preventDefault();if(me.done)return;
      const mine=t.q.map(answerIn), empty=mine.filter(x=>!x).length;
      if((empty||!over)&&$('#ch').hidden){$('#ch').hidden=false;$('#ch').textContent=`${!over?'The audio has not finished. ':''}${empty?`${empty} ${empty===1?'question is':'questions are'} empty. A wrong answer costs nothing, so always write something. `:''}Press again to finish.`;return}
      me.done=true;A.stop();const m=minutes();$('.tape').remove();$('#ch').hidden=true;$('#rq .go').hidden=true;const near=(q,i,good,list)=>!good&&q.t==='gap'&&mine[i]&&list.some(x=>dist(heard(x),heard(mine[i]))<=2&&heard(x).length>4);
      const marks1=markAll(t,mine,(a,b)=>heard(a)===heard(b),(q,i,good,list)=>`${near(q,i,good,list)?'<p>Very close, but in the exam the spelling and every number count.</p>':''}${q.why?`<p>${esc(q.why)}</p>`:''}<p class="hl">“${esc(t.lines[q.line][1])}”</p><button type="button" data-line="${q.line}">Hear this part again</button>`), ok=marks1.filter(Boolean).length;
      const logs=examLogs(t,mine,marks1,'listening'), round=(full?`Full ${flow.id} ${flow.k} `:sunday?(t.part===1?'Sunday listening ':'Sunday talk '):'Listening ')+t.id, data={date:today(),round,minutes:m,answers:[],exam:{skill:'listening',right:ok,total:t.q.length,accent:A.accent,note:train?'with pauses':''},...(logs.length?{attempts:logs.map(attemptOut)}:{})}, lv0=level();if(!again){if(!demo)keep(data);absorb(data)}flowDone(`${ok} of ${t.q.length} right`);if(full)return fullSaved();
      say(`${ok} of ${t.q.length} right`);
      app.insertAdjacentHTML('afterbegin',`<div class="end">${kilo(ok>=t.q.length*.6?'cheer':'happy')}<h2>${ok} of ${t.q.length}</h2><p>${ok===t.q.length?'Perfect ear.':ok>=t.q.length*.75?'That is the level of a band 7.':ok>=t.q.length*.5?'Good base. Hear again each part that you missed.':'This is what we train. Press "Hear this part again" in each mistake, and read it at the same time.'}</p><p id="sv" role="status">${again?'You already did this one, so it does not count again.':'Saving to your progress…'}</p>${again?'':party1(lv0)}</div><div id="cb"></div>`);
      app.insertAdjacentHTML('beforeend',`<details><summary>Read the whole script</summary><p class="soft small">Press a line to hear it.</p><div class="script">${t.lines.map((l,i)=>`<button type="button" data-line="${i}"><b>${esc(t.who[l[0]]||l[0])}</b> ${esc(l[1])}</button>`).join('')}</div></details><button class="go" id="hm" style="margin-top:16px">${BACK_TO[how]||'Back to listening'}</button>`);
      app.querySelectorAll('[data-line]').forEach(b=>b.onclick=()=>A.line(+b.dataset.line));$('#hm').onclick=()=>{leave1();scrollTo(0,0)};scrollTo(0,0);ping('end');if(ok===t.q.length)rain();coachBox($('#cb'),logs);if(!again)await save($('#sv'));
    }};
  $('#g1').disabled=false;$('#g1').onclick=()=>begin1(false);if($('#g2')){$('#g2').disabled=false;$('#g2').onclick=()=>begin1(true)}
}

