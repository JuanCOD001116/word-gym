/* ---------- fresh exercises: Gemini writes them, and a second reading checks each one ---------- */
const KIND_OF={gap:'s',rephrase:'r',choose:'c',verbs:'v'}, PLAY_OF={s:'gap',r:'turn',c:'pick',v:'verbs'};
const arr=(p,q=Object.keys(p))=>({type:'ARRAY',items:{type:'OBJECT',properties:p,required:q}}), TX={type:'STRING'}, BO={type:'BOOLEAN'};
const clueOf=(base,ans,s)=>{const w=x=>simple(x).split(' ').filter(Boolean),out=w(s.replace('____',' ')),A=w(ans),p=base.split(',').map(x=>x.trim()).filter(Boolean).filter(p=>!(w(p).every(x=>out.includes(x))&&!w(p).some(x=>A.includes(x))));return w(p.join(' ')).join(' ')===A.join(' ')?'':p.join(', ')};
function build(o){
  const k=KIND_OF[o.kind], t=x=>tidy(String(x||'')), s=t(o.sentence), a=t(o.answer), base=clueOf(t(o.base),t(o.answer),t(o.sentence)), e={k,l:Math.min(4,Math.max(1,o.level|0))}, no=/[{}|/\[\]]/;
  if(k==='v'){Object.assign(e,{s,why:t(o.why)});if(![...s.matchAll(VERB)].length||!e.why)throw 0}
  else{if(s.split('____').length!==2||no.test(s+a+base)||!a)throw 0;
    if(k==='c'){e.s=s.replace('____','{}');e.a=a;e.no=o.wrong.slice(0,3).map(x=>[t(x.text),t(x.why)]);if(new Set([a,...e.no.map(x=>x[0])]).size<4||e.no.some(x=>!x[1]))throw 0}
    else{const more=o.other.map(t).filter(x=>x&&!no.test(x)&&low(x)!==low(a)).slice(0,3);e.s=s.replace('____',()=>`{${[a,...more].join('/')}${base?'|'+base:''}}`);if(k==='r'){e.from=t(o.first);if(nw(e.from)<3)throw 0}}}
  const f=fullOf(e);if(f&&(nw(f)<4||nw(f)>40||!/^[^a-z].*[.?!"']$/.test(f)))throw 0;return e;
}
const SOLVER='You are a careful native English teacher. Solve each exercise. Give only what goes in the gap, exactly, or the full option. When the verbs are in [brackets], give their right forms separated by " / ". good: false if the English is unnatural or wrong, if the exercise makes no sense, or if a different answer or another of the options would also be possible there.';
async function make(items){
  const ask=items.map(r=>({item:r.item,type:r.type,meaning:r.meaning,level:grade(r),avoid:exs(r).slice(-6).map(fullOf).filter(Boolean)}));
  const o=await gem('writer',exRules,`Write 2 exercises for each item, of different kinds. For type grammar or connector use rephrase, choose, verbs and gap; for the rest, gap mostly, and rephrase or choose when it really fits. One at the level of the item and one a level above.\n${JSON.stringify(ask)}`,arr({item:TX,kind:{type:'STRING',enum:Object.keys(KIND_OF)},level:{type:'INTEGER'},first:TX,sentence:TX,answer:TX,other:{type:'ARRAY',items:TX},base:TX,wrong:arr({text:TX,why:TX}),why:TX}),{temperature:.9,ms:40000});
  const good=[];for(const x of o){const r=items.find(r=>norm(r.item)===norm(String(x.item)));if(!r)continue;try{const e=build(x);good.push({r,e:{...e,by:'gemini'}})}catch{}}
  if(!good.length)throw new Error('ai');
  const back=await gem('reviewer',SOLVER,good.map(({r,e},i)=>`${i+1}. `+(e.k==='v'?e.s.replace(VERB,'[$1]'):e.k==='c'?`${e.s.replace('{}','____')} OPTIONS: ${mix([e.a,...e.no.map(x=>x[0])]).join('; ')}`:`${e.k==='r'?`SAY THE SAME: ${e.from} > `:`MEANING OF THE GAP: ${r.meaning}. `}${e.s.replace(GAP,'____')}${e.s.match(GAP)[2]?` USE: ${e.s.match(GAP)[2]}`:` (starts with ${e.s.match(GAP)[1][0]})`}`)).join('\n'),arr({n:{type:'INTEGER'},answer:TX,good:BO}),{ms:30000});
  const w=x=>simple(tidy(x));return good.filter(({e},i)=>{const b=back.find(x=>x.n===i+1);if(!b?.good)return false;if(e.k==='v'){const W=[...e.s.matchAll(VERB)].map(m=>m[2].split('/').map(w)),G=b.answer.split('/').map(w).filter(Boolean);return W.length===G.length&&W.every((x,j)=>x.includes(G[j]))}return(e.k==='c'?[e.a]:e.s.match(GAP)[1].split('/')).map(w).includes(w(b.answer))});
}
async function freshRound(){
  if(demo||!ai)return demo?home('Fresh rounds need your own repository and a Gemini key.','fb mid'):(setup(),$('#ak')?.scrollIntoView({block:'center'}),$('#ak')?.focus());
  await bankReady; const pool=rank(rows.filter(r=>r.history.length&&!held(r)&&r.type!=='concept')), l=[...pool.slice(0,4),...mix(pool.slice(4)).slice(0,2)];if(l.length<3)return home('Do a few rounds first: I need to know which words are hard for you.','fb mid');
  outside();document.body.classList.remove('home');$('#nav').hidden=false;const me={};R=null;freshRound.now=me;
  app.innerHTML=`<div class="end wait">${kilo('think')}<h2>Writing new exercises</h2><p role="status">For ${l.slice(0,3).map(r=>`<b>${esc(r.item)}</b>`).join(', ')} and ${l.length-3} more. A second reading checks that each one has a clear answer. It takes less than a minute.</p></div>`;
  try{const out=await make(l);if(freshRound.now!==me||R)return;if(out.length<4)throw new Error('few');
    for(const {r,e} of out)addBank({item:r.item,ex:[e]});keep({date:today(),round:'new exercises',answers:[],bank:out.map(({r,e})=>({item:r.item,ex:e}))});push().catch(()=>{});
    begin({mode:'fresh',title:'Fresh round',steps:mix(out).map(({r,e})=>({r,kind:PLAY_OF[e.k],x:uid(e),l:e.l})),plan:[],i:0,answers:[],sent:0,total:out.length});
  }catch(e){if(freshRound.now===me&&!R)home(allResting()?'The free limit of Gemini is used up for now. The Grammar lab has new exercises without it.':'Gemini did not answer well this time. Try again, or go to the Grammar lab.','fb mid','practise')}
}

