/* ---------- voice ---------- */
const canSpeak='speechSynthesis' in window; let voices=[];
const getVoices=()=>{if(canSpeak)voices=speechSynthesis.getVoices().filter(v=>/^en/i.test(v.lang))}; getVoices(); if(canSpeak)speechSynthesis.onvoiceschanged=getVoices;
const NAMES={US:'American',GB:'British',AU:'Australian',IE:'Irish',IN:'Indian',ZA:'South African',CA:'Canadian',NZ:'New Zealand',NG:'Nigerian',KE:'Kenyan',SG:'Singaporean',PH:'Filipino',HK:'Hong Kong'};
const land=v=>v.lang.replace('_','-').split('-')[1]?.toUpperCase()||'US';
let lastSaid='',lastVoice=null;
function anyVoice(t){ // a different accent each time, like in the exam. The same text keeps its voice, to compare "Slowly".
  if(t===lastSaid&&lastVoice)return lastVoice; const k=[...new Set(voices.map(land))]; if(!k.length)return null;
  const c=k[Math.random()*k.length|0], l=voices.filter(v=>land(v)===c); lastSaid=t; return lastVoice=l[Math.random()*l.length|0];
}
// v='ipa': the accent of the symbols on the screen. Without v: any accent. Returns the name of the accent.
function speak(t,rate=1,v){if(!canSpeak)return'';speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t), want=accent==='us'?'en-US':'en-GB';v=v==='ipa'?voices.find(x=>x.lang.replace('_','-')===want):v||anyVoice(t);u.lang=v?.lang||want;if(v)u.voice=v;const name=NAMES[u.lang.replace('_','-').split('-')[1]?.toUpperCase()]||'';u.rate=rate;speechSynthesis.speak(u);return name}
const spoken=r=>r.item.replace(/\(.*?\)/g,'').replace(/\+ .*/,'').replace(/\s\/\s/g,' or ').replace(/\.\.\./g,' ').trim();

