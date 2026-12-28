// The part that works with the app closed: it shows the reminders, and it opens the app without connection.
const CACHE = 'word-gym-3';
const VAULT = 'word-gym-vault'; // the copy of his files, from src/services/offline-copy.js
const DAY = 'word-gym-day'; // the last day that counts, from src/services/day-done.js
const SHARED = 'word-gym-shared'; // what another app shares, until src/services/shared.js takes it
const ANSWERS = 'word-gym-answers'; // what he answers in a message, until src/services/message-answers.js takes it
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
          l
            .filter((k) => k.startsWith('word-gym') && ![CACHE, VAULT, DAY, SHARED, ANSWERS].includes(k))
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);

/** It stays on this device, and the app opens with it. */
async function receive(request) {
  const form = await request.formData();
  const shared = Object.fromEntries(['title', 'text', 'url'].map((name) => [name, String(form.get(name) || '')]));
  await (await caches.open(SHARED)).put('shared', Response.json(shared));
  return Response.redirect('./#shared', 303);
}

// First the network, so he always has the last version. The copy is only for when there is no connection.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.href === new URL('./share', self.registration.scope).href) {
    return e.respondWith(receive(e.request));
  }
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

/** He has finished after GitHub prepared the message. */
async function isDone(day) {
  const last = day && (await caches.match('day-done', { cacheName: DAY }));
  return !!last && (await last.text()) >= day;
}

async function showReminder(data) {
  const note = (await isDone(data.day).catch(() => false)) ? { ...data, ...data.done, url: './' } : data;
  return self.registration.showNotification(note.title || 'Your task of today is ready', {
    body: note.body || 'Finish any activity, and today counts.',
    tag: note.tag || 'task',
    icon: 'icons/192.png',
    badge: 'icons/badge.png',
    data: { url: note.url, day: note.day, ask: note.ask },
    // a question: one button for each option
    ...(note.ask && { actions: note.ask.options.map((title, i) => ({ action: String(i), title })) }),
  });
}

self.addEventListener('push', (e) => {
  let data = {};
  try {
    data = e.data.json();
  } catch {
    /* a reminder without text is still a reminder */
  }
  e.waitUntil(showReminder(data));
});

async function openFrom(url) {
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const app = clients.find((client) => client.url.startsWith(self.registration.scope));
  const target = new URL(url || './', self.registration.scope);
  const isOfTheApp = target.href.startsWith(self.registration.scope);
  if (!app || !isOfTheApp) return self.clients.openWindow(target.href);
  await app.focus();
  app.postMessage({ open: target.hash.slice(1) });
}

/** He answered without opening the app: the same message says if it was right, and the answer waits for the app. */
async function mark({ item, seen, options, right, full, why }, chosen, tag) {
  const isRight = chosen === right;
  const answer = { item, seen, result: isRight ? 'right' : 'wrong', at: Date.now() };
  await (await caches.open(ANSWERS)).put(`answer-${answer.at}`, Response.json(answer));
  await self.registration.showNotification(isRight ? 'Right' : `Not this time: it is “${options[right]}”`, {
    body: isRight || !why ? full : `${full}\n${why}`,
    tag,
    silent: true,
    icon: 'icons/192.png',
    badge: 'icons/badge.png',
    data: { url: './' },
  });
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clients) client.postMessage({ hasAnswers: true });
}

self.addEventListener('notificationclick', (e) => {
  const { ask, url } = e.notification.data || {};
  e.notification.close();
  e.waitUntil(ask && e.action ? mark(ask, Number(e.action), e.notification.tag) : openFrom(url));
});
