import {test, expect} from '@playwright/test';

const look = (page, code) => page.evaluate(s => window.T(s), code);
let errors;
test.beforeEach(async ({page, request}) => {
  errors = []; page.on('pageerror', e => errors.push(String(e)));
  await request.get('/reset');
  await page.route('**/fonts.googleapis.com/**', r => r.abort());
  await page.addInitScript(() => { // no real voices: each text "sounds" for a moment
    window.WG_API = window.WG_AI = location.origin;
    speechSynthesis.speak = u => { window.said = u.text; setTimeout(() => u.onend?.(), 15); };
    if (!localStorage['wg.cfg']) { localStorage['wg.cfg'] = '{"repo":"me/vault","token":"key"}'; localStorage['wg.ai'] = '"AI"'; }
  });
  await page.goto('/app'); await page.waitForFunction(() => window.T('listens.length') === 3);
});
test.afterEach(() => expect(errors).toEqual([]));
const saved = async page => { await expect(page.locator('#sv')).toContainText('Saved'); };
const inbox = async request => (await request.get('/inbox')).json();
const listen = async page => { await page.click('#g1'); await page.click('#p1'); await expect(page.locator('#p2')).toContainText('End'); };

test('explains the saved words, keeps them and empties the list', async ({page, request}) => {
  await page.click('[data-m=learn]');
  await expect(page.locator('.word')).toContainText('You gotta face up to it.');
  await expect(page.locator('main')).toContainText('a true mistake');
  await expect(page.locator('main')).not.toContainText('INVENTED'); // the second reading took it away
  await page.click('#t1');
  await expect(page.locator('.word')).toContainText('deed'); await expect(page.locator('.ipa').first()).toContainText('diːd');
  await page.click('#t2'); await saved(page);
  expect(await look(page, 'saved.length')).toBe(0);
  const [a, b] = (await inbox(request)).filter(d => d.explain);
  expect(a.unwanted).toEqual(['You gotta face up']); expect(a.sentences_kept[0].pieces).toEqual(['to face up to something']); expect(a.bank).toHaveLength(3); expect(a.explain[0].slips).toHaveLength(1);
  expect(b.answers).toEqual([{item: 'deed', result: 'right', mode: 'recognise'}]);
  await page.click('#e2'); await page.fill('#ws', 'gotta'); await page.locator('[data-s]').click();
  await expect(page.locator('#wd')).toContainText('A friend is afraid.'); await page.click('#wx');
  await page.fill('#ws', 'face up'); await page.locator('#wl [data-w]').first().click();
  await expect(page.locator('#wd')).toContainText('Typical mistakes');
});

test('the search explains a word that is not there', async ({page}) => {
  await page.click('[data-tab=words]'); await page.fill('#ws', 'squirrel'); await page.click('#x1');
  await expect(page.locator('.word')).toContainText('squirrel'); await page.click('#t1'); await saved(page);
  expect(await look(page, "!!find('squirrel')")).toBe(true);
});

for (const [mode, text] of [['minute', 'wait one minute'], ['day', 'for today is used up'], ['down', 'It is not your limit']])
  test(`when Gemini says "${mode}" it says why and never asks in a loop`, async ({page, request}) => {
    await request.get('/mode?is=' + mode); await page.click('[data-m=learn]');
    await expect(page.locator('main')).toContainText(text); await page.waitForTimeout(500);
    expect((await (await request.get('/calls')).json()).length).toBe(3); // once for each model
    expect(await look(page, 'saved.length')).toBe(2);
    if (mode !== 'down') { await page.click('#r1'); await expect(page.locator('main')).toContainText(text); expect((await (await request.get('/calls')).json()).length).toBe(3); }
  });

test('listening: one time, numbers in any format, and each line can be heard again', async ({page, request}) => {
  await look(page, "home(null,'','listening')"); await page.locator('[data-l=one]').last().click(); await listen(page);
  for (const [i, x] of ['brathwaite', '9.45', '27.50 pounds'].entries()) await page.fill(`[data-q="${i}"] input`, x);
  await page.click('#rq .go'); await expect(page.locator('.end h2')).toHaveText('3 of 3'); await saved(page);
  await page.locator('[data-line]').first().click(); expect(await page.evaluate(() => window.said)).toContain('Brathwaite');
  expect((await inbox(request)).at(-1).exam).toMatchObject({skill: 'listening', right: 3, total: 3});
});

