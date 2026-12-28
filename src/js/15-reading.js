/* ---------- the IELTS zone: like the exam. No hints, and the corrections come at the end ---------- */
const BACK={sunday:'weekly',full:'full',session:'session'}, BACK_TO={sunday:'Back to the Sunday exam',session:'Back to my session'}; // where each activity returns
function ieltsTab(){
  const left=texts.filter(t=>!readDone(t)).sort((a,b)=>a.band-b.band), done=texts.filter(readDone), row=t=>`<button class="tp" data-r="${esc(t.id)}">${icon('exam',1)}<div><span>${esc(t.title)}</span><small>Around band ${t.band}. ${t.minutes} minutes, ${t.q.length} questions</small></div></button>`;
  return `${backTo}<h2 style="margin-top:10px">Reading</h2><p>Here there are no hints and no explanations while you answer. You see every mistake at the end, as in a real mock test.</p>
  ${left.length?`<div class="topics">${left.map(row).join('')}</div>`:`<p class="soft">${demo?'Connect your repository to see the texts.':texts.length?'You have read them all. A new one arrives in the morning.':'The texts are not here yet. Open the app again in a minute.'}</p>`}${done.length?`<details><summary>${done.length} finished</summary><div class="topics" style="margin-top:8px">${done.map(row).join('')}</div></details>`:''}`;
}
function reading(t,how){
  const sunday=how==='sunday', full=how==='full', again=readDone(t)&&!full;if(R)outside();
  R={reading:t,how,id:t.id,mode:'reading',title:t.title,steps:[],answers:[],i:0,sent:0,total:0,t:Date.now(),kinds:[]};document.body.classList.remove('home','setup');document.body.classList.add('playing','reading');$('#quit').hidden=false;$('#title').textContent='IELTS reading';guard();scrollTo(0,0);
  const me=R, clock=()=>{if(R!==me||R.answered)return;const s=t.minutes*60-Math.floor((Date.now()-me.t)/1e3);say(s>=0?`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')} left`:'Time is up. In the exam you would stop here.');setTimeout(clock,1000)};clock();
  app.innerHTML=`<article class="text"><h2>${esc(t.title)}</h2>${t.text.map((p,i)=>`<p>${t.lists?.headings?`<b class="pl">${'ABCDEFG'[i]}</b> `:''}${esc(p)}</p>`).join('')}</article><form id="rq"><h2>Questions</h2>${questionsHTML(t)}<p class="err" id="ch" hidden></p><button class="go">Finish and check</button></form>`;
  $('#rq').onsubmit=async e=>{e.preventDefault();if(R.answered)return;
    const mine=t.q.map(answerIn), empty=mine.filter(x=>!x).length;
    if(empty&&$('#ch').hidden){$('#ch').hidden=false;$('#ch').textContent=`${empty} ${empty===1?'question is':'questions are'} empty. In the exam, a wrong answer costs nothing, so always write something. Press again to finish.`;return}
    R.answered=true;$('#ch').hidden=true;$('#rq .go').hidden=true;const m=minutes(), w=x=>simple(x.replace(/\d/g,d=>'abcdefghij'[d])).replace(/^(the|a|an) /,''), marks1=markAll(t,mine,(a,b)=>w(a)===w(b),q=>`<p>${esc(q.why)}</p>`), ok=marks1.filter(Boolean).length;
    const logs=examLogs(t,mine,marks1,'reading');
    const data={date:today(),round:full?fullName(t.id):t.mine?'Text: '+t.title:(sunday?'Sunday reading ':'IELTS ')+t.id,minutes:m,answers:[],exam:{skill:'reading',right:ok,total:t.q.length},...(logs.length?{attempts:logs.map(attemptOut)}:{})}, lv0=level();if(!again){keep(data);absorb(data)}flowDone(`${ok} of ${t.q.length} right`);if(full)return fullSaved();
    const party=demo||again?0:done1();say(`${ok} of ${t.q.length} right in ${m} ${m===1?'minute':'minutes'}`);
    app.insertAdjacentHTML('afterbegin',`<div class="end">${kilo(ok>=t.q.length*.6?'cheer':'happy')}<h2>${ok} of ${t.q.length}</h2><p>${ok===t.q.length?'Perfect. The next text can be harder.':ok>=t.q.length*.7?'Solid. Look at where you slipped.':'Go question by question: the proof is in the text.'}</p><p id="sv" role="status">${again?'You had already read this one, so it does not count again.':'Saving to your progress…'}</p>${party?`<p class="party">Today counts. ${party===1?'Your streak starts now: 1 day.':`${party} days in a row.`}</p>`:''}${level()>lv0?`<p class="party">Level ${level()}.</p>`:''}</div>${t.used?.length?`<p><b>Your words in this text:</b> ${t.used.map(esc).join(', ')}.</p>`:''}<div id="cb"></div>`);
    app.insertAdjacentHTML('beforeend',`<button class="go" id="hm" style="margin-top:16px">${BACK_TO[how]||'Back to the texts'}</button>`);coachBox($('#cb'),logs);$('#hm').onclick=()=>{home(null,'',BACK[how]||'ielts');scrollTo(0,0)};scrollTo(0,0);ping('end');if(ok===t.q.length||party)rain();if(!again)await save($('#sv'));
  };
}
