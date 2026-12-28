// The Sunday exam and the full exam.
import { connectedTest as test, expect, inbox, isReady, listen, look, saved } from '../support/app.mjs';

test('Sunday exam: the parts are kept, also on another device', async ({ page }) => {
  await look(page, "goHome(null,'','weekly')");
  for (const k of ['listening', 'talk', 'reading']) {
    await page.click(`[data-sun=${k}]`);
    if (k !== 'reading') await listen(page);
    for (const q of await page.locator('.rq').all()) {
      (await q.locator('label').count())
        ? await q.locator('label').first().click()
        : await q.locator('input').fill('sand');
    }
    await page.click('#rq .go');
    await saved(page);
    await page.click('#hm');
  }
  await page.reload();
  await isReady(page);
  await look(page, "goHome(null,'','weekly')");
  await expect(page.locator('.path .done')).toHaveCount(3);
  await expect(page.locator('.path .now')).toContainText('Language');
});

test('the full exam says nothing about the marks until the end', async ({ page, request }) => {
  await page.click('[data-tab=exam]');
  await page.click('[data-go=full]');
  await page.click('[data-full=l1]');
  expect(await page.locator('#g2').count()).toBe(0);
  await listen(page);
  await page.fill('[data-q="0"] input', 'brathwaite');
  await page.click('#rq .go');
  if (await page.locator('#ch:visible').count()) await page.click('#rq .go');
  await expect(page.locator('.end')).toContainText('No marks yet');
  await saved(page);
  await expect(page.locator('main')).not.toContainText('of 3');
  expect((await inbox(request)).at(-1)).toMatchObject({
    round: expect.stringMatching(/^Full \S+ l1 one$/),
    exam: { right: 1, total: 3 },
    attempts: [{}, {}],
  });
  await page.click('#n2');
  await expect(page.locator('.path .done')).toHaveCount(1);
  await page.reload();
  await isReady(page);
  await look(page, "goHome(null,'','exam')");
  await expect(page.locator('main')).toContainText('1 of 10 parts done');
  await page.click('[data-go=full]');
  await page.click('#fe');
  await page.click('#wl1');
  await expect(page.locator('main')).toContainText('Listening, part 1: 1 of 3');
  await page.locator('summary').first().click();
  await expect(page.locator('.sealed input').first()).toHaveValue('brathwaite');
  await expect(page.locator('.sealed')).toContainText('27.50');
});
