// With a bad signal the app opens at once with the copy, and what arrives later never spoils what he is doing.
import { today } from '../../src/lib/dates.js';
import { connectedTest as test, expect, inbox, isReady, look } from '../support/app.mjs';

const times = (page) => look(page, "findWord('scarce').history.length");
const study = (page) =>
  look(
    page,
    "(recordRound({date:today(),round:'Fast round',minutes:3,answers:[{item:'scarce',result:'right',mode:'recall'}]}),sendOutbox().catch(()=>{}),0)",
  );

/** GitHub does not answer the reads until release() is called. */
async function holdGithub(page) {
  let release;
  const wait = new Promise((resolve) => (release = resolve));
  await page.route('**/repos/**', async (route) => {
    if (route.request().method() === 'GET') await wait;
    await route.continue().catch(() => {});
  });
  return release;
}

/** The copy is complete, and the next visit finds GitHub very slow. */
async function openSlowly(page) {
  await page.waitForTimeout(400);
  const release = await holdGithub(page);
  await page.reload();
  await isReady(page);
  return release;
}

const isRefreshed = (page) => expect.poll(() => look(page, 'state.pendingAnswers.isNew')).toBeUndefined();
const markOld = (page) => look(page, '((state.pendingAnswers.isNew=false),0)');

test('it opens at once, without waiting for GitHub', async ({ page }) => {
  await page.waitForTimeout(400);
  await holdGithub(page);
  const start = Date.now();
  await page.reload();
  await expect(page.locator('.missions li').first()).toBeVisible();
  expect(Date.now() - start).toBeLessThan(2500);
  await expect(page.locator('.offline')).toHaveCount(0); // it is slow, but it is not lost
});

test('what he does before the news arrive counts once', async ({ page, request }) => {
  const release = await openSlowly(page);
  await markOld(page);
  const before = await times(page);
  await study(page);
  await expect.poll(async () => (await inbox(request)).length).toBe(1);
  release();
  await isRefreshed(page);
  expect(await times(page)).toBe(before + 1);
  await page.unroute('**/repos/**');
  await page.reload();
  await isReady(page);
  expect(await times(page)).toBe(before + 1);
});

test('the news wait until he finishes what he is doing', async ({ page }) => {
  const release = await openSlowly(page);
  await markOld(page);
  await look(page, "startActivity('numbers'),0");
  await expect.poll(() => look(page, 'state.activity?.title || !!state.activity')).toBeTruthy();
  const activity = await look(page, 'state.activity.id || 1');
  release();
  await page.waitForTimeout(700);
  expect(await look(page, 'state.pendingAnswers.isNew')).toBe(false); // still the copy
  expect(await look(page, 'state.activity.id || 1')).toBe(activity);
  await look(page, "goHome(null,'','today')");
  await isRefreshed(page);
});

test('a round that GitHub has already added is not counted again', async ({ page }) => {
  const before = await times(page);
  const count = await look(
    page,
    `(()=>{
      const round={name:'r1.json',data:{date:today(),round:'x',answers:[{item:'scarce',result:'right',mode:'recall'}]}};
      state.sentRounds.push(round);
      const session={project:'english',date:'${today()}',skill:'vocabulary',total:1,correct:1,topic:'app: x',round:'r1'};
      return newRounds({inbox:[round],sessions:[session]}).length+newRounds({inbox:[round],sessions:[]}).length*10;
    })()`,
  );
  expect(count).toBe(10);
  expect(await times(page)).toBe(before);
});

test('the first time, with a slow connection, it says what it is waiting for', async ({ page }) => {
  await page.evaluate(() => caches.delete('word-gym-vault'));
  const release = await holdGithub(page);
  await page.reload();
  await expect(page.locator('body')).toContainText('Your connection is slow', { timeout: 9000 });
  release();
  await isReady(page);
});