test('speaking: sends the voice, keeps only mistakes that he really said', async ({page, request}) => {
  await look(page, "start('talk-p2')"); await page.click('#g1'); await page.click('#rd1'); await page.click('#mic'); await page.waitForTimeout(1300); await page.click('#mic'); await page.click('#nx');
  await expect(page.locator('.end h2')).toHaveText('Around band 6'); await saved(page);
  const d = (await inbox(request)).at(-1); expect(d.written[0].errors).toHaveLength(1); expect(d.answers).toEqual([{item: 'scarce', result: 'right', mode: 'use'}]); expect(d.work.parts[0].better).toBe('Yesterday I went there.');
});

test('writing: the draft waits, and the mistakes are painted', async ({page}) => {
  await look(page, "home(null,'','writing')"); await page.click('[data-desk=chart]'); await expect(page.locator('.chart svg path').first()).toBeAttached();
  await page.fill('#tx', 'Many peoples use water. '.repeat(40)); await page.click('#quit'); await expect(page.locator('main')).toContainText('draft');
  await page.click('[data-desk=chart]'); await page.click('#wf .go'); await expect(page.locator('mark').first()).toHaveText('peoples'); await saved(page);
});

test('Sunday exam: the parts are kept, also on another device', async ({page}) => {
  await look(page, "home(null,'','weekly')");
  for (const k of ['listening', 'talk', 'reading']) {
    await page.click(`[data-sun=${k}]`); if (k !== 'reading') await listen(page);
    for (const q of await page.locator('.rq').all()) (await q.locator('label').count()) ? await q.locator('label').first().click() : await q.locator('input').fill('sand');
    await page.click('#rq .go'); await saved(page); await page.click('#hm');
  }
  await page.reload(); await page.waitForFunction(() => window.T('listens.length') === 3); await look(page, "home(null,'','weekly')");
  await expect(page.locator('.path .done')).toHaveCount(3); await expect(page.locator('.path .now')).toContainText('Language');
});

test('a normal round can be played to the end', async ({page}) => {
  await page.click('[data-m=today]');
  for (let i = 0; i < 60 && !(await page.locator('#sv').count()); i++) {
    const kind = await look(page, 'R.steps[R.i]?.kind');
    if (kind === 'card') { await page.click('#next'); continue; }
    if (await page.locator('#skip').count()) { await page.click('#skip'); continue; }
    if (await page.locator('.opts button').count()) await page.locator('.opts button').first().click();
    else if (kind === 'order') { for (const w of (await look(page, 'fullOf(R.steps[R.i].ex)')).split(' ')) { const b = page.locator('#left button'), t = await b.allInnerTexts(); await b.nth(t.indexOf(w)).click(); } await page.click('#ok'); }
    else { await page.fill('#a', 'zzz'); await page.click('#f .go'); if (await page.locator('#ch:visible').count()) await page.click('#f .go').catch(() => {}); }
    await page.locator('#next').click();
  }
  await saved(page);
});

test('nothing is wider than a phone', async ({page}) => {
  for (const t of ['today', 'practise', 'exam', 'full', 'sounds', 'mistakes', 'words', 'progress', 'listening', 'speaking', 'writing', 'weekly', 'ielts']) {
    await look(page, `home(null,'','${t}')`); expect(await page.evaluate(() => document.documentElement.scrollWidth), t).toBeLessThanOrEqual(390);
  }
});

// ---------- the coach ----------
const fail1 = async (page, item, kind) => { // one exercise, answered wrong on purpose
  await look(page, `begin({mode:'x',title:'One',steps:[{r:find(${JSON.stringify(item)}),kind:'${kind}'}],plan:[],i:0,answers:[],sent:0,total:1})`);
};

test('the code explains what it knows, and the detective only what it does not', async ({page, request}) => {
  await fail1(page, 'scarce', 'recall'); await page.fill('#a', 'scarse'); await page.click('#f .go'); await expect(page.locator('.fb')).toContainText('spelling');
  await request.get('/mode?is=ok');
  await look(page, 'outside()'); await fail1(page, 'scarce', 'choose'); await page.locator('.opts button', {hasNotText: 'scarce'}).first().click();
  await expect(page.locator('.why1')).toContainText('You mixed two words'); expect(await (await request.get('/calls')).json()).toEqual([]);
  await look(page, "outside(),begin({mode:'x',title:'Two',steps:[{r:find('to run out of'),kind:'recall'},{r:find('commuter'),kind:'recall'}],plan:[],i:0,answers:[],sent:0,total:2})");
  for (let i = 0; i < 6 && !(await page.locator('#cb').count()); i++) { await page.fill('#a', 'squirrel'); await page.click('#f .go'); await expect(page.locator('.why1 button').first()).toContainText('Why did I get it wrong?'); await page.click('#next'); await page.waitForTimeout(80); if (await page.locator('#idk').count()) { await page.click('#idk'); await page.click('#next'); } }
});

