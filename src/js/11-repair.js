/* ---------- repair a sentence: spelling, verbs, capitals and punctuation at the same time ---------- */
let repairL=store.get('repair',2); const repair1=()=>Math.max(1,Math.min(4,repairL+(R?.push||0)));
const learnRepair=ok=>{repairL=Math.max(1,Math.min(4,repairL+(ok?.34:-.25)));store.set('repair',repairL)};
function typo(text){ // one slip that people really make: never another word that exists
  const T=text.split(' '), c=T.map((w,i)=>[w,i]).filter(([w,i])=>/^[a-z]{6,}[.,?]?$/.test(w)), out=[];
  for(const [w,i] of mix(c)){const end=w.match(/[.,?]?$/)[0], b=w.slice(0,w.length-end.length), t=[];
    const d=b.match(/([a-z])\1/);if(d)t.push(b.replace(d[0],d[1])); if(/ie/.test(b))t.push(b.replace('ie','ei')); if(/[^c]ei/.test(b))t.push(b.replace('ei','ie'));
    if(/tion$/.test(b))t.push(b.replace(/tion$/,'cion')); if(/ment$/.test(b))t.push(b.replace(/ment$/,'mant')); if(/ght/.test(b))t.push(b.replace('ght','gth')); if(/ough|augh/.test(b))t.push(b.replace('ugh','gh'));
    if(/ence$|ent$/.test(b))t.push(b.replace(/en(ce|t)$/,'an$1')); if(/ance$|ant$/.test(b))t.push(b.replace(/an(ce|t)$/,'en$1')); if(/ea/.test(b))t.push(b.replace('ea','ae')); if(/ph/.test(b))t.push(b.replace('ph','f'));
    const k=1+(Math.random()*(b.length-3)|0);if(b[k]!==b[k+1])t.push(b.slice(0,k)+b[k+1]+b[k]+b.slice(k+2));
    const ok=t.filter(x=>x!==b&&!lexicon().has(x));if(ok.length){out.push([i,ok[Math.random()*Math.min(ok.length,3)|0]+end]);break}}
  return out[0]||null;
}
/** The name of a verb form, to know which tenses he fails: "had left" is the past perfect. */
function tenseOf(base,right){
  const v=low(right.split('/')[0]).replace(/n't\b/g,' not').replace(/^(not|never) /,'').replace(/ (not|never|already|just|always|still|also|you|i|he|she|it|we|they)(?= )/g,'').trim(), b=low(base).replace(/^(not|never) /,'').replace(/^to /,''), be=/^(is|are|am|was|were)\b/, part=/(ed|en|t|d|wn|ne|un|ung|ade|ept|ut)$/;
  if(/^(would|could|should|might|must|may|can|ought to|need) have\b/.test(v))return'would / should have done';if(/^will have\b/.test(v))return'future perfect';if(/^will be .*ing$/.test(v))return'future continuous';
  if(/ be \w+$/.test(' '+v)&&part.test(v)||/ (been|being) \w+$/.test(v)&&part.test(v)&&!/ing$/.test(v))return'passive';if(/^would\b/.test(v))return'would + verb';if(/^will\b/.test(v))return'future';if(/^(could|should|might|must|may|can)\b/.test(v))return'modals';
  if(/^had\b/.test(v)&&v!=='had')return/ing$/.test(v)?'past perfect continuous':'past perfect';if(/^(has|have)\b./.test(v))return/ing$/.test(v)?'present perfect continuous':'present perfect';if(/^having\b/.test(v))return'-ing form';
  if(be.test(v)&&/ used to$/.test(v))return'used to';if(be.test(v)&&/ \w+ing$/.test(v))return/^was|^were/.test(v)?'past continuous':'present continuous';if(be.test(v)&&/ \w/.test(v)&&part.test(v))return'passive';if(/^(did|do|does)\b./.test(v))return/^did/.test(v)?'past simple':'present simple';
  if(/^to /.test(v))return'to + verb';if(/ing$/.test(v)&&!/ing$/.test(b))return'-ing form';if(v===b)return'base form';if(/^(is|are|am)$/.test(v)||/s$/.test(v)&&!/(ss|was)$/.test(v)&&v.startsWith(b.slice(0,2)))return'present simple';return'past simple';
}
const tensesOf=e=>e.k==='v'?[...e.s.matchAll(VERB)].map(m=>tenseOf(m[1],m[2])):[], exNeed=e=>Math.max(0,...tensesOf(e).map(t=>needOf('sentences',t))), verbNeed=r=>Math.max(0,...exs(r).filter(e=>e.k==='v').map(exNeed));
const bareW=x=>low(x).replace(/[^a-z0-9]/g,'');
function longer(s){ // I'd, haven't: every way to write them in full
  let l=[s.replace(/\bwon't\b/g,'will not').replace(/\bWon't\b/g,'Will not').replace(/\b(c|C)an't\b/g,'$1annot').replace(/\bcan not\b/g,'cannot').replace(/n't\b/g,' not').replace(/'ve\b/g,' have').replace(/'ll\b/g,' will').replace(/'re\b/g,' are').replace(/\bI'm\b/g,'I am')];
  l=l.flatMap(x=>/\w'd\b/.test(x)?[x.replace(/'d\b/g,' had'),x.replace(/'d\b/g,' would')]:[x]);
  return l.flatMap(x=>/\b(he|she|it|that|there|what|who)'s\b/i.test(x)?[x.replace(/\b(he|she|it|that|there|what|who)'s\b/gi,'$1 is'),x.replace(/\b(he|she|it|that|there|what|who)'s\b/gi,'$1 has')]:[x]);
}
function wants(x){ // every right version, with the number of the verb on each of its words
  let l=[''],k=0,at=0;for(const m of x.s.matchAll(VERB)){const pre=x.s.slice(at,m.index),n=k++;l=l.flatMap(s=>m[2].split('/').map(o=>s+pre+o.trim().split(' ').map(w=>w+'\u0001'+n+'\u0002').join(' ')));at=m.index+m[0].length}
  return l.map(s=>s+x.s.slice(at)).slice(0,12);
}
const tokens=s=>s.split(' ').filter(Boolean).map(w=>{const m=w.match(/\u0001(\d+)\u0002/);return{w:w.replace(/\u0001\d+\u0002/g,''),v:m?+m[1]:-1}});
function align(a,b){ // pairs of words, with the fewest changes
  const D=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i&&j?0:i+j)), sub=(x,y)=>{const p=bareW(x),q=bareW(y.w);return p===q?0:dist(p,q)<=2?.7:1.3};
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)D[i][j]=Math.min(D[i-1][j-1]+sub(a[i-1],b[j-1]),D[i-1][j]+1,D[i][j-1]+1);
  const out=[];let i=a.length,j=b.length;while(i||j){if(i&&j&&Math.abs(D[i][j]-D[i-1][j-1]-sub(a[i-1],b[j-1]))<1e-9)out.unshift([--i,--j]);else if(i&&Math.abs(D[i][j]-D[i-1][j]-1)<1e-9)out.unshift([--i,-1]);else out.unshift([-1,--j])}return out;
}
function compare(given,want,rule,ear){ // the mistakes between what he wrote and one right version
  const a=given.split(' ').filter(Boolean), b=tokens(want), P=align(a,b), er=[], bad=new Set(), odd=[];
  const strip=w=>w.replace(/[.,?!;:]+$/,'');
  P.forEach(([i,j],n)=>{
    if(i>=0&&j>=0){const e=ear?(bareW(a[i])===bareW(b[j].w)?(a[i].split("'").length!==b[j].w.split("'").length?[{rule:'apostrophes',kind:'punctuation',wrong:strip(a[i]),right:strip(b[j].w)}]:[]):null):wordErrors(a[i],b[j].w,j===0);
      if(e)er.push(...e);else if(b[j].v>=0)bad.add(b[j].v);else{const near=dist(bareW(a[i]),bareW(b[j].w))<=2;er.push({rule:near?'spelling: '+low(strip(b[j].w)):'word choice',kind:near?'spelling':'word choice',wrong:strip(a[i]),right:strip(b[j].w)});if(!near)odd.push(a[i])}}
    else if(j>=0){if(b[j].v>=0)bad.add(b[j].v);else{const w=P.slice(n+1).find(p=>p[0]>=0)?.[0]??a.length-1;er.push({rule:'missing word',kind:'missing word',wrong:strip(a[w]||''),right:n===P.length-1?`${strip(a[w]||'')} ${strip(b[j].w)}`:`${strip(b[j].w)} ${strip(a[w]||'')}`});odd.push(b[j].w)}}
    else{const v=[P[n-1],P[n+1]].map(p=>p&&p[1]>=0?b[p[1]].v:-1).find(v=>v>=0);if(v!==undefined)bad.add(v);else{er.push({rule:'extra word',kind:'extra word',wrong:strip(a[i]),right:'(nothing)'});odd.push(a[i])}}
  });
  for(const v of bad){const J=b.map((x,j)=>x.v===v?j:-1).filter(j=>j>=0), I=[];P.forEach(([i,j],n)=>{if(i>=0&&(J.includes(j)||(j<0&&[P[n-1],P[n+1]].some(p=>p&&J.includes(p[1])))))I.push(i)});
    er.push({rule,kind:'verb tense',wrong:I.map(i=>strip(a[i])).join(' ')||strip(a[0]),right:J.map(j=>strip(b[j].w)).join(' '),v})}
  return{er,odd};
}
function best(given,list,rule,ear){ // the closest right version. Short and long forms are the same.
  let r=null;for(const w of list){for(const [g,x] of [[given,w],...(/'/.test(given+w)?longer(given).flatMap(g=>longer(w).map(x=>[g,x])):[])]){const c=compare(g,x,rule,ear);if(!r||c.er.length<r.er.length)r={...c,want:w.replace(/\u0001\d+\u0002/g,'')};if(!c.er.length)return r}}return r;
}
const stem=w=>{w=low(w).replace(/[^a-z']/g,'');for(const e of ['ing','ed','es','s'])if(w.endsWith(e)&&w.length-e.length>2){w=w.slice(0,-e.length);break}if(w.length>3&&w.at(-1)===w.at(-2))w=w.slice(0,-1);return w.length>3?w.replace(/[ey]$/,'').replace(/i$/,''):w};
const sameWord=(typed,want,r)=>{const a=typed.split(' '),b=want.split(' ');return low(typed)===low(core(r))||a.length===b.length&&a.every((w,i)=>stem(w)===stem(b[i]))};
const IRR={get:'got',cut:'cut',make:'made',take:'took',give:'gave',go:'went',hold:'held',set:'set',put:'put',leave:'left',find:'found',keep:'kept',have:'had',do:'did',bring:'brought',think:'thought',buy:'bought',see:'saw',come:'came',run:'ran',fall:'fell',lose:'lost',tell:'told',say:'said',feel:'felt',begin:'began',become:'became',hit:'hit',let:'let',deal:'dealt'};
function likeTarget(alt,g,r){ // another valid word, in the same form as the target in this sentence
  const a=alt.replace(/^(to|a|an|the) /i,'').split(' '), base=core(r).split(' ')[0], w=g.answer.split(' ')[0], v=a[0];if(!/^to /i.test(alt)||low(w)===low(base))return a.join(' ');
  const c=/ing$/.test(w)&&!/ing$/.test(base)?'ing':/s$/.test(w)&&!/s$/.test(base)?'s':'ed', dbl=/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(v);
  a[0]=c==='s'?v+(/(s|x|ch|sh|o)$/.test(v)?'es':'s'):c==='ing'?(dbl?v+v.at(-1):v.replace(/([^e])e$/,'$1'))+'ing':IRR[v]||(/e$/.test(v)?v+'d':/[^aeiou]y$/.test(v)?v.slice(0,-1)+'ied':(dbl?v+v.at(-1):v)+'ed');return a.join(' ');
}

