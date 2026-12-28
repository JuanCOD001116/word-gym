// GitHub gives its files inside a zip. This opens the first one, and that is all that the clock needs.

const FILE = 0x04034b50;
const INDEX_ROW = 0x02014b50;
const INDEX_END = 0x06054b50;
const STORED = 0;

/** @param {ArrayBuffer} zip */
export async function firstFileOf(zip) {
  const view = new DataView(zip);
  let end = zip.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== INDEX_END) end--;
  const row = end < 0 ? -1 : view.getUint32(end + 16, true); // where the index starts
  if (row < 0 || view.getUint32(row, true) !== INDEX_ROW) throw new Error('This is not a zip.');
  const method = view.getUint16(row + 10, true);
  const size = view.getUint32(row + 20, true);
  const at = view.getUint32(row + 42, true);
  if (view.getUint32(at, true) !== FILE) throw new Error('This zip is broken.');
  const start = at + 30 + view.getUint16(at + 26, true) + view.getUint16(at + 28, true);
  const bytes = new Blob([new Uint8Array(zip, start, size)]);
  if (method === STORED) return bytes.text();
  return new Response(bytes.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
}