test('at the end of a round it looks for the pattern, and the reasons are saved', async ({page, request}) => {
  await look(page, `coachBox((()=>{home();app.insertAdjacentHTML('beforeend','<div id="cb"></div>');return $('#cb')})(), [{id:'a1',item:'scarce',kind:'gap',ask:'q',given:'rare',want:'scarce',result:'wrong',slips:[]},{id:'a2',item:'commuter',kind:'gap',ask:'q',given:'walker',want:'commuter',result:'wrong',slips:[]},{id:'a3',item:'although',kind:'gap',ask:'q',given:'no idea',want:'although',result:'wrong',slips:[]}])`);
  await expect(page.locator('#cb')).toContainText('You translate.'); await expect(page.locator('#cb')).toContainText('New to you (1)');
  await page.locator('.opts1 button', {hasText: 'bad'}).first().click(); await expect(page.locator('#cb')).toContainText('Not yet.');
  await expect.poll(async () => (await inbox(request)).flatMap(d => d.diagnoses || []).map(x => `${x.id} ${x.cause}`).sort()).toEqual(['a1 spanish', 'a2 spanish', 'a3 new']);
});

test('the coach looks at his memory, saves what it has to save, and nothing gets in as code', async ({page, request}) => {
  await page.click('.chip.coach'); await expect(page.locator('#cl')).toContainText('You failed it twice.');
  await page.fill('#ct', 'I am agree with you'); await page.click('#cf .go');
  await expect(page.locator('.msg.him').last()).toContainText('You failed scarce <img src=x> once.'); expect(await page.locator('.msg img').count()).toBe(0);
  await expect(page.locator('.msg.him').last()).toContainText('On your list: to be over the moon'); await expect(page.locator('.pencil')).toContainText('I agree');
  await page.click('.act'); await expect.poll(async () => (await inbox(request)).find(d => d.chat)).toMatchObject({wanted: ['to be over the moon'], written: [{text: 'I am agree with you', errors: [{right: 'I agree'}]}]});
  expect(await look(page, 'R.title')).toBe('Hard ones');
});

test('when the coach cannot answer, the message is not lost', async ({page, request}) => {
  await request.get('/mode?is=down'); await page.click('.chip.coach'); await page.fill('#ct', 'Hello there'); await page.click('#cf .go');
  await expect(page.locator('.err')).toContainText('It is not your limit'); await expect(page.locator('#ct')).toHaveValue('Hello there'); await expect(page.locator('#cnum')).toHaveCount(0);
  await page.fill('#ct', 'How many mistakes did I make now?'); await page.click('#cf .go'); await page.click('#cnum'); await expect(page.locator('.nums')).toContainText('2mistakes'); // the numbers do not need Gemini
});

// ---------- the session and the notes ----------
test('a session with one section of his notes only asks that section', async ({page}) => {
  await page.click('[data-tab=practise]'); await page.click('[data-src=notes]'); await page.locator('summary', {hasText: 'C1 notebook'}).click(); await page.click('[data-sh=phrasal]');
  await expect(page.locator('.shelf')).toContainText('1 section chosen');
  for (const k of ['grammar', 'listening']) await page.click(`[data-sk=${k}]`);
  await page.click('[data-min="10"]'); await page.click('#b1'); await expect(page.locator('.path li')).not.toHaveCount(0);
  await page.locator('[data-step="0"]').click();
  expect(new Set(await look(page, 'R.steps.map(s=>s.r.topic)'))).toEqual(new Set(['phrasal verbs']));
  await look(page, "void(R.answers.push({item:'to run out of',of:'to run out of',result:'right',mode:'recall'}),finish())"); await saved(page);
  await page.click('#again'); await expect(page.locator('.path .done')).toContainText('1 of 1 right');
});

test('every skill of a session starts, and it can be mixed', async ({page}) => {
  await page.click('[data-tab=practise]'); await page.click('[data-mix]'); await page.click('[data-min="60"]'); await page.click('#b1');
  const n = await page.locator('[data-step]').count(); expect(n).toBeGreaterThan(6);
  for (let i = 0; i < n; i++) { await look(page, "outside(),home(null,'','session')"); await page.locator(`[data-step="${i}"]`).click(); await expect.poll(() => look(page, '!!R')).toBe(true); expect(await look(page, 'flow.i')).toBe(i); }
});

