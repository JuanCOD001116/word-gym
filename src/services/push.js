// Permission and address of each device for the reminders.
import { addDays, today } from '../lib/dates.js';
import { localStore } from '../lib/local-store.js';
import { base64ToBytes } from '../lib/text.js';
import { queueRound, sendOutbox } from './outbox.js';
import { deviceId } from './usage.js';
import { state } from '../store/state.js';

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const serviceWorkerReady = () => navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready);

const deviceName = () => {
  const agent = navigator.userAgent;
  const os = /Android/.test(agent)
    ? 'Android'
    : /iPhone|iPad/.test(agent)
      ? 'iPhone or iPad'
      : /Windows/.test(agent)
        ? 'Windows'
        : /Mac/.test(agent)
          ? 'Mac'
          : 'Linux';
  return `${os}, ${navigator.brave ? 'Brave' : /Edg\//.test(agent) ? 'Edge' : /Firefox/.test(agent) ? 'Firefox' : /Chrome/.test(agent) ? 'Chrome' : 'Safari'}`;
};

const reportDevice = (sub) => {
  queueRound({
    date: today(),
    round: 'device',
    answers: [],
    device: { id: deviceId(), name: deviceName(), ...(sub ? { sub: sub.toJSON() } : {}) },
  });
  return sendOutbox();
};

/** Returns '' if it works, or what to do. */
export async function turnRemindersOn() {
  if (!pushSupported()) {
    return /iPhone|iPad/.test(navigator.userAgent)
      ? 'On an iPhone, first press Share and "Add to Home Screen". Then open it from there and try again.'
      : 'This browser cannot receive notifications. Try Chrome, Edge or Brave.';
  }
  if (!state.pushInfo?.key) {
    return 'GitHub has not prepared its key yet. It does it with the task of the morning. Try again later.';
  }
  if ((await Notification.requestPermission()) !== 'granted') {
    return 'The browser does not allow notifications here. Press the icon to the left of the address, Permissions, Notifications, Allow. Then try again.';
  }
  const reg = await serviceWorkerReady();
  let sub = await reg.pushManager.getSubscription();
  try {
    if (sub && localStore.get('pushKey', '') !== state.pushInfo.key) {
      await sub.unsubscribe();
      sub = null;
    }
    sub ??= await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64ToBytes(state.pushInfo.key),
    });
  } catch (error) {
    console.error(error);
    return navigator.brave
      ? 'Brave blocks this by default. Open brave://settings/privacy, turn on "Use Google services for push messaging", close Brave completely, open it and try again.'
      : 'The browser did not give an address for the notifications. Check your connection and try again.';
  }
  localStore.set('pushKey', state.pushInfo.key);
  localStore.set('pushEnd', sub.endpoint);
  await reportDevice(sub);
  await reg.showNotification('Reminders are on', {
    body: 'This is how your task of the day will arrive.',
    icon: 'icons/192.png',
    badge: 'icons/badge.png',
    tag: 'hello',
  });
  return '';
}

export async function turnRemindersOff() {
  const reg = await serviceWorkerReady();
  const sub = await reg.pushManager.getSubscription();
  await sub?.unsubscribe();
  localStore.del('pushEnd');
  await reportDevice(null);
}

export const areRemindersOn = () => !!localStore.get('pushEnd', '') && window.Notification?.permission === 'granted';

/** The browser can change the address by itself: if it does, GitHub gets the new one. */
export async function checkReminders() {
  if (state.isDemo || !state.connection || !pushSupported()) return;
  const reg = await serviceWorkerReady();
  if (!areRemindersOn() || !state.pushInfo?.key) return;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return void (await turnRemindersOn());
  if (sub.endpoint !== localStore.get('pushEnd', '')) {
    localStore.set('pushEnd', sub.endpoint);
    await reportDevice(sub);
  }
}

export const calendarLink = (time) => {
  const day = addDays(today(), 1).replace(/-/g, '');
  const [hour, minute] = time.split(':').map(Number);
  const end = hour * 60 + minute + 15;
  const twoDigits = (number) => String(number).padStart(2, '0');
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE',
    text: 'English: Word gym',
    details: location.origin + location.pathname,
    dates: `${day}T${twoDigits(hour)}${twoDigits(minute)}00/${day}T${twoDigits(((end / 60) % 24) | 0)}${twoDigits(end % 60)}00`,
    ctz: 'America/Bogota',
    recur: 'RRULE:FREQ=DAILY',
  })}`;
};
