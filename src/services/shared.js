// What another app has shared. sw.js receives it and leaves it here, so it never travels to any server.
const SHARED_CACHE = 'word-gym-shared'; // the same name as in sw.js

/** Each thing is read once. Null if nobody has shared anything. */
export async function takeShared() {
  if (!('caches' in window)) return null;
  const cache = await caches.open(SHARED_CACHE);
  const saved = await cache.match('shared');
  await cache.delete('shared');
  return saved ? saved.json() : null;
}
