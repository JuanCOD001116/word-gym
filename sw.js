// The part that works with the app closed: it shows the reminders, and it opens the app without connection.
const CACHE = 'word-gym-3';
const VAULT = 'word-gym-vault'; // the copy of his files, from src/services/offline-copy.js
const SHELL = ['./', 'manifest.webmanifest', 'icons/192.png', 'fonts/lexend.woff2'];
const PATIENCE = 1500; // with a bad connection, the copy opens the page. The new version is there the next time

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .catch(() => {}),
  );
  self.skipWaiting();
});
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((l) =>
        Promise.all(
          l.filter((k) => k.startsWith('word-gym') && ![CACHE, VAULT].includes(k)).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);

// First the network, so he always has the last version. The copy is only for when there is no connection.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (
    e.request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    !url.pathname.startsWith(new URL(self.registration.scope).pathname)
  ) {
    return;
  }
  const name = e.request.mode === 'navigate' ? './' : e.request;
  const copy = () => caches.match(name, { cacheName: CACHE });
  const network = fetch(e.request).then((res) => {
    if (res.ok) {
      const last = res.clone();
      caches.open(CACHE).then((c) => c.put(name, last));
    }
    return res;
  });
  const slow = new Promise((resolve) => setTimeout(resolve, PATIENCE)).then(async () => (await copy()) || network);
  e.respondWith(
    (name === './' ? Promise.race([network, slow]) : network).catch(async () => (await copy()) || Response.error()),
  );
});

self.addEventListener('push', (e) => {
  let d = {};
  try {
    d = e.data.json();
  } catch {
    /* a reminder without text is still a reminder */
  }
  e.waitUntil(
    self.registration.showNotification(d.title || 'Your task of today is ready', {
      body: d.body || 'Ten answers or 15 minutes.',
      tag: d.tag || 'task',
      icon: 'icons/192.png',
      badge: 'icons/badge.png',
      data: { url: d.url },
    }),
  );
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((l) => l.find((c) => c.url.startsWith(self.registration.scope))?.focus() || self.clients.openWindow('./')),
  );
});