/* ---------- how it sounds ---------- */
let accent=store.get('ipa','us'); document.documentElement.dataset.accent=accent;
const setAccent=a=>{accent=a;store.set('ipa',a);document.documentElement.dataset.accent=a};
const soundOf=(t,us)=>sounds[(t||'').split(/\s+/).filter(Boolean).join(' ')]?.[us?1:0]||'';
const both=f=>`<span class="uk">${f(0)}</span><span class="us">${f(1)}</span>`;
const clean=s=>s.split(' ').filter(x=>x!=='-').join(' ');
// Everything in English has its symbols. If a text does not have them yet, it is drawn without them, and they appear a moment later.
const waiting1=new Map();let lazyN=0,lazyT=0;
function lazy(draw,text,args,html){
  if(!text||soundOf(text,0)||soundOf(text,1)||typeof learnSounds!=='function')return html;const id='z'+(++lazyN);waiting1.set(id,{draw,text,args});
  clearTimeout(lazyT);lazyT=setTimeout(async()=>{const L=[...waiting1];waiting1.clear();await learnSounds(L.map(([,x])=>x.text)).catch(()=>{});for(const [id,x] of L){const el=document.querySelector(`[data-lz="${id}"]`);if(el&&(soundOf(x.text,0)||soundOf(x.text,1)))el.outerHTML=x.draw(...x.args)}},30);
  return `<span data-lz="${id}" class="lz">${html}</span>`;
}
function sound(text,say=text){ // the IPA, a button to hear it and one to change the accent
  if(!soundOf(text,0)&&!soundOf(text,1))return lazy(sound,text,[text,say],canSpeak?`<div class="sound"><button data-say="${esc(say)}">Hear it</button></div>`:'');
  return `<div class="sound"><span class="ipa">${both(us=>{const s=soundOf(text,us);return s?`${guess(text)}/${esc(clean(s))}/`:'not available'})}</span>${canSpeak?`<button data-ipa data-say="${esc(say)}">Hear it</button><button data-ipa data-say="${esc(say)}" data-slow="1">Slowly</button>`:''}<button data-accent-swap aria-label="Change accent">${both(us=>us?'US':'UK')}</button></div>`;
}
const hearAll=t=>canSpeak&&t?`<div class="sound"><button data-say="${esc(t)}">Hear the sentence</button><button data-say="${esc(t)}" data-slow="1">Slowly</button></div>`:'';
function reader(text){ // each word with its sound under it. Tap one to hear it.
  const w=(text||'').split(/\s+/).filter(Boolean), k=[soundOf(text,0).split(' '),soundOf(text,1).split(' ')];
  if(!w.length)return''; if(k[0].length!==w.length&&k[1].length!==w.length)return lazy(reader,text,[text],`<p>${esc(text)}</p>`);
  return `<div class="read">${w.map((x,i)=>`<button class="rw" data-ipa data-say="${esc(x.replace(/[^\p{L}\p{N}' -]/gu,''))}"><span>${esc(x)}</span><small>${both(us=>{const s=k[us];return s.length===w.length&&s[i]!=='-'?esc(s[i]):'&nbsp;'})}</small></button>`).join('')}</div>`;
}
const GUIDE={'ˈ':'the syllable after this mark is the strong one','ː':'hold the sound longer','ə':'a very short, lazy vowel, mouth relaxed: <b>a</b>bout','ɪ':'short, between Spanish i and e: sh<b>i</b>p','iː':'long i, lips smiling: sh<b>ee</b>p','æ':'between a and e, mouth wide open: c<b>a</b>t','ʌ':'a short a, mouth half closed: c<b>u</b>p','ɑː':'a long a from the throat: f<b>a</b>ther','ɒ':'a short o, lips round: h<b>o</b>t','ɔː':'a long o, lips round: d<b>oo</b>r','ʊ':'a short u, lips relaxed: b<b>oo</b>k','uː':'a long u: f<b>oo</b>d','ɜː':'like ə, but long: b<b>ir</b>d','eɪ':'like Spanish ei: d<b>ay</b>','aɪ':'like Spanish ai: m<b>y</b>','ɔɪ':'like Spanish oi: b<b>oy</b>','əʊ':'from ə to u: g<b>o</b>','oʊ':'from o to u: g<b>o</b>','aʊ':'like Spanish au: n<b>ow</b>','ɪə':'from ɪ to ə: h<b>ere</b>','eə':'from e to ə: h<b>air</b>','ʊə':'from ʊ to ə: t<b>our</b>','θ':'tongue between the teeth, only air: <b>th</b>ink','ð':'the same with voice, like the d in Spanish <i>cada</i>: <b>th</b>is','ʃ':'the sound to ask for silence: <b>sh</b>e','ʒ':'like ʃ, with voice: vi<b>s</b>ion','tʃ':'like Spanish ch: <b>ch</b>air','dʒ':'like ch, with voice: <b>j</b>ob','ŋ':'n at the back of the mouth, with no g after it: si<b>ng</b>','j':'like the i in Spanish <i>hielo</i>, not a j: <b>y</b>es','h':'only air, softer than Spanish j: <b>h</b>ouse','r':'the tongue touches nothing: <b>r</b>ed','v':'top teeth on the bottom lip, not a b: <b>v</b>ery','z':'an s with voice, like a bee: <b>z</b>oo','w':'lips round, no g before it: <b>w</b>ater'};
function guide(...texts){
  const get=us=>{const s=texts.map(t=>soundOf(t,us)).join(' '),out=new Set();for(let i=0;i<s.length;){const two=s.slice(i,i+2);if(GUIDE[two]){out.add(two);i+=2}else{if(GUIDE[s[i]])out.add(s[i]);i++}}return [...out]};
  const a=get(0),b=get(1);if(!a.length&&!b.length)return'';
  return `<details><summary>How to read these symbols</summary>${[a,b].map((l,us)=>`<div class="${us?'us':'uk'}"><div class="sym">${l.map(x=>`<b>${x}</b><span>${GUIDE[x]}</span>`).join('')}</div></div>`).join('')}</details>`;
}
const sayClick=e=>{const b=e.target.closest('[data-say]');if(b){const n=speak(b.dataset.say,b.dataset.slow?.6:.95,'ipa' in b.dataset?'ipa':null);if(n&&!('ipa' in b.dataset)){let x=b.querySelector('small');if(!x){x=document.createElement('small');b.append(' ',x)}x.textContent=n}}if(e.target.closest('[data-accent-swap]'))setAccent(accent==='uk'?'us':'uk')}; app.addEventListener('click',sayClick);

