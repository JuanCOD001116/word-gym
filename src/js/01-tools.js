const $=(s,e=document)=>e.querySelector(s), app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const mix=a=>{a=[...a];for(let i=a.length;i-->1;){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const store={get(k,d){try{return JSON.parse(localStorage.getItem('wg.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('wg.'+k,JSON.stringify(v))}catch{}},del(k){try{localStorage.removeItem('wg.'+k)}catch{}}};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota'}).format(new Date());
const plus=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const norm=s=>s.normalize('NFC').toLowerCase().trim().replace(/^to /,'').replace(/^a /,'').replace(/^an /,'').replace(/^the /,'');
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

