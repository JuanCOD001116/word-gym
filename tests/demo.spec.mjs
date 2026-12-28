// "Try the demo": no key, no repository, nothing is saved.
import {test, expect} from '@playwright/test';

test('every new screen works in the demo', async ({page}) => {
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.route('**/fonts.googleapis.com/**', r => r.abort());
  await page.addInitScript(() => { speechSynthesis.speak = u => setTimeout(() => u.onend?.(), 15); });
  await page.goto('/app'); await page.click('#dm');
  await page.click('[data-m=learn]'); await expect(page.locator('.word')).toContainText('You gotta face up to it.'); await page.click('#t1'); await expect(page.locator('#sv')).toContainText('demo');
  await page.click('#e2'); await page.fill('#ws', 'face up'); await page.locator('#wl [data-w]').first().click(); await expect(page.locator('#wd')).toContainText('Typical mistakes'); await page.click('#wx');
  await page.click('[data-tab=practise]'); await page.click('[data-view=skills]'); await page.click('[data-go=listening]'); await page.locator('[data-l]').first().click(); await page.click('#g1'); await page.click('#p1'); await expect(page.locator('#p2')).toContainText('End');
  await page.click('#rq .go'); await expect(page.locator('#ch')).toContainText('empty'); await page.click('#rq .go'); await expect(page.locator('.end h2')).toHaveText('0 of 10'); await page.click('#hm');
  await page.click('[data-go=practise]'); await page.click('[data-go=speaking]'); await page.click('[data-talk=p1]'); await page.click('#g1');
  for (let i = 0; i < 4; i++) { await page.click('#mic'); await page.waitForTimeout(1200); await page.click('#mic'); await page.click('#nx'); }
  await expect(page.locator('.end h2')).toContainText('Around band'); await page.click('#hm');
  await page.click('[data-go=practise]'); await page.click('[data-go=writing]'); await page.click('[data-desk=para]'); await page.fill('#tx', 'I think that this is true. '.repeat(20)); await page.click('#wf .go'); await expect(page.locator('.end h2')).toContainText('Around band'); await page.click('#hm');
  await page.click('[data-tab=progress]'); await expect(page.locator('.four svg')).toHaveCount(4);
  expect(errors).toEqual([]);
});

test('the coach, the session and the exam work in the demo', async ({page}) => {
  const errors = []; page.on('pageerror', e => errors.push(String(e)));
  await page.route('**/fonts.googleapis.com/**', r => r.abort());
  await page.addInitScript(() => { speechSynthesis.speak = u => setTimeout(() => u.onend?.(), 15); });
  await page.goto('/app'); await page.click('#dm'); await expect(page.locator('.coach1')).toContainText('although or despite');
  await page.click('.chip.coach'); await page.locator('[data-q="0"]').click(); await expect(page.locator('.msg.him').last()).toContainText('put a noun after it'); await expect(page.locator('.act')).toBeVisible(); await page.click('#quit');
  await page.click('[data-tab=practise]'); await page.click('[data-src=notes]'); await page.click('#b1'); await expect(page.locator('.path li').first()).toBeVisible(); await page.click('[data-go=practise]');
  await page.click('[data-view=notes]'); await page.locator('summary').first().click(); await page.locator('[data-shelf]').first().click(); await page.click('#s2'); await expect(page.locator('.note table')).toBeVisible(); await page.click('#wx');
  await page.click('[data-tab=exam]'); await page.click('[data-go=full]'); await expect(page.locator('.path li')).toHaveCount(10);
  expect(errors).toEqual([]);
});
