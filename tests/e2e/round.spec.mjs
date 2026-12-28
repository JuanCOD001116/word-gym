// A round of exercises, from the first question to the result.
import { connectedTest as test, expect, look, saved } from '../support/app.mjs';

test('a normal round can be played to the end', async ({ page }) => {
  await page.click('[data-m=today]');
  for (let i = 0; i < 60 && !(await page.locator('#sv').count()); i++) {
    const kind = await look(page, 'state.activity.steps[state.activity.i]?.kind');
    if (kind === 'card') {
      await page.click('#next');
      continue;
    }
    if (await page.locator('#skip').count()) {
      await page.click('#skip');
      continue;
    }
    if (await page.locator('.opts button').count()) await page.locator('.opts button').first().click();
    else if (kind === 'order') {
      for (const w of (await look(page, 'fullSentence(state.activity.steps[state.activity.i].ex)')).split(' ')) {
        const b = page.locator('#left button');
        const t = await b.allInnerTexts();
        await b.nth(t.indexOf(w)).click();
      }
      await page.click('#ok');
    } else {
      await page.fill('#a', 'zzz');
      await page.click('#f .go');
      if (await page.locator('#ch:visible').count()) await page.click('#f .go').catch(() => {});
    }
    await page.locator('#next').click();
  }
  await saved(page);
});

test('headings, yes and no, and a box of words', async ({ page }) => {
  await look(page, "openReading(state.readings.find(t=>t.id==='kinds'))");
  await expect(page.locator('.bank2 li')).toHaveCount(3);
  await expect(page.locator('article .pl').first()).toHaveText('A');
  await page.locator('[data-q="0"] select').selectOption('i');
  await page.locator('[data-q="1"] select').selectOption('iii');
  await page.locator('[data-q="2"] label', { hasText: 'Not given' }).click();
  await page.click('#rq .go');
  await expect(page.locator('.end h2')).toHaveText('2 of 3');
  await expect(page.locator('[data-q="1"] .ans')).toContainText('ii. Second idea');
  await look(page, "closeActivity(),openReading(state.readings.find(t=>t.id==='box'))");
  await page.locator('select').selectOption('sun');
  await page.click('#rq .go');
  await expect(page.locator('.end h2')).toHaveText('1 of 1');
});

test('his mistakes are counted exactly, on the screen and by the coach', async ({ page }) => {
  await look(page, "goHome(null,'','mistakes')");
  await expect(page.locator('.nums')).toContainText('2mistakes');
  await expect(page.locator('.kinds summary').first()).toContainText('Capital letter2');
  await page.click('[data-days="30"]');
  await expect(page.locator('.nums')).toContainText('3mistakes');
  await page.click('[data-tab=today]');
  await page.click('.chip.coach');
  await page.fill('#ct', 'And how many mistakes did I make now?');
  await page.click('#cf .go');
  await expect(page.locator('.msg.him').last()).toContainText('TOTAL 2: capital letter 2');
  await expect(page.locator('.pencil.well')).toContainText('Well written');
});
