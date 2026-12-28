// A session that he builds, and his notes.
import { connectedTest as test, expect, look, saved } from '../support/app.mjs';

test('a session with one section of his notes only asks that section', async ({ page }) => {
  await page.click('[data-tab=practise]');
  await page.click('[data-src=notes]');
  await page.locator('summary', { hasText: 'C1 notebook' }).click();
  await page.click('[data-sh=phrasal]');
  await expect(page.locator('.shelf')).toContainText('1 section chosen');
  for (const k of ['grammar', 'listening']) await page.click(`[data-sk=${k}]`);
  await page.click('[data-min="10"]');
  await page.click('#b1');
  await expect(page.locator('.path li')).not.toHaveCount(0);
  await page.locator('[data-step="0"]').click();
  expect(new Set(await look(page, 'state.activity.steps.map(s=>s.r.topic)'))).toEqual(new Set(['phrasal verbs']));
  await look(
    page,
    "void(state.activity.answers.push({item:'to run out of',of:'to run out of',result:'right',mode:'recall'}),finishRound())",
  );
  await saved(page);
  await page.click('#again');
  await expect(page.locator('.path .done')).toContainText('1 of 1 right');
});

test('every skill of a session starts, and it can be mixed', async ({ page }) => {
  await page.click('[data-tab=practise]');
  await page.click('[data-mix]');
  await page.click('[data-min="60"]');
  await page.click('#b1');
  const n = await page.locator('[data-step]').count();
  expect(n).toBeGreaterThan(6);
  for (let i = 0; i < n; i++) {
    await look(page, "closeActivity(),goHome(null,'','session')");
    await page.locator(`[data-step="${i}"]`).click();
    await expect.poll(() => look(page, '!!state.activity')).toBe(true);
    expect(await look(page, 'state.flow.i')).toBe(i);
  }
});

test('a text made with his words is checked by a second reader', async ({ page, request }) => {
  await look(
    page,
    "state.sessionSpec={...DEFAULT_SPEC,skills:['reading'],src:'notes',shelves:['green','phrasal'],min:10},startSession(state.sessionSpec)",
  );
  await page.locator('[data-step="0"]').click();
  await expect(page.locator('article h2')).toHaveText('My text');
  expect((await (await request.get('/calls')).json()).length).toBe(2);
  await page.locator('[data-q="0"] label').first().click();
  await page.fill('[data-q="1"] input', 'town');
  await page.locator('[data-q="2"] label').first().click();
  await page.click('#rq .go');
  await expect(page.locator('.end h2')).toHaveText('2 of 3');
  await expect(page.locator('#cb')).toContainText('You read too fast');
  await page.click('#hm');
  await expect(page.locator('.path .done')).toHaveCount(1);
});

test('his note opens in the section, without its code', async ({ page }) => {
  await page.click('[data-tab=practise]');
  await page.click('[data-view=notes]');
  await page.locator('summary', { hasText: 'C1 notebook' }).click();
  await page.click('[data-shelf=phrasal]');
  await page.click('#s2');
  await expect(page.locator('.note')).toContainText('to have no more');
  await expect(page.locator('.note')).not.toContainText('NOT THIS');
});
