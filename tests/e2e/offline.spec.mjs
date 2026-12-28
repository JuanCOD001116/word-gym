// Without a connection the app opens with the last copy, and nothing that he does is lost.
import { connectedTest as test, expect, inbox, isReady, look } from '../support/app.mjs';

/** The browser alone is not enough: after a reload, a request can go out before it remembers that it has no connection. */
async function cutConnection(page, context) {
  await page.route('**/repos/**', (route) => route.abort('internetdisconnected'));
  await context.setOffline(true);
}

async function connectAgain(page, context) {
  await page.unroute('**/repos/**');
  await context.setOffline(false);
}

/** The second visit: the browser has the page, and the app has the copy of his files. */
async function goOffline(page, context) {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await isReady(page);
  await page.waitForTimeout(300); // the copies are saved without making him wait
  await cutConnection(page, context);
}

const study = (page) =>
  look(
    page,
    "(recordRound({date:today(),round:'Offline round',minutes:3,answers:[{item:'scarce',result:'right',mode:'recall'}]}),sendOutbox().catch(()=>{}),goHome())",
  );

test('it opens without a connection, he studies, and the round goes when the connection is back', async ({
  page,
  context,
  request,
}) => {
  await goOffline(page, context);
  await page.reload();
  await isReady(page);
  await expect(page.locator('.offline')).toContainText('This is the copy of this device, from');
  await expect(page.locator('.path li').first()).toBeVisible();
  await study(page);
  await expect(page.locator('.offline')).toContainText('1 round is waiting');
  await page.reload(); // closing the app does not lose it either
  await isReady(page);
  expect(await look(page, "findWord('scarce').history.length")).toBe(3);
  expect(await inbox(request)).toEqual([]);
  await connectAgain(page, context);
  await expect(page.locator('.offline')).toHaveCount(0);
  await expect.poll(async () => (await inbox(request)).map((round) => round.round)).toEqual(['Offline round']);
  expect(await look(page, "findWord('scarce').history.length")).toBe(3); // counted once
});

test('what he sent just before losing the connection is in the copy', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await isReady(page);
  await study(page);
  await expect.poll(() => look(page, 'state.outbox.length')).toBe(0);
  await cutConnection(page, context);
  await page.reload();
  await isReady(page);
  expect(await look(page, "findWord('scarce').history.length")).toBe(3);
});

test('a problem of GitHub opens the copy, and a key that does not work never does', async ({ page }) => {
  await page.waitForTimeout(300);
  const failWith = async (status) => {
    await page.unroute('**/repos/**').catch(() => {});
    await page.route('**/repos/**', (route) =>
      route.request().method() === 'OPTIONS' ? route.continue() : route.fulfill({ status, body: '{}' }),
    );
    await page.reload();
  };
  await failWith(503);
  await expect(page.locator('.offline')).toBeVisible();
  await failWith(401);
  await expect(page.locator('main')).toContainText('does not accept this key');
});

test('forgetting the key deletes the copy', async ({ page }) => {
  const copies = () => page.evaluate(() => caches.has('word-gym-vault'));
  await expect.poll(copies).toBe(true);
  await look(page, 'openSettings()');
  await page.click('#out');
  await expect.poll(copies).toBe(false);
});
