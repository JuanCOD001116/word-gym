// A pretend push service: it wakes up the service worker as Google does.
import { expect } from '@playwright/test';

/** send(data) delivers one message. shown() is what is on the screen: [{ title, body, actions }]. */
export async function pushTo(page, context) {
  await context.grantPermissions(['notifications', 'microphone']);
  const cdp = await context.newCDPSession(page);
  let registrationId;
  cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
    registrationId = registrations.findLast((one) => !one.isDeleted)?.registrationId || registrationId;
  });
  await cdp.send('ServiceWorker.enable');
  await expect.poll(() => registrationId).toBeTruthy();
  const send = (data) =>
    cdp.send('ServiceWorker.deliverPushMessage', {
      origin: 'http://127.0.0.1:8124',
      registrationId,
      data: JSON.stringify(data),
    });
  const shown = () =>
    page.evaluate(async () => {
      const all = await (await navigator.serviceWorker.ready).getNotifications();
      return all
        .map(({ title, body, actions }) => ({ title, body, actions: actions.map((action) => action.title) }))
        .sort((a, b) => a.title.localeCompare(b.title));
    });
  const titles = async () => (await shown()).map(({ title }) => title);
  /** The first ones can arrive before the service worker is awake. */
  const sendFirst = (data) =>
    expect
      .poll(async () => {
        await send(data);
        return titles();
      })
      .toContain(data.title);
  return { send, sendFirst, shown, titles };
}