test('a text made with his words is checked by a second reader', async ({page, request}) => {
  await look(page, "spec={...SPEC0,skills:['reading'],src:'notes',shelves:['green','phrasal'],min:10},newSession(spec)"); await page.locator('[data-step="0"]').click();
  await expect(page.locator('article h2')).toHaveText('My text'); expect((await (await request.get('/calls')).json()).length).toBe(2);
  await page.locator('[data-q="0"] label').first().click(); await page.fill('[data-q="1"] input', 'town'); await page.locator('[data-q="2"] label').first().click(); await page.click('#rq .go');
  await expect(page.locator('.end h2')).toHaveText('2 of 3'); await expect(page.locator('#cb')).toContainText('You read too fast'); await page.click('#hm'); await expect(page.locator('.path .done')).toHaveCount(1);
});

test('his note opens in the section, without its code', async ({page}) => {
  await page.click('[data-tab=practise]'); await page.click('[data-view=notes]'); await page.locator('summary', {hasText: 'C1 notebook'}).click(); await page.click('[data-shelf=phrasal]'); await page.click('#s2');
  await expect(page.locator('.note')).toContainText('to have no more'); await expect(page.locator('.note')).not.toContainText('NOT THIS');
});

// ---------- the exam ----------
test('the full exam says nothing about the marks until the end', async ({page, request}) => {
  await page.click('[data-tab=exam]'); await page.click('[data-go=full]'); await page.click('[data-full=l1]'); expect(await page.locator('#g2').count()).toBe(0); await listen(page);
  await page.fill('[data-q="0"] input', 'brathwaite'); await page.click('#rq .go'); if (await page.locator('#ch:visible').count()) await page.click('#rq .go');
  await expect(page.locator('.end')).toContainText('No marks yet'); await saved(page); await expect(page.locator('main')).not.toContainText('of 3');
  expect((await inbox(request)).at(-1)).toMatchObject({round: expect.stringMatching(/^Full \S+ l1 one$/), exam: {right: 1, total: 3}, attempts: [{}, {}]});
  await page.click('#n2'); await expect(page.locator('.path .done')).toHaveCount(1);
  await page.reload(); await page.waitForFunction(() => window.T('listens.length') === 3); await look(page, "home(null,'','exam')"); await expect(page.locator('main')).toContainText('1 of 10 parts done');
  await page.click('[data-go=full]'); await page.click('#fe'); await page.click('#wl1'); await expect(page.locator('main')).toContainText('Listening, part 1: 1 of 3');
  await page.locator('summary').first().click(); await expect(page.locator('.sealed input').first()).toHaveValue('brathwaite'); await expect(page.locator('.sealed')).toContainText('27.50');
});

// ---------- limits and reminders ----------
test('his own limit stops the questions, and it says so', async ({page, request}) => {
  await look(page, "setup()"); await page.locator('summary', {hasText: 'daily limit'}).click(); await expect(page.locator('.tb')).toContainText('Detective'); await page.fill('#ln', '10'); await page.click('#lf .go');
  await look(page, "store.set('used',{day:dayInCal(),m:{x:{ok:10,busy:0}},stops:[]})".replace('dayInCal()', 'gemini.usage().day')); await request.get('/mode?is=ok');
  await look(page, "home(),start('learn')"); await expect(page.locator('main')).toContainText('your own limit'); expect(await (await request.get('/calls')).json()).toEqual([]);
});

test('a reminder arrives and shows its text', async ({page, context, request}) => {
  await context.grantPermissions(['notifications', 'microphone']);
  await page.evaluate(() => { // the address comes from Google in real life: here it is invented
    PushManager.prototype.getSubscription = async () => null;
    PushManager.prototype.subscribe = async o => (window.keyLength = o.applicationServerKey.length, {endpoint: 'https://push.example/1', toJSON: () => ({endpoint: 'https://push.example/1', keys: {p256dh: 'p', auth: 'a'}}), unsubscribe: async () => true});
  });
  await page.click('#ryes'); await expect(page.locator('main')).toContainText('Reminders are on.');
  expect(await page.evaluate(() => window.keyLength)).toBe(65); expect((await inbox(request)).at(-1).device).toMatchObject({sub: {endpoint: 'https://push.example/1'}});
  const cdp = await context.newCDPSession(page); let id; cdp.on('ServiceWorker.workerRegistrationUpdated', e => { id = e.registrations.at(-1)?.registrationId || id; }); await cdp.send('ServiceWorker.enable'); await expect.poll(() => id).toBeTruthy();
  await cdp.send('ServiceWorker.deliverPushMessage', {origin: 'http://127.0.0.1:8124', registrationId: id, data: '{"title":"Your task","body":"Four words","tag":"morning"}'});
  await expect.poll(() => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(n => `${n.title}: ${n.body}`))).toContain('Your task: Four words');
});

