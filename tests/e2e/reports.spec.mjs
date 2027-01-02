// The end of a practice, and what it changes: the report, the level of each skill and the words that he keeps.
import { connectedTest as test, expect, inbox, look, saved } from '../support/app.mjs';

async function speak(page) {
  await page.click('#mic');
  await page.waitForTimeout(1400);
  await page.click('#mic');
}

async function finishTalk(page) {
  await look(page, "startActivity('talk-p2')");
  await page.click('#g1');
  await page.click('#rd1');
  await speak(page);
  await expect(page.locator('.heard1 .mine1')).toBeVisible();
  await page.click('#nx');
  await saved(page);
}

test('what he said is on the screen before anybody corrects it, and he can repair it', async ({ page }) => {
  await look(page, "startActivity('talk-p2')");
  await page.click('#g1');
  await page.click('#rd1');
  await speak(page);
  await expect(page.locator('.heard1 mark')).toHaveText('there'); // and not a word that is not there
  await page.click('#hf');
  await page.fill('#ht', 'Yesterday I go there and water was scarce, as always.');
  await page.click('#hs');
  await expect(page.locator('.heard1 .mine1')).toContainText('as always');
  await expect(page.locator('.heard1 mark')).toHaveCount(0);
  await page.click('#nx');
  await saved(page);
  await expect(page.locator('.rev .mine1')).toContainText('as always'); // the examiner uses his words
});

test('a word that was not clear is not corrected', async ({ page, request }) => {
  await finishTalk(page);
  const { feedback } = (await inbox(request)).findLast((round) => round.feedback);
  expect(feedback[0].fixes.map((one) => one.wrong)).toEqual(['I go']); // and not "go there": "there" was not clear
});

test('the report: only what can be proved, and it stays in My feedback', async ({ page, request }) => {
  await finishTalk(page);
  const report = page.locator('.report1');
  await expect(report).toContainText('A rough one today.');
  await expect(report).not.toContainText('999');
  await expect(report.locator('.costly1 li')).toHaveCount(1);
  await expect(report.locator('.worth1 li')).toHaveCount(1);
  await expect(report).not.toContainText('Invented');
  await expect(report.locator('[data-plan]')).toHaveCount(1);
  await look(page, "goHome(null,'','feedback')");
  await expect(page.locator('.report1').first()).toContainText('Yesterday, went.');
  // it leaves with the next round, and not alone
  expect((await inbox(request)).some((round) => round.report)).toBe(false);
  await finishTalk(page);
  const { report: kept } = (await inbox(request)).findLast((round) => round.report);
  expect(kept).toMatchObject({ opening: 'A rough one today.', focus: 'verb tense' });
  await expect(page.locator('.report1 .costly1')).toContainText('Again: also earlier today');
});

test('the level of a skill moves with each practice, and its page says what is inside', async ({ page }) => {
  await look(page, "goHome(null,'','progress')");
  await expect(page.locator('[data-skill=speaking]')).toContainText('Do the first one');
  await finishTalk(page);
  await look(page, "goHome(null,'','progress')");
  await expect(page.locator('[data-skill=speaking] b')).toContainText('6');
  await page.click('[data-skill=speaking]');
  await expect(page.locator('.bands')).toContainText('Pronunciation');
  await expect(page.locator('.results1 li')).toHaveCount(1);
});

test('the correction is never under the button: its last line can always go up', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 560 });
  await look(
    page,
    `(openPage('Long',()=>0),(document.querySelector('#app').innerHTML='<div class="fb no">'+'<p>One line to read.</p>'.repeat(30)+'<p id="end1">The last line.</p></div><div class="dock no"><div><b>x</b><button class="go">Continue</button></div></div>'),0)`,
  );
  await expect(page.locator('#more')).toBeVisible();
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const [line, dock] = await Promise.all([page.locator('#end1').boundingBox(), page.locator('.dock').boundingBox()]);
  expect(line.y + line.height).toBeLessThan(dock.y);
  await expect(page.locator('#more')).toHaveCount(0);
});

test('he keeps words from any screen: with a selection', async ({ page, request }) => {
  await look(
    page,
    `(openPage('Any',()=>0),(document.querySelector('#app').innerHTML='<div class="fb"><p id="any1">The team carried the first study out.</p></div>'),0)`,
  );
  await page.evaluate(() => {
    const [text] = document.querySelector('#any1').childNodes;
    getSelection().setBaseAndExtent(text, 9, text, 16);
  });
  await expect(page.locator('.pickbar')).toContainText('carried');
  await page.click('.pickbar .go');
  await expect(page.locator('#wd .word')).toHaveText('to carry out');
  await page.click('#wsv');
  await expect.poll(async () => (await inbox(request)).at(-1)?.learned?.[0].item).toBe('to carry out');
  await page.click('#wx');
});

test('the words of an option: to answer never opens the bar, and after the answer a press does', async ({ page }) => {
  await look(
    page,
    `(openPage('Any',()=>0),choiceBox({intro:'',options:['to carry out','to give up'],answer:'to carry out',explain:()=>''})(document.querySelector('#app'),()=>{}),0)`,
  );
  const option = page.locator('.opts button').first();
  await option.click();
  await expect(option).toBeDisabled();
  await expect(page.locator('.pickbar')).toBeHidden();
  const { x, y } = await option.boundingBox();
  await page.mouse.click(x + 20, y + 15);
  await expect(page.locator('.pickbar span')).toHaveText('to carry out');
});

test('in a sentence with sounds, the first press takes a word and the next one takes all between the two', async ({
  page,
}) => {
  await look(
    page,
    `(openPage('Any',()=>0),(document.querySelector('#app').innerHTML='<div class="read">'+['She','turned','it','down'].map((w)=>'<button class="rw"><span>'+w+'</span><small>x</small></button>').join('')+'</div>'),0)`,
  );
  const bar = page.locator('.pickbar span');
  await page.locator('.rw').nth(3).click();
  await expect(bar).toHaveText('down');
  await page.locator('.rw').nth(1).click();
  await expect(bar).toHaveText('turned it down');
  await page.locator('.rw').nth(0).click();
  await expect(bar).toHaveText('She');
  await page.click('.pickbar [data-close]');
  await expect(page.locator('.pickbar')).toBeHidden();
});

test('the test of the microphone keeps the way that is understood better', async ({ page }) => {
  await look(page, "goHome(null,'','speaking')");
  await page.click('[data-mictest]');
  for (let i = 0; i < 2; i++) {
    await expect(page.locator('main')).toContainText(`${i + 1} of 2`);
    await speak(page);
  }
  await expect(page.locator('.end h2')).toContainText('I understood');
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /mic$/.test(k))))),
  ).toBe('natural');
});
