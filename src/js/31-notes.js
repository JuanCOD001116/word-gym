/* ---------- his notes: the sections of his notebooks, his class material and his tests ---------- */
const onShelf=(r,s)=>s.topics.includes(r.topic)||!!r.source&&s.sources.includes(r.source);
const shelfWords=s=>[...rows,...queue].filter(r=>onShelf(r,s));
const shelfById=id=>shelves.find(s=>s.id===id), shelfGroups=()=>[...new Set(shelves.map(s=>s.group))];
const shelfScore=s=>{const l=rows.filter(r=>r.history.length&&onShelf(r,s));return l.length?Math.round(l.reduce((a,r)=>a+SCORE[state(r)],0)/l.length):null};

/** Markdown of his vault to HTML: headings, tables, lists, callouts and links between notes. Everything is escaped first. */
function mdHTML(md){
  const span1=s=>esc(s).replace(/!\[\[.*?\]\]/g,'').replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g,'$2').replace(/\[\[([^\]]+)\]\]/g,(_,x)=>x.split('/').pop()).replace(/\[([^\]]+)\]\((?:[^)]+)\)/g,'$1').replace(/`([^`]+)`/g,'<b>$1</b>').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/~~(.+?)~~/g,'<s>$1</s>').replace(/(^|[\s(])[*_]([^*_]+)[*_](?=[\s.,;:)?!]|$)/g,'$1<i>$2</i>').replace(/==(.+?)==/g,'<mark>$1</mark>');
  const out=[];let list=null,table=null;const close=()=>{if(list){out.push(`</${list}>`);list=null}if(table){out.push('</table></div>');table=null}};
  for(const raw of md.replace(/^---\n[\s\S]*?\n---\n/,'').split('\n')){
    const l=raw.replace(/^>\s?/,'').replace(/^\[!\w+\][+-]?\s*/,'').trimEnd();let m;
    if(/^\s*\|/.test(l)){const cells=l.trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(c=>c.trim().replace(/\\\|/g,'|'));if(cells.every(c=>/^:?-+:?$/.test(c)))continue;if(!table){close();out.push('<div class="tb"><table>');table='th'}out.push(`<tr>${cells.map(c=>`<${table}>${span1(c)}</${table}>`).join('')}</tr>`);table='td';continue}
    if(m=l.match(/^(#{1,6}) (.*)/)){close();out.push(`<h${m[1].length<3?3:4}>${span1(m[2])}</h${m[1].length<3?3:4}>`);continue}
    if(m=l.match(/^\s*(?:[-*]|(\d+)\.) (?:\[.\] )?(.*)/)){const k=m[1]?'ol':'ul';if(list!==k){close();out.push(`<${k}>`);list=k}out.push(`<li>${span1(m[2])}</li>`);continue}
    if(!l.trim()||/^---+$/.test(l)){close();continue}
    if(list&&/^\s+/.test(raw)){out[out.length-1]=out.at(-1).replace(/<\/li>$/,`<br>${span1(l.trim())}</li>`);continue}
    close();out.push(`<p>${span1(l)}</p>`);
  }
  close();return out.join('');
}
function sectionOf(md,name){ // one heading with everything under it
  if(!name)return md; const L=md.split('\n'), i=L.findIndex(l=>/^#+ /.test(l)&&low(l.replace(/^#+ /,'')).startsWith(low(name)));if(i<0)return md;
  const depth=L[i].match(/^#+/)[0].length, end=L.findIndex((l,k)=>k>i&&/^#+ /.test(l)&&l.match(/^#+/)[0].length<=depth);return L.slice(i,end<0?undefined:end).join('\n');
}
const shelfRow=s=>{const n=shelfWords(s).length, p=shelfScore(s);return `<button class="tp" data-shelf="${esc(s.id)}">${icon('book',1)}<div><span>${esc(s.title)}<em>${esc(s.level)}</em></span><small>${n?`${n} ${n===1?'item':'items'}${p===null?', new for you here':`, you know ${p}%`}`:'Practised with reading'}</small></div></button>`};
const notesList=()=>shelfGroups().map(g=>`<details><summary>${esc(g)}</summary><div class="topics">${shelves.filter(s=>s.group===g).map(shelfRow).join('')}</div></details>`).join('');
function shelfSheet(id){
  const s=shelfById(id), l=shelfWords(s), d=$('#wd'), p=shelfScore(s);
  d.innerHTML=`<div class="sheet"><h2>${esc(s.title)}</h2><p class="soft small">${esc(s.group)}. ${l.length?`${l.length} items${p===null?'':`, you know ${p}%`}.`:''}</p>${l.length||s.also?`<button class="go" id="s1">Practise it, 10 minutes</button>`:''}${s.guide&&guides[s.guide]?guideHTML(s.guide).replace(/<h2>.*?<\/h2>/,''):''}${s.note?'<button id="s2" class="wide1">Read my note</button>':''}${l.length?`<h3>Inside</h3><div class="list">${l.slice(0,40).map(r=>`<button data-w="${esc(r.item)}"><i class="${STATE[state(r)][0]}"></i><b>${esc(r.item)}</b><small>${esc(r.meaning)}</small></button>`).join('')}</div>`:''}<button id="wx" class="wide1">Close</button></div>`;
  $('#wx').onclick=()=>d.close();if($('#s1'))$('#s1').onclick=()=>{d.close();newSession({...SPEC0,skills:l.length?['words','grammar']:['reading'],src:'notes',shelves:[id],min:10})};
  if($('#s2'))$('#s2').onclick=async()=>{const b=$('#s2');b.textContent='Opening…';try{const md=demo?SAMPLE_NOTE:await (await gh(encodeURI(s.note))).text();if(!d.open)return;d.innerHTML=`<div class="sheet note">${mdHTML(sectionOf(md,s.section))}<button id="wx" class="go">Close</button></div>`;d.scrollTop=0;$('#wx').onclick=()=>d.close()}catch(e){b.textContent=why(e)}};
  d.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>card1(find(b.dataset.w)));if(!d.open)d.showModal();d.scrollTop=0;
}
