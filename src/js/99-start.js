addEventListener('hashchange',()=>{if(!R&&location.hash&&(cfg||demo)&&rows.length)route()});
(async()=>{bar();
  const left=store.get('round',null);if(left?.answers?.length){keep(pack(left.date,left.title,null,left.answers));store.del('round')}
  // Closed in the middle of a round: what he answered counts, and he can continue it.
  for(const p of paused.list)if(p.answers.length>p.sent){keep(pack(p.date,p.title,null,p.answers.slice(p.sent)));p.sent=p.answers.length;setPaused(paused.list)}
  if(!cfg)return setup();
  const t0=performance.now();try{await load();bankReady.then(()=>store.set('loads',[...store.get('loads',[]),Math.round(performance.now()-t0)].slice(-10))).catch(()=>{});flushChat();bankReady.then(checkReminders).catch(e=>console.error(e));if(unsaved.length)push().catch(()=>{});syncPaused();wake();route()}catch(e){[401,403,404].includes(e.status)?setup(why(e)):away(e)}
})();
