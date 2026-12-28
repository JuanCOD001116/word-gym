/* ---------- reminders: GitHub writes to his phone and his computer, also with the app closed ---------- */
const canPush=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt());
const swReady=()=>navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready);
const myName=()=>{const u=navigator.userAgent, os=/Android/.test(u)?'Android':/iPhone|iPad/.test(u)?'iPhone or iPad':/Windows/.test(u)?'Windows':/Mac/.test(u)?'Mac':'Linux';return `${os}, ${navigator.brave?'Brave':/Edg\//.test(u)?'Edge':/Firefox/.test(u)?'Firefox':/Chrome/.test(u)?'Chrome':'Safari'}`};
const tellDevice=sub=>{keep({date:today(),round:'device',answers:[],device:{id:deviceId(),name:myName(),...(sub?{sub:sub.toJSON()}:{})}});return push()};
async function remindersOn(){ // returns '' if it works, or what to do
  if(!canPush())return /iPhone|iPad/.test(navigator.userAgent)?'On an iPhone, first press Share and "Add to Home Screen". Then open it from there and try again.':'This browser cannot receive notifications. Try Chrome, Edge or Brave.';
  if(!pushInfo?.key)return 'GitHub has not prepared its key yet. It does it with the task of the morning. Try again later.';
  if(await Notification.requestPermission()!=='granted')return 'The browser does not allow notifications here. Press the icon to the left of the address, Permissions, Notifications, Allow. Then try again.';
  const reg=await swReady();let sub=await reg.pushManager.getSubscription();
  try{if(sub&&store.get('pushKey','')!==pushInfo.key){await sub.unsubscribe();sub=null}
    sub??=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(pushInfo.key)})}
  catch(e){console.error(e);return navigator.brave?'Brave blocks this by default. Open brave://settings/privacy, turn on "Use Google services for push messaging", close Brave completely, open it and try again.':'The browser did not give an address for the notifications. Check your connection and try again.'}
  store.set('pushKey',pushInfo.key);store.set('pushEnd',sub.endpoint);await tellDevice(sub);
  await reg.showNotification('Reminders are on',{body:'This is how your task of the day will arrive.',icon:'icons/192.png',badge:'icons/badge.png',tag:'hello'});return '';
}
async function remindersOff(){const reg=await swReady(), sub=await reg.pushManager.getSubscription();await sub?.unsubscribe();store.del('pushEnd');await tellDevice(null)}
const remindOn=()=>!!store.get('pushEnd','')&&window.Notification?.permission==='granted';
async function checkReminders(){ // the browser can change the address by itself: if it does, GitHub gets the new one
  if(demo||!cfg||!canPush())return;const reg=await swReady();if(!remindOn()||!pushInfo?.key)return;const sub=await reg.pushManager.getSubscription();
  if(!sub)return void await remindersOn();if(sub.endpoint!==store.get('pushEnd','')){store.set('pushEnd',sub.endpoint);await tellDevice(sub)}
}
const calendarLink=time=>{const d=plus(today(),1).replace(/-/g,''), [h,m]=time.split(':').map(Number), end=h*60+m+15, z=n=>String(n).padStart(2,'0');return 'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:'English: Word gym',details:location.origin+location.pathname,dates:`${d}T${z(h)}${z(m)}00/${d}T${z(end/60%24|0)}${z(end%60)}00`,ctz:'America/Bogota',recur:'RRULE:FREQ=DAILY'})};
function remindersHTML(){
  if(!cfg||demo)return ''; const on=remindOn();
  return `<h2 id="rem">Reminders</h2><p>A notification in the morning, when your task is ready, and another one in the evening only if the day is not done yet. GitHub sends them, so your computer can be off. It is often late: between 7 and 11 in the morning is normal.</p><p id="rs" role="status" class="soft">${on?'They are on, on this device.':'They are off, on this device.'}</p><div class="row"><button type="button" id="r1" class="${on?'':'go'}">${on?'Turn them off here':'Turn them on here'}</button><button type="button" id="r2" ${on?'':'disabled'}>Send me a test</button></div>
  <details><summary>I want it at an exact hour</summary><p>Your calendar is exact, and GitHub is not. This opens Google Calendar with a daily event, and you only press Save.</p><label for="ct1">Hour</label><input id="ct1" type="time" value="09:00"><a class="btn" id="cg" target="_blank" rel="noopener" style="text-align:center;margin-top:10px">Add it to my calendar</a></details>`;
}
function reminderEvents(){
  if(!$('#r1'))return;const m=$('#rs'), show1=(t,bad)=>{m.className=bad?'err':'soft';m.textContent=t};
  $('#r1').onclick=async e=>{const b=e.currentTarget;b.disabled=true;show1('One moment…');
    try{if(remindOn()){await remindersOff();setup();$('#rem')?.scrollIntoView();return}const x=await remindersOn();if(x)show1(x,true);else{setup();$('#rem')?.scrollIntoView()}}catch(x){console.error(x);show1(x.status?why(x):'It did not work. Try again.',true)}b.disabled=false};
  $('#r2').onclick=async e=>{e.currentTarget.disabled=true;keep({date:today(),round:'test of the reminders',answers:[],push_test:true});try{await push();show1('GitHub is sending it. It arrives in one or two minutes, also if you close the app.')}catch(x){show1(why(x),true)}};
  const link=()=>$('#cg').href=calendarLink($('#ct1').value||'09:00');link();$('#ct1').onchange=link;
}
const reminderCard=()=>!demo&&cfg&&canPush()&&pushInfo?.key&&!remindOn()&&!store.get('noRemind',false)?`<section class="pause"><header><p><b>Do you want a reminder?</b><br><span class="soft">Your phone tells you when the task of the day is ready.</span></p><button id="rno" aria-label="Do not ask again">×</button></header><button class="go" id="ryes" style="margin-top:12px">Turn it on</button><p id="rmsg" class="small" role="status"></p></section>`:'';
function reminderCardEvents(){
  if($('#rno'))$('#rno').onclick=()=>{store.set('noRemind',true);home()};
  if($('#ryes'))$('#ryes').onclick=async e=>{const b=e.currentTarget;b.disabled=true;b.textContent='One moment…';let x;try{x=await remindersOn()}catch(e){x=e.status?why(e):'It did not work. Try again.'}if(!$('#rmsg'))return;if(x){b.disabled=false;b.textContent='Try again';$('#rmsg').textContent=x}else home('Reminders are on. The next one arrives when your task is ready.','fb ok')};
}
