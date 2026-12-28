// Chance that is the same on all his devices: it comes from a text, like the day of today.

/** A number from 0 to 1 for a text. The same text gives always the same number. */
export function chanceOf(text) {
  let hash = 2166136261;
  for (const letter of text) hash = Math.imul(hash ^ letter.codePointAt(0), 16777619) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909) >>> 0;
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}

export const drawOne = (list, text) => list[Math.floor(chanceOf(text) * list.length)];

// How often each thing comes out of a box: a useful expression, a rare one, or a page of the story.
const CHANCES = { box: { 1: 0.68, 2: 0.22, 3: 0.1 }, chest: { 1: 0, 2: 0.4, 3: 0.6 } };

/** What is in a box: something that he does not have yet. kind: "box" of the day, or "chest" of a lock. */
export function drawFind(finds, owned, text, kind = 'box') {
  const left = finds.filter((find) => !owned.has(find.id));
  let chance = chanceOf(`${text} rarity`);
  let rarity = 1;
  for (const [name, share] of Object.entries(CHANCES[kind])) {
    rarity = Number(name);
    if (chance < share) break;
    chance -= share;
  }
  const same = left.filter((find) => find.r === rarity);
  return drawOne(same.length ? same : left, `${text} which`) || null;
}
