// The last copy of his files on this device, so the app opens and works without a connection.
// It only has what the app has already read. "Forget the key" deletes it too.

const CACHE = 'word-gym-vault'; // sw.js knows this name, and does not delete it
const TOO_BIG = /\.mp3/; // the audios: without them the device reads the text

const isPossible = 'caches' in window;
const addressOf = (repository, path) => `https://copy.invalid/${repository}/${path.split('?')[0]}`;
const canBeKept = (path) => isPossible && !TOO_BIG.test(path);

/** A copy is a help, never a reason to fail: without space or permission, the app goes on. */
async function inCache(action, otherwise = null) {
  try {
    return await action(await caches.open(CACHE));
  } catch {
    return otherwise;
  }
}

const asResponse = (text) => new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export async function keepCopy(repository, path, response) {
  if (!canBeKept(path)) return;
  const text = await response.text();
  await inCache((cache) => cache.put(addressOf(repository, path), asResponse(text)));
}

export const readCopy = (repository, path) =>
  canBeKept(path) ? inCache((cache) => cache.match(addressOf(repository, path))) : null;

export const forgetCopy = (repository, path) => inCache((cache) => cache.delete(addressOf(repository, path)));

export const forgetAllCopies = async () => isPossible && caches.delete(CACHE).catch(() => false);

/** A round that has just been sent: GitHub has it, so the copy has to have it too. */
export async function addSentRound(repository, folder, name, round) {
  await inCache(async (cache) => {
    const old = await cache.match(addressOf(repository, folder));
    const listing = old ? await old.json() : [];
    if (!listing.some((file) => file.name === name)) listing.push({ name });
    await cache.put(addressOf(repository, `${folder}/${name}`), asResponse(JSON.stringify(round)));
    await cache.put(addressOf(repository, folder), asResponse(JSON.stringify(listing)));
  });
}

/** The rounds that are already in his progress leave the copy, so it never grows. */
export async function forgetOldRounds(repository, folder, names) {
  const start = addressOf(repository, `${folder}/`);
  await inCache(async (cache) => {
    for (const { url } of await cache.keys()) {
      if (url.startsWith(start) && !names.includes(url.slice(start.length))) await cache.delete(url);
    }
  });
}
