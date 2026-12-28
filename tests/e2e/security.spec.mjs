// His key is in this page: only our program can run in it, and it can only talk to GitHub and to Gemini.
import { expect, test } from '../support/app.mjs';

const blocked = (page, action) =>
  page.evaluate(
    (code) =>
      new Promise((resolve) => {
        document.addEventListener('securitypolicyviolation', (event) => resolve(event.effectiveDirective), {
          once: true,
        });
        setTimeout(() => resolve('nothing stopped it'), 1500);
        const script = { inline: 'window.bad = 1', outside: '' }[code];
        if (code === 'send') return void fetch('https://example.com/?key=1').catch(() => {});
        if (code === 'handler') {
          document.body.insertAdjacentHTML('beforeend', '<img src="data:," onerror="window.bad = 1">');
          return;
        }
        const element = document.createElement('script');
        if (script) element.textContent = script;
        else element.src = 'https://example.com/x.js';
        document.body.append(element);
      }),
    action,
  );

test('the browser stops foreign code, and the key cannot travel to another place', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#dm')).toBeVisible(); // our own program does run
  expect(await blocked(page, 'inline')).toMatch(/^script-src/);
  expect(await blocked(page, 'outside')).toMatch(/^script-src/);
  expect(await blocked(page, 'handler')).toMatch(/^script-src/);
  expect(await blocked(page, 'send')).toBe('connect-src');
  expect(await page.evaluate(() => window.bad)).toBeUndefined();
});

test('the published page asks nothing to other companies', async ({ page }) => {
  const outside = [];
  page.on('request', (request) => {
    const { origin, protocol } = new URL(request.url());
    if (protocol.startsWith('http') && origin !== 'http://127.0.0.1:8124') outside.push(request.url());
  });
  await page.goto('/');
  await page.click('#dm');
  await expect(page.locator('.path li').first()).toBeVisible();
  expect(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('16px Lexend')))).toBe(true);
  expect(outside).toEqual([]);
});
