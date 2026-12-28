// The limit of questions, and the reminders on the phone.
import { connectedTest as test, expect, inbox, look } from '../support/app.mjs';

test('his own limit stops the questions, and it says so', async ({ page, request }) => {
  await look(page, 'openSettings()');
  await page.locator('summary', { hasText: 'daily limit' }).click();
  await expect(page.locator('.tb')).toContainText('Detective');
  await page.fill('#ln', '10');
  await page.click('#lf .go');
  await look(
    page,
    "localStore.set('used',{day:dayInCal(),m:{x:{ok:10,busy:0}},stops:[]})".replace('dayInCal()', 'gemini.usage().day'),
  );
  await request.get('/mode?is=ok');
  await look(page, "goHome(),startActivity('learn')");
  await expect(page.locator('main')).toContainText('your own limit');
  expect(await (await request.get('/calls')).json()).toEqual([]);
});

test('a reminder arrives and shows its text', async ({ page, context, request }) => {
  await context.grantPermissions(['notifications', 'microphone']);
  await page.evaluate(() => {
    // the address comes from Google in real life: here it is invented
    PushManager.prototype.getSubscription = async () => null;
    PushManager.prototype.subscribe = async (o) => (
      (window.keyLength = o.applicationServerKey.length),
      {
        endpoint: 'https://push.example/1',
        toJSON: () => ({ endpoint: 'https://push.example/1', keys: { p256dh: 'p', auth: 'a' } }),
        unsubscribe: async () => true,
      }
    );
  });
  await page.click('#ryes');
  await expect(page.locator('main')).toContainText('Reminders are on.');
  expect(await page.evaluate(() => window.keyLength)).toBe(65);
  expect((await inbox(request)).at(-1).device).toMatchObject({ sub: { endpoint: 'https://push.example/1' } });
  const cdp = await context.newCDPSession(page);
  let id;
  cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
    id = registrations.findLast((one) => !one.isDeleted)?.registrationId || id;
  });
  await cdp.send('ServiceWorker.enable');
  await expect.poll(() => id).toBeTruthy();
  const send = () =>
    cdp.send('ServiceWorker.deliverPushMessage', {
      origin: 'http://127.0.0.1:8124',
      registrationId: id,
      data: '{"title":"Your task","body":"Four words","tag":"morning"}',
    });
  await expect
    .poll(async () => {
      await send(); // the first ones can arrive before the service worker is awake
      return page.evaluate(async () =>
        (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => `${n.title}: ${n.body}`),
      );
    })
    .toContain('Your task: Four words');
});
