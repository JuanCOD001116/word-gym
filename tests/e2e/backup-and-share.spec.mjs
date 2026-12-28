// The backup that answers when Gemini cannot, and what he brings from another app.
import { connectedTest as test, expect, inbox, isReady, look } from '../support/app.mjs';

test('when the free day of Gemini ends, the backup answers with the same instructions', async ({ page, request }) => {
  await request.get('/mode?is=day&backup=1');
  await page.reload();
  await isReady(page);
  await page.click('.chip.coach');
  await page.fill('#ct', 'I am agree with you');
  await page.click('#cf .go');
  await expect(page.locator('.msg').last()).toContainText('You failed scarce');
  await expect(page.locator('.pencil')).toContainText('I agree');
  const calls = await (await request.get('/calls')).json();
  expect(calls.filter((call) => call.startsWith('backup'))).not.toHaveLength(0);
  await look(page, 'openSettings()');
  await expect(page.locator('#am')).toContainText('the backup is answering');
});

test('the backup never gets his voice', async ({ page, request }) => {
  await request.get('/mode?is=day&backup=1');
  await page.reload();
  await isReady(page);
  const answer = await look(
    page,
    "gemini.json({system:'x',schema:{type:'OBJECT'},input:[{inlineData:{mimeType:'audio/webm',data:'x'}}]}).catch((error)=>error.status)",
  );
  expect(answer).toBe(429);
  expect((await (await request.get('/calls')).json()).some((call) => call.startsWith('backup'))).toBe(false);
});

/** Android opens the app with a form, as this page without rules does. */
async function share(page, fields) {
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.goto('/calls');
  await page.evaluate((data) => {
    const form = document.createElement('form');
    Object.assign(form, { method: 'POST', action: './share', enctype: 'multipart/form-data' });
    for (const [name, value] of Object.entries(data)) {
      form.append(Object.assign(document.createElement('input'), { name, value }));
    }
    document.body.append(form);
    form.submit();
  }, fields);
  await page.waitForURL(/#shared|\/$/);
}

test('what he shares opens the app with its words, and he keeps only the part that he wants', async ({
  page,
  request,
}) => {
  const text = '"The deal fell through, at the last minute." https://news.example/story#:~:text=The';
  await share(page, { title: 'News', text, url: '' });
  await expect(page.locator('#ch1')).toHaveText('The deal fell through, at the last minute.');
  await page.click('[data-i="2"]');
  await page.click('[data-i="3"]');
  await expect(page.locator('#ch1')).toHaveText('fell through');
  await page.click('#k1');
  await expect(page.locator('#sv')).toContainText('safe on this device'); // the published page cannot see this GitHub
  await page.goto('/app'); // the same app, that sends it
  await isReady(page);
  await expect.poll(async () => (await inbox(request)).flatMap(({ wanted = [] }) => wanted)).toEqual(['fell through']);
});

test('a video shares only its link, and then he writes or pastes the sentence', async ({ page, context }) => {
  await share(page, { title: 'Watch this', text: 'https://youtu.be/abc', url: '' });
  await expect(page.locator('main')).toContainText('shared only a link');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => navigator.clipboard.writeText('no wonder'));
  await page.click('#ep');
  await expect(page.locator('#ch1')).toHaveText('no wonder');
});