// ---------- the kinds of question, the sounds and the count ----------
test('headings, yes and no, and a box of words', async ({page}) => {
  await look(page, "reading(texts.find(t=>t.id==='kinds'))"); await expect(page.locator('.bank2 li')).toHaveCount(3); await expect(page.locator('article .pl').first()).toHaveText('A');
  await page.locator('[data-q="0"] select').selectOption('i'); await page.locator('[data-q="1"] select').selectOption('iii'); await page.locator('[data-q="2"] label', {hasText: 'Not given'}).click(); await page.click('#rq .go');
  await expect(page.locator('.end h2')).toHaveText('2 of 3'); await expect(page.locator('[data-q="1"] .ans')).toContainText('ii. Second idea');
  await look(page, "outside(),reading(texts.find(t=>t.id==='box'))"); await page.locator('select').selectOption('sun'); await page.click('#rq .go'); await expect(page.locator('.end h2')).toHaveText('1 of 1');
});

test('a map and a list of people in a listening', async ({page}) => {
  await look(page, "listening(listens.find(t=>t.id==='plan'))"); await expect(page.locator('#g1')).toBeEnabled(); await listen(page); await expect(page.locator('.plan rect')).toHaveCount(2);
  await page.locator('[data-q="0"] select').selectOption('A'); await page.locator('[data-q="1"] select').selectOption('A'); await page.click('#rq .go'); await expect(page.locator('.end h2')).toHaveText('1 of 2'); await expect(page.locator('[data-q="1"] .ans')).toContainText('B. Ann');
});

test('every drill of the sounds lab works, and it is saved', async ({page, request}) => {
  for (const k of ['pairs', 'endings', 'stress', 'links']) {
    await look(page, "home(null,'','sounds')"); await page.click(`[data-lab=${k}]`);
    while (!(await page.locator('#sv').count())) { if (await page.locator('#a').count()) { await page.fill('#a', 'an apple'); await page.click('#f .go'); } else await page.locator('.opts button').first().click(); await page.click('#next'); await page.waitForTimeout(60); }
    await saved(page);
  }
  expect((await inbox(request)).filter(d => /^Sounds/.test(d.round)).map(d => d.exam.skill)).toEqual(Array(4).fill('pronunciation'));
});

test('his mistakes are counted exactly, on the screen and by the coach', async ({page}) => {
  await look(page, "home(null,'','mistakes')"); await expect(page.locator('.nums')).toContainText('2mistakes'); await expect(page.locator('.kinds summary').first()).toContainText('Capital letter2');
  await page.click('[data-days="30"]'); await expect(page.locator('.nums')).toContainText('3mistakes');
  await page.click('[data-tab=today]'); await page.click('.chip.coach'); await page.fill('#ct', 'And how many mistakes did I make now?'); await page.click('#cf .go');
  await expect(page.locator('.msg.him').last()).toContainText('TOTAL 2: capital letter 2'); await expect(page.locator('.pencil.well')).toContainText('Well written');
});

test('a rare word has its symbols too, and one unknown word does not leave a sentence without them', async ({page}) => {
  await look(page, "(app.insertAdjacentHTML('beforeend','<div id=\"zz\">'+small('desensitized')+reader('They were insensate and blorfnax today.')+'</div>'),0)");
  await expect(page.locator('#zz .ipa')).toContainText('≈'); await expect(page.locator('#zz .rw')).toHaveCount(6); await expect(page.locator('#zz')).toContainText('ɪnˈsenseɪt');
});

test('a real conversation: the next question comes from his answer', async ({page, request}) => {
  await look(page, "start('talk-live')"); await page.click('#g1');
  for (let i = 0; i < 2; i++) { await page.click('#mic'); await page.waitForTimeout(1200); await page.click('#mic'); await page.click(i ? '#nf' : '#nx'); }
  await expect(page.locator('.end h2')).toHaveText('Around band 6'); await saved(page); const d = (await inbox(request)).at(-1); expect(d.work.parts[1].ask).toBe('You live here! Why do you like it?');
});

