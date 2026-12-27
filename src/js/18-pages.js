/* ---------- full screens that are not a round of questions ---------- */
function page(title,quit,cls='reading'){
  const d=$('#wd');if(d.open)d.close();outside();document.body.classList.remove('home','setup');document.body.classList.add('playing',...cls.split(' '));$('#nav').hidden=false;$('#quit').hidden=false;$('#set').hidden=true;$('#title').textContent=title;say('');guard();scrollTo(0,0);
  return R={page:true,quit,mode:'page',title,steps:[],answers:[],i:0,sent:0,total:0,t:Date.now(),kinds:[],heat:0};
}
const sure=(t,p,yes,go)=>{const w=$('#wd');w.innerHTML=`<h2>${t}</h2><p>${p}</p><div class="row" style="margin-top:14px"><button id="wx" class="go">Stay here</button><button id="wl1">${yes}</button></div>`;$('#wx').onclick=()=>w.close();$('#wl1').onclick=()=>{w.close();go()};if(!w.open)w.showModal()};
const dots=(n,i)=>$('#seg').innerHTML=Array.from({length:n},(_,k)=>`<i class="${k<i?'right':k===i?'now':''}"></i>`).join('');
const thinking=(t,p)=>`<div class="end wait">${kilo('think')}<h2>${t}</h2><p role="status">${p}</p></div>`;
const copyTo=async(b,t)=>{try{await navigator.clipboard.writeText(t);b.textContent='Copied. Paste it in Antigravity.'}catch{b.textContent=`Write in Antigravity: ${t}`}};
const party1=lv0=>{const p=demo?0:done1();return `${p?`<p class="party">Today counts. ${p===1?'Your streak starts now: 1 day.':`${p} days in a row.`}</p>`:''}${level()>lv0?`<p class="party">Level ${level()}.</p>`:''}`};

