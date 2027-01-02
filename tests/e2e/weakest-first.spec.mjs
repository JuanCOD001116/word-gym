// What the weights decide: the ten questions, the day and the map.
import { connectedTest as test, expect, inbox, look, saved } from '../support/app.mjs';

/** Of every step, also of the surprise that is still hidden. */
const namesOfPath = (page) => look(page, 'dayPath().map((step) => step.t)');

test('ten questions: every kind can be answered, and the round says how each part went', async ({
  page,
  request,
  context,
}) => {
  await context.grantPermissions(['microphone']);
  await look(page, "startActivity('ten'),0");
  await expect(page.locator('main')).toContainText('2 new things');
  await page.click('#g1');
  for (let i = 0; i < 10; i++) {
    await expect(page.locator('#tq')).toBeVisible();
    if (await page.locator('#kn').count()) await page.click('#kn');
    await expect(page.locator('#tq .opts button, #tq #a, #tq #mic').first()).toBeVisible();
    if (await page.locator('#wr').count()) await page.click('#wr');
    if (await page.locator('#tq #a').count()) {
      await page.fill('#tq #a', 'I think it is a good idea because it helps people.');
      await page.click('#f .go');
    } else await page.locator('#tq .opts button').first().click();
    await page.click('#next');
  }
  await expect(page.locator('.end h2')).toContainText(' of ');
  await saved(page);
  const d = (await inbox(request)).find((round) => round.round === 'Ten questions');
  expect(Object.keys(d.skills).length).toBeGreaterThan(1);
  expect(d.exam.every((x) => x.total > 0 || x.band > 0)).toBe(true);
  await expect(page.locator('.weak1')).toContainText('Next,');
  // the coach knows what he failed, and how his own sentences sound better
  if (d.attempts) for (const attempt of d.attempts) expect(attempt.given && attempt.want).toBeTruthy();
  expect(d.feedback.every((card) => card.said && ['speaking', 'writing'].includes(card.from))).toBe(true);
});

test('the day changes with the time that he has, and it does not move while he trains', async ({ page }) => {
  const steps = () => page.locator('.path li').count();
  await page.click('[data-day="15"]');
  const few = await steps();
  await page.click('[data-day="120"]');
  expect(await steps()).toBeGreaterThan(few);
  const names = await namesOfPath(page);
  await look(
    page,
    "applyRound({date:today(),round:'Listening one',minutes:4,answers:[],exam:{skill:'listening',right:1,total:3},skills:{listening:{'part 1':[1,3]}}}),goHome(null,'','today')",
  );
  expect(await namesOfPath(page)).toEqual(names);
});

test('he sees what is weakest and why, and a whole session starts with it', async ({ page }) => {
  await page.click('[data-tab=progress]');
  await expect(page.locator('.need summary')).toHaveCount(8);
  await expect(page.locator('main')).toContainText('of your time');
  await page.click('[data-tab=practise]');
  await page.click('[data-allweak]');
  await expect(page.locator('.path li').first()).toBeVisible();
  await expect(page.locator('main')).toContainText('Your session');
});
