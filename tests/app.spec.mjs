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
  await page.goto('/app'); await page.waitForFunction(() => window.T('listens.length') === 2);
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
  await page.reload(); await page.waitForFunction(() => window.T('listens.length') === 2); await look(page, "home(null,'','weekly')");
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
  for (const t of ['today', 'practise', 'words', 'progress', 'listening', 'speaking', 'writing', 'weekly', 'ielts']) {
    await look(page, `home(null,'','${t}')`); expect(await page.evaluate(() => document.documentElement.scrollWidth), t).toBeLessThanOrEqual(390);
  }
});
