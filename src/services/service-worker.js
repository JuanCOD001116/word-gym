// sw.js: the part of the app that lives in the browser. It opens the page without a connection and receives the reminders.

export const canWorkOffline = 'serviceWorker' in navigator;

export const serviceWorkerReady = () =>
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready);
