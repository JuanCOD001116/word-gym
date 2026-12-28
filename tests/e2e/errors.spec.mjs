// The app writes down its own errors, and they reach his repository once.
import { connectedTest as test, expect, inbox, look } from '../support/app.mjs';

const play = (page) => look(page, "(recordRound({date:today(),round:'One',minutes:1,answers:[]}),sendOutbox())");

test('an error goes with the next round, grouped and without his words', async ({ page, request }) => {
  await page.evaluate(() => {
    const error = new TypeError(`Cannot do it with "my secret text"`);
    for (let i = 0; i < 3; i++) dispatchEvent(new ErrorEvent('error', { message: error.message, error }));
  });
  await play(page);
  await play(page);
  const [first, second] = await inbox(request);
  expect(first.errors).toHaveLength(1);
  expect(first.errors[0]).toMatchObject({ message: 'Cannot do it with "…"', screen: 'today', times: 3 });
  expect(first.errors[0].version).toMatch(/^[0-9a-f]{11}$/);
  expect(first.errors[0].place).toMatch(/^\d+:\d+$/);
  expect(second.errors).toBeUndefined();
  await look(page, 'openSettings()');
  await page.locator('summary', { hasText: 'The last ones (1)' }).click();
  await expect(page.locator('main')).toContainText('Cannot do it with');
});
