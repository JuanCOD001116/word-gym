// Every screen on a phone.
import { connectedTest as test, expect, look } from '../support/app.mjs';

test('nothing is wider than a phone', async ({ page }) => {
  for (const t of [
    'today',
    'practise',
    'exam',
    'full',
    'sounds',
    'mistakes',
    'feedback',
    'words',
    'progress',
    'plan',
    'story',
    'listening',
    'speaking',
    'writing',
    'weekly',
    'ielts',
  ]) {
    await look(page, `goHome(null,'','${t}')`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), t).toBeLessThanOrEqual(390);
  }
});
