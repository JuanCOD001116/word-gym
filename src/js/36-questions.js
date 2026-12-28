/* ---------- the questions of listening and reading: every kind of the exam, drawn and checked in one place ----------
   gap  a hole to write in      mc  one of several options      tfn  True / False / Not given, or Yes / No / Not given (yn)
   opt  one of a list that several questions share: headings, people, letters of a map, or the words of a box */
const listOf=(q,t)=>t.lists?.[q.from]||[], optName=(q,t,k)=>{const x=listOf(q,t).find(x=>x.k===k);return x?.t?`${x.k}. ${x.t}`:k};
const TFN=q=>q.yn?['Yes','No','Not given']:['True','False','Not given'];
const goodAnswers=q=>q.t==='gap'?q.s.match(/\{(.*?)\}/)[1].split('/'):[q.a];
const shown=(q,t,a)=>q.t==='opt'?optName(q,t,a):a;
const INTRO={gap:'Write one or two words and/or a number.',mc:'Choose one option.',tfn:'<b>True</b>: the text says it. <b>False</b>: the text says the opposite. <b>Not given</b>: the text does not say it.',yn:'<b>Yes</b>: the writer thinks so. <b>No</b>: the writer thinks the opposite. <b>Not given</b>: you cannot know what the writer thinks about it.',
  headings:'Choose the best heading for each paragraph. There are more headings than paragraphs.',people:'Who thinks this? You can use a name more than once.',map:'Look at the map and choose the letter of each place.',words:'Complete the summary with words from the box. You do not need all of them.'};
const groupOf=q=>q.t==='opt'?q.from:q.t==='tfn'&&q.yn?'yn':q.t;
const box1=(q,t)=>q.t!=='opt'||q.from==='map'?'':q.from==='words'?`<p class="bank1">${listOf(q,t).map(x=>`<span>${esc(x.k)}</span>`).join('')}</p>`:`<ul class="bank2">${listOf(q,t).map(x=>`<li><b>${esc(x.k)}</b> ${esc(x.t)}</li>`).join('')}</ul>`;
function questionsHTML(t){
  const input='<input type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" aria-label="Your answer">', pick=q=>`<select aria-label="Your answer"><option value="">Choose…</option>${listOf(q,t).map(x=>`<option value="${esc(x.k)}">${esc(x.t&&q.from!=='headings'?`${x.k}. ${x.t}`:x.k)}</option>`).join('')}</select>`;
  const told=new Set();
  return t.q.map((q,i)=>{const g=groupOf(q), first=!told.has(g);told.add(g);const radios=(l,cls)=>`<p>${esc(q.s)}</p><div class="${cls}">${l.map(o=>`<label><input type="radio" name="q${i}" value="${esc(o)}"><span>${esc(o)}</span></label>`).join('')}</div>`;
    return `${first?`<p class="soft small intro1">${INTRO[g]}</p>${box1(q,t)}`:''}<fieldset class="rq" data-q="${i}"><legend>${i+1}</legend>${
      q.t==='gap'?`<p class="gapq"><span>${esc(q.s).replace(/\{.*?\}/,`</span>${input}<span>`)}</span></p>`
      :q.t==='opt'?(q.s.includes('____')?`<p class="gapq"><span>${esc(q.s).replace('____',`</span>${pick(q)}<span>`)}</span></p>`:`<p class="optq"><span>${esc(q.s)}</span>${pick(q)}</p>`)
      :q.t==='tfn'?radios(TFN(q),'tfn'):radios(mix([q.a,...q.no]),'mc')}</fieldset>`}).join('');
}
const answerIn=(q,i)=>{const f=app.querySelector(`[data-q="${i}"]`);return q.t==='gap'?tidy($('input',f).value):q.t==='opt'?$('select',f).value:$(':checked',f)?.value||''};
/** Marks every question. "same" says if two written answers are the same. Returns how many are right, and which ones. */
function markAll(t,mine,same,after=()=>''){
  return t.q.map((q,i)=>{const f=app.querySelector(`[data-q="${i}"]`), list=goodAnswers(q), good=q.t==='gap'?list.some(x=>same(x,mine[i])):mine[i]===q.a;
    f.classList.add(good?'ok':'no');f.querySelectorAll('input,select').forEach(x=>x.disabled=true);f.insertAdjacentHTML('beforeend',`<div class="ans"><b>${good?'Right':esc(shown(q,t,list[0]))}</b>${after(q,i,good,list)}</div>`);return good});
}
function planSVG(m){ // a simple map, for listening and for Task 1
  const text=(x,y,s,soft,big)=>`<text x="${x}" y="${y}" text-anchor="middle" class="${soft?'sf':big?'big':''}">${esc(s)}</text>`;
  return `<svg class="plan" viewBox="0 0 ${m.w} ${m.h}" role="img" aria-label="${esc(m.title||'Map')}">${m.parts.map(p=>`<rect x="${p.r[0]}" y="${p.r[1]}" width="${p.r[2]}" height="${p.r[3]}" rx="6" class="${p.soft?'soft1':p.green?'green1':p.blue?'blue1':''}"/>${(p.k||p.t||'').split('|').map((s,i,a)=>s?text(p.r[0]+p.r[2]/2,p.r[1]+p.r[3]/2+(p.k?6:4)+(i-(a.length-1)/2)*12,s,0,p.k):'').join('')}`).join('')}${(m.words||[]).map(([x,y,s,soft])=>text(x,y,s,soft)).join('')}</svg>`;
}
