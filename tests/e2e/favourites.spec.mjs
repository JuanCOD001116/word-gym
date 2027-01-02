// The stars: he marks what he wants to see again, finds it with the filter, and has it on every device.
import { connectedTest as test, expect, inbox, isReady, look } from '../support/app.mjs';

const sentStars = async (request) => (await inbox(request)).find((round) => round.stars)?.stars;
/** He goes to another app. */
const leaveApp = (page) =>
  page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  });

test('words: the star is put and taken off, and the filter works with the search', async ({ page, request }) => {
  await page.click('[data-tab=words]');
  await page.click('[data-stars]');
  await expect(page.locator('#wl [data-w]')).toHaveCount(1); // the one of the vault
  await page.click('[data-stars]');
  await page.fill('#ws', 'although');
  await page.locator('#wl .star1').first().click();
  await page.fill('#ws', '');
  await page.click('[data-stars]');
  await expect(page.locator('#wl [data-w]')).toHaveCount(2);
  await page.fill('#ws', 'scar');
  await expect(page.locator('#wl [data-w]')).toHaveCount(1);

  // it can also be taken off inside the card of the word
  await page.locator('#wl [data-w]').click();
  await expect(page.locator('#wd .star1')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#wd .star1');
  await page.click('#wx');
  await page.fill('#ws', '');
  await expect(page.locator('#wl [data-w]')).toHaveCount(1);
  expect(await sentStars(request)).toBeUndefined(); // not a job for each star
  await leaveApp(page);
  await expect
    .poll(async () => Object.entries((await sentStars(request)) || {}).map(([name, mark]) => [name, mark[1]]))
    .toEqual([
      ['word:although', 1],
      ['word:scarce', 0],
    ]);
});

test('feedback: the same star and the same filter', async ({ page }) => {
  await look(page, "startActivity('feedback')");
  await page.click('[data-stars]');
  await expect(page.locator('#fc')).toContainText('No favourites here yet');
  await page.click('[data-stars]');
  await page.locator('.card1 .star1').last().click();
  await expect(page.locator('.card1 details').last()).not.toHaveAttribute('open', ''); // the star does not open the card
  await page.click('[data-stars]');
  await expect(page.locator('#fc .card1')).toHaveCount(1);
  await expect(page.locator('#fc .card1')).toContainText('museums');
  await page.reload();
  await isReady(page);
  expect(await look(page, "isFavourite('card:c1')")).toBe(true); // newer than the one of the vault
});
