// When a day counts, the reminders of that day that are still on the screen go away. And sw.js knows it, for the ones that
// were already on their way.
import { noteError } from './error-log.js';
import { canWorkOffline } from './service-worker.js';

const DAY_CACHE = 'word-gym-day'; // the same name as in sw.js

export async function quietReminders(day) {
  if (!canWorkOffline) return;
  try {
    const cache = await caches.open(DAY_CACHE);
    await cache.put('day-done', new Response(day));
    const registration = await navigator.serviceWorker.getRegistration();
    const shown = (await registration?.getNotifications()) || [];
    for (const notification of shown) if (notification.data?.day <= day) notification.close();
  } catch (error) {
    noteError(error);
  }
}
