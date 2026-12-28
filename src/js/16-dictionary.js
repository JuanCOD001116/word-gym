/* ---------- the sound of any word: two human dictionaries, one small file per letter ----------
   For the rare words there is a third one, made by a program with the rules of English (ipa/more). Those carry the sign ≈. */
const guessed=new Set(), guess=t=>(low(t||'').match(LETTERS)||[]).some(w=>guessed.has(w))?'<i class="apx" title="Made with rules, not taken from a dictionary">≈</i>':'';
const IPA={}, LETTERS=/[a-zà-ÿ]+(?:'[a-z]+)?/g;
const shard=k=>IPA[k]??=fetch(`ipa/${k}.json`).then(r=>r.ok?r.json():{}).catch(()=>{delete IPA[k];return{}});
async function learnSounds(list){ // fills "sounds" for the texts that do not have it yet. What nobody knows stays without symbols.
  const T=[...new Set(list.map(t=>(t||'').split(/\s+/).filter(Boolean).join(' ')))].filter(t=>t&&!soundOf(t,0)&&!soundOf(t,1)&&t.length<700);if(!T.length)return;
  const key=w=>/^[a-z]/.test(w)?w[0]:'_', need=[...new Set(T.flatMap(t=>low(t).replace(/’/g,"'").match(LETTERS)||[]).map(key))];
  const D={}, S=(await Promise.race([Promise.all([shard('small'),...need.map(k=>shard(k).then(x=>D[k]=x))]),new Promise(r=>setTimeout(()=>r([{}]),6000))]))[0];
  const all=[...new Set(T.flatMap(t=>low(t).replace(/’/g,"'").match(LETTERS)||[]))], rare=[...new Set(all.filter(w=>/^[a-z]{2,}$/.test(w)&&D[w[0]]&&!D[w[0]][w]).map(w=>w.slice(0,2)))], M={};
  if(rare.length)await Promise.race([Promise.all(rare.map(k=>shard('more/'+k).then(x=>M[k]=x))),new Promise(r=>setTimeout(r,6000))]);
  const one=(w,us)=>{let s=D[key(w)]?.[w];if(!s&&(s=M[w.slice(0,2)]?.[w]))guessed.add(w);return s?(s.split('|')[us]||s.split('|')[0]):''}, V=/^[ˈˌ]*[aɑæʌɒɔəɜeɛɪiʊuo]/, quiet=new Set(S.quiet||[]);
  for(const t of T){const tk=t.split(' '), ws=tk.map(x=>low(x).replace(/’/g,"'").match(LETTERS)||[]), real=ws.map((w,i)=>w.length?i:-1).filter(i=>i>=0);
    const out=[0,1].map(us=>{let ok=true;const l=tk.map((x,i)=>{if(!ws[i].length)return'-';const after=real.find(j=>j>i), stop=after===undefined||/[.,;:?!)]$/.test(x), next=after===undefined?'':one(ws[after][0],us);
      return ws[i].map(w=>{let s=one(w,us);if(!s){if(real.length>3)return'-';ok=false;return''}
        if(real.length>1){if(ws[i].length===1){if(w==='the')s=V.test(next)?'ði':'ðə';else if(w==='to')s=stop?'tuː':V.test(next)?'tu':'tə';else if(S.weak?.[w]&&!stop)s=us&&S.weakUS[w]||S.weak[w]}
          if(!quiet.has(w)&&!/[ˈˌ]/.test(s))s='ˈ'+s}return s}).join('-')});return ok?l.join(' '):''});
    if(out[0]||out[1])sounds[t]=out}
}

