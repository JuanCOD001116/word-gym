// The page that GitHub Pages serves: smaller, and without the door of the tests.
import { expect, test } from '../support/app.mjs';

test('the published page opens and answers an exercise in the demo', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(() => typeof window.T)).toBe('undefined');
  await page.click('#dm');
  await expect(page.locator('.coach1')).toBeVisible();
  await page.click('[data-tab=practise]');
  await page.click('[data-view=skills]');
  await expect(page.locator('.modes button').first()).toBeVisible();
});
