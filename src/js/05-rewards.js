/* ---------- small rewards: sound, vibration and plates that fall ---------- */
let tone=store.get('tone','green');const setTone=t=>{tone=t;store.set('tone',t);document.documentElement.dataset.tone=t};setTone(tone);
let sfx=store.get('sfx',true), ear=null;
function ping(kind){
  if(!sfx)return; try{navigator.vibrate?.(kind==='wrong'?[30,40,30]:kind==='end'?[20,40,20,40,60]:18)}catch{}
  try{ear??=new(window.AudioContext||window.webkitAudioContext)();ear.resume?.();
    ({right:[[660,0],[880,.08]],combo:[[660,0],[880,.07],[1175,.14]],wrong:[[240,0],[200,.12]],mid:[[520,0],[520,.1]],end:[[523,0],[659,.1],[784,.2],[1047,.32]]})[kind].forEach(([f,t])=>{const o=ear.createOscillator(),g=ear.createGain(),at=ear.currentTime+t;o.type=kind==='wrong'?'sine':'triangle';o.frequency.value=f;g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.11,at+.02);g.gain.exponentialRampToValueAtTime(.0001,at+.2);o.connect(g).connect(ear.destination);o.start(at);o.stop(at+.22)})}catch{}
}
function rain(){if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;for(let i=0;i<34;i++){const b=document.createElement('i');b.className='bit';b.style.cssText=`left:${Math.random()*100}vw;--x:${Math.random()*120-60}px;border-color:var(--${['green','blue','gold'][i%3]});animation-duration:${1.6+Math.random()*1.6}s;animation-delay:${Math.random()*.5}s`;b.onanimationend=()=>b.remove();document.body.append(b)}}

/* ---------- the barbell: Kilo holds it and each answer adds a plate ---------- */
let plates=[];
function bar(all=10,fresh=false,face){
  const col={right:'var(--green)',unsure:'var(--blue)',wrong:'var(--raise)',wait:'none'}, last=plates.at(-1), y=52, step=Math.min(24,190/Math.max(1,Math.ceil(plates.length/2)));
  let row=0, s=`<path d="M30 ${y}h580" stroke="#8fa9ab" stroke-width="8"/><path d="M258 ${y-12}v24M382 ${y-12}v24" stroke="#8fa9ab" stroke-width="9"/>`;
  plates.forEach((p,i)=>{row=p==='right'?row+1:0;const k=i>>1,side=i%2?1:-1,h=p==='right'?92-k*4:p==='unsure'?66-k*3:34,w=Math.min(18,step-4),x=side>0?394+k*step:246-k*step-w;s+=`<rect class="${fresh&&i===plates.length-1?'new':''}" x="${x}" y="${y-h/2}" width="${w}" height="${h}" rx="5" fill="${p==='right'&&row>=3?'var(--gold)':col[p]}" stroke="${p==='wait'||p==='wrong'?'var(--soft)':'none'}" stroke-width="2"/>`});
  const mood=face||(fresh?(last==='right'?'cheer':last==='wrong'?'oops':'think'):'happy');
  $('#bar').innerHTML=`<g class="${fresh&&last==='right'?'lift':''}">${s}<path d="M284 142C262 118 268 84 284 58M356 142c22-24 16-58 0-84" stroke="var(--green)" stroke-width="13" fill="none"/><circle cx="285" cy="54" r="10" fill="var(--green)" stroke="none"/><circle cx="355" cy="54" r="10" fill="var(--green)" stroke="none"/></g><g transform="translate(260 72) scale(1)">${kiloArt(mood)}</g>`;
  $('#bar').setAttribute('aria-label',`Kilo lifts a barbell with ${plates.filter(p=>p==='right').length} big plates out of ${all}`);
}
const say=t=>$('#say').textContent=t;