test('five minutes to plan an essay, and the drawings of Task 1', async ({page}) => {
  await look(page, "home(null,'','writing')"); await page.click('[data-plan1]'); for (const k of ['opinion', 'one', 'ex1', 'two']) await page.fill('#p-' + k, 'Some notes here'); await page.click('#wf .go');
  await expect(page.locator('main')).toContainText('In my town, the bus is free.'); await saved(page);
  await look(page, "(outside(),desk('chart',{id:'x',title:'How tea is made',kind:'process',steps:['Pick it','Dry it']}),0)"); await expect(page.locator('.steps1 li')).toHaveCount(2); await expect(page.locator('.ask')).toContainText('The diagram shows how tea is made');
});

// ---------- weakest first ----------
test('ten questions: every kind can be answered, and the round says how each part went', async ({page, request, context}) => {
  await context.grantPermissions(['microphone']);
  await look(page, "start('ten'),0"); await expect(page.locator('main')).toContainText('2 new things'); await page.click('#g1');
  for (let i = 0; i < 10; i++) {
    await expect(page.locator('#tq')).toBeVisible(); if (await page.locator('#kn').count()) await page.click('#kn');
    await expect(page.locator('#tq .opts button, #tq #a, #tq #mic').first()).toBeVisible();
    if (await page.locator('#wr').count()) await page.click('#wr');
    if (await page.locator('#tq #a').count()) { await page.fill('#tq #a', 'I think it is a good idea because it helps people.'); await page.click('#f .go'); } else await page.locator('#tq .opts button').first().click();
    await page.click('#next');
  }
  await expect(page.locator('.end h2')).toContainText(' of '); await saved(page); const d = (await inbox(request)).at(-1);
  expect(d.round).toBe('Ten questions'); expect(Object.keys(d.skills).length).toBeGreaterThan(1); expect(d.exam.every(x => x.total > 0 || x.band > 0)).toBe(true); await expect(page.locator('.weak1')).toContainText('Next,');
});
for (const a of ['listening', 'reading', 'speaking', 'writing', 'sounds', 'sentences', 'grammar', 'words']) test(`the button of the weakest ${a} opens something`, async ({page}) => {
  await look(page, `start('best:${a}')`); await expect.poll(() => look(page, "!!R&&(R.title||R.mode)")).toBeTruthy(); await expect(page.locator('main')).not.toContainText('nothing here yet');
});
test('the day changes with the time that he has, and it does not move while he trains', async ({page}) => {
  const steps = () => page.locator('.path li').count(); await page.click('[data-day="15"]'); const few = await steps(); await page.click('[data-day="120"]'); expect(await steps()).toBeGreaterThan(few);
  const names = await page.locator('.path b').allTextContents(); await look(page, "absorb({date:today(),round:'Listening one',minutes:4,answers:[],exam:{skill:'listening',right:1,total:3},skills:{listening:{'part 1':[1,3]}}}),home(null,'','today')");
  expect(await page.locator('.path b').allTextContents()).toEqual(names);
});
test('he sees what is weakest and why, and a whole session starts with it', async ({page}) => {
  await page.click('[data-tab=progress]'); await expect(page.locator('.need summary')).toHaveCount(8); await expect(page.locator('main')).toContainText('of your time');
  await page.click('[data-tab=practise]'); await page.click('[data-allweak]'); await expect(page.locator('.path li').first()).toBeVisible(); await expect(page.locator('main')).toContainText('Your session');
});
test('a text of the real length: one button goes to the questions and comes back to the same line', async ({page}) => {
  await look(page, "texts.push({id:'big',title:'Big',band:7,minutes:20,long:true,text:Array.from({length:7},()=>'A long paragraph about something. '.repeat(30)),q:[{t:'gap',s:'It is {long}.',why:''},{t:'tfn',s:'It is short.',a:'False',why:''}]}),reading(texts.at(-1))");
  await page.evaluate(() => scrollTo(0, 400)); await expect(page.locator('#flip')).toHaveText('Questions'); await page.click('#flip'); await expect(page.locator('[data-q="0"] input')).toBeInViewport(); await page.waitForTimeout(100);
  await expect(page.locator('#flip')).toHaveText('Back to the text'); await page.click('#flip'); await expect.poll(() => page.evaluate(() => scrollY)).toBe(400);
});
