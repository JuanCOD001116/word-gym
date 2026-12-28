// Listening, speaking, writing and reading.
import { connectedTest as test, expect, inbox, listen, look, saved } from '../support/app.mjs';

test('listening: one time, numbers in any format, and each line can be heard again', async ({ page, request }) => {
  await look(page, "goHome(null,'','listening')");
  await page.locator('[data-l=one]').last().click();
  await listen(page);
  for (const [i, x] of ['brathwaite', '9.45', '27.50 pounds'].entries()) await page.fill(`[data-q="${i}"] input`, x);
  await page.click('#rq .go');
  await expect(page.locator('.end h2')).toHaveText('3 of 3');
  await saved(page);
  await page.locator('[data-line]').first().click();
  expect(await page.evaluate(() => window.said)).toContain('Brathwaite');
  expect((await inbox(request)).at(-1).exam).toMatchObject({ skill: 'listening', right: 3, total: 3 });
});

test('speaking: sends the voice, keeps only mistakes that he really said', async ({ page, request }) => {
  await look(page, "startActivity('talk-p2')");
  await page.click('#g1');
  await page.click('#rd1');
  await page.click('#mic');
  await page.waitForTimeout(1300);
  await page.click('#mic');
  await page.click('#nx');
  await expect(page.locator('.end h2')).toHaveText('Around band 6');
  await saved(page);
  const d = (await inbox(request)).at(-1);
  expect(d.written[0].errors).toHaveLength(1);
  expect(d.answers).toEqual([{ item: 'scarce', result: 'right', mode: 'use' }]);
  expect(d.work.parts[0].better).toBe('Yesterday I went there.');
});

test('a real conversation: the next question comes from his answer', async ({ page, request }) => {
  await look(page, "startActivity('talk-live')");
  await page.click('#g1');
  for (let i = 0; i < 2; i++) {
    await page.click('#mic');
    await page.waitForTimeout(1200);
    await page.click('#mic');
    await page.click(i ? '#nf' : '#nx');
  }
  await expect(page.locator('.end h2')).toHaveText('Around band 6');
  await saved(page);
  const d = (await inbox(request)).at(-1);
  expect(d.work.parts[1].ask).toBe('You live here! Why do you like it?');
});

test('writing: the draft waits, and the mistakes are painted', async ({ page }) => {
  await look(page, "goHome(null,'','writing')");
  await page.click('[data-desk=chart]');
  await expect(page.locator('.chart svg path').first()).toBeAttached();
  await page.fill('#tx', 'Many peoples use water. '.repeat(40));
  await page.click('#quit');
  await expect(page.locator('main')).toContainText('draft');
  await page.click('[data-desk=chart]');
  await page.click('#wf .go');
  await expect(page.locator('mark').first()).toHaveText('peoples');
  await saved(page);
});

test('five minutes to plan an essay, and the drawings of Task 1', async ({ page }) => {
  await look(page, "goHome(null,'','writing')");
  await page.click('[data-plan1]');
  for (const k of ['opinion', 'one', 'ex1', 'two']) await page.fill(`#p-${k}`, 'Some notes here');
  await page.click('#wf .go');
  await expect(page.locator('main')).toContainText('In my town, the bus is free.');
  await saved(page);
  await look(
    page,
    "(closeActivity(),openDesk('chart',{id:'x',title:'How tea is made',kind:'process',steps:['Pick it','Dry it']}),0)",
  );
  await expect(page.locator('.steps1 li')).toHaveCount(2);
  await expect(page.locator('.ask')).toContainText('The diagram shows how tea is made');
});

test('a map and a list of people in a listening', async ({ page }) => {
  await look(page, "openListening(state.listenings.find(t=>t.id==='plan'))");
  await expect(page.locator('#g1')).toBeEnabled();
  await listen(page);
  await expect(page.locator('.plan rect')).toHaveCount(2);
  await page.locator('[data-q="0"] select').selectOption('A');
  await page.locator('[data-q="1"] select').selectOption('A');
  await page.click('#rq .go');
  await expect(page.locator('.end h2')).toHaveText('1 of 2');
  await expect(page.locator('[data-q="1"] .ans')).toContainText('B. Ann');
});

test('a text of the real length: one button goes to the questions and comes back to the same line', async ({
  page,
}) => {
  await look(
    page,
    "state.readings.push({id:'big',title:'Big',band:7,minutes:20,long:true,text:Array.from({length:7},()=>'A long paragraph about something. '.repeat(30)),q:[{t:'gap',s:'It is {long}.',why:''},{t:'tfn',s:'It is short.',a:'False',why:''}]}),openReading(state.readings.at(-1))",
  );
  await page.evaluate(() => scrollTo(0, 400));
  await expect(page.locator('#flip')).toHaveText('Questions');
  await page.click('#flip');
  await expect(page.locator('[data-q="0"] input')).toBeInViewport();
  await page.waitForTimeout(100);
  await expect(page.locator('#flip')).toHaveText('Back to the text');
  await page.click('#flip');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(400);
});

test('every drill of the sounds lab works, and it is saved', async ({ page, request }) => {
  for (const k of ['pairs', 'endings', 'stress', 'links']) {
    await look(page, "goHome(null,'','sounds')");
    await page.click(`[data-lab=${k}]`);
    while (!(await page.locator('#sv').count())) {
      if (await page.locator('#a').count()) {
        await page.fill('#a', 'an apple');
        await page.click('#f .go');
      } else await page.locator('.opts button').first().click();
      await page.click('#next');
      await page.waitForTimeout(60);
    }
    await saved(page);
  }
  expect((await inbox(request)).filter((d) => /^Sounds/.test(d.round)).map((d) => d.exam.skill)).toEqual(
    Array(4).fill('pronunciation'),
  );
});
