function progressTab({c,weak,S,K,L}){
  const days=new Set([...rows.flatMap(r=>r.history.map(h=>h[0])),...Object.keys(work)]), st=S.n, a=need(L), b=need(L+1), nextGear=GEAR.find(([l])=>l>L);
  return `<section class="hero">${scene()}${kilo('cheer')}<div class="talk"><b>Level ${L}</b><span>${kg(K)} lifted. ${kg(b-K)} to level ${L+1}.</span><div class="meter"><i style="width:${(K-a)/(b-a)*100}%"></i></div></div></section>
  <p class="soft small">Each right answer lifts 10 kg, and a wrong one 5, here and with your tutor. Each minute of speaking or writing lifts 10. Every five words you master put a new weight on the rack.</p>
  <section class="streak ${S.done?'lit':''}">${icon('flame')}<div><b>${st} ${st===1?'day':'days'} in a row</b><span>${S.done?'Today counts. See you tomorrow.':`${st?'Keep it alive today':'Start it today'}: ${NEED_N-S.a} more ${NEED_N-S.a===1?'answer':'answers'}, or ${NEED_M-S.m} more minutes with your tutor or here.`}</span></div></section>
  <div class="week" role="img" aria-label="Your last 7 days">${Array.from({length:7},(_,i)=>{const x=plus(today(),i-6),ok=counts(x);return`<span>${new Date(x+'T12:00:00').toLocaleDateString('en-GB',{weekday:'narrow'})}<i class="${ok?'on':days.has(x)?'half':''} ${i===6?'t':''}">${ok?'✓':''}</i></span>`}).join('')}</div>
  ${goalHTML()}<h2>What to train next</h2><p class="soft small">The most urgent is first.</p>${weakList()}<h2>Your four skills</h2>${skillsHTML()}
  <button class="tutor1" data-go="mistakes">${icon('wrench',1)}<span><b>Your mistakes, counted</b><small>${(n=>n?`${n} in the last 7 days. See each kind`:'None in the last 7 days')(countMistakes().mistakes)}</small></span></button>
  <h2>Your words</h2><div class="nums"><div><b>${c('mastered')}</b>mastered</div><div><b>${c('getting there')}</b>getting there</div><div><b>${weak}</b>hard</div></div>
  <h2>Kilo's gear</h2><ul class="gear">${GEAR.map(([l,t])=>`<li class="${L>=l?'got':''}">${kilo('happy',l)}<b>${t}</b>${L>=l?'Won':`Level ${l}`}</li>`).join('')}</ul>${nextGear?'':'<p class="soft">Kilo has everything. You did that.</p>'}`;
}
