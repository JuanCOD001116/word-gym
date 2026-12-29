// Words and letters: compare, count, tidy and prepare them for the page.

export const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g, (char) => `&#${char.charCodeAt()};`);

export const normalize = (text) =>
  text
    .normalize('NFC')
    .toLowerCase()
    .trim()
    .replace(/^to /, '')
    .replace(/^a /, '')
    .replace(/^an /, '')
    .replace(/^the /, '');

export const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const parseJsonLines = (text) =>
  text
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line));

export const toBase64 = (value) => {
  let binary = '';
  for (const byte of new TextEncoder().encode(JSON.stringify(value))) binary += String.fromCharCode(byte);
  return btoa(binary);
};

export const plain = (word) => /^[a-z' -]+$/i.test(word.item) && !/\bvs\b/.test(word.item);

export const lettersOnly = (text) =>
  text
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[^a-z' -]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export function editDistance(one, other) {
  const row = [...Array(other.length + 1).keys()];
  for (let i = 1; i <= one.length; i++) {
    let diagonal = row[0];
    row[0] = i;
    for (let j = 1; j <= other.length; j++) {
      const above = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (one[i - 1] !== other[j - 1]));
      diagonal = above;
    }
  }
  return row[other.length];
}

// Strict writing: capitals, apostrophes, hyphens and spelling count, not only the word.
export const tidy = (text) =>
  text
    .normalize('NFC')
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

export const lower = (text) => text.toLowerCase();

export const bareText = (text) => lower(text).replace(/[.,?!']/g, '');

export const countWords = (text) => text.split(/\s+/).filter(Boolean).length;

export const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

export const blobToBase64 = (blob) =>
  new Promise((ok, no) => {
    const reader = new FileReader();
    reader.onload = () => ok(reader.result.split(',')[1]);
    reader.onerror = no;
    reader.readAsDataURL(blob);
  });

export const base64ToBytes = (base64) =>
  Uint8Array.from(atob(base64.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt());

/** Only the words, to compare what he heard: no capitals, no punctuation. */
export const bareWords = (text) =>
  lower(text)
    .replace(/[^a-z' ]/g, '')
    .trim();

/** A short number for a text, the same that the vault calculates (FNV-1a in base 36). */
export function shortId(text) {
  let hash = 2166136261;
  for (const byte of new TextEncoder().encode(text)) hash = Math.imul(hash ^ byte, 16777619) >>> 0;
  return hash.toString(36);
}
