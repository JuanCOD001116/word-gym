// The symbols of any word: two human dictionaries, in one small file for each letter.
import { fullSentence } from '../core/exercises.js';
import { lower } from '../lib/text.js';
import { state } from '../store/state.js';

export const ipaOf = (text, us) =>
  state.pronunciations[(text || '').split(/\s+/).filter(Boolean).join(' ')]?.[us ? 1 : 0] || '';

export const cleanIpa = (ipa) =>
  ipa
    .split(' ')
    .filter((piece) => piece !== '-')
    .join(' ');

const calculatedSounds = new Set();

export const approximateMark = (text) =>
  (lower(text || '').match(IPA_LETTERS) || []).some((word) => calculatedSounds.has(word))
    ? '<i class="apx" title="Made with rules, not taken from a dictionary">≈</i>'
    : '';

const IPA_FOLDER = {};

const IPA_LETTERS = /[a-zà-ÿ]+(?:'[a-z]+)?/g;

const loadShard = (name) =>
  (IPA_FOLDER[name] ??= fetch(`ipa/${name}.json`)
    .then((response) => (response.ok ? response.json() : {}))
    .catch(() => {
      delete IPA_FOLDER[name];
      return {};
    }));

/** Fills "sounds" for the texts that do not have it yet. What nobody knows stays without symbols. */
export async function loadSounds(list) {
  const texts = [...new Set(list.map((text) => (text || '').split(/\s+/).filter(Boolean).join(' ')))].filter(
    (text) => text && !ipaOf(text, 0) && !ipaOf(text, 1) && text.length < 700,
  );
  if (!texts.length) return;
  const key = (word) => (/^[a-z]/.test(word) ? word[0] : '_');
  const need = [...new Set(texts.flatMap((text) => lower(text).replace(/’/g, "'").match(IPA_LETTERS) || []).map(key))];
  const shards = {};
  const small = (
    await Promise.race([
      Promise.all([
        loadShard('small'),
        ...need.map((letter) => loadShard(letter).then((shard) => (shards[letter] = shard))),
      ]),
      new Promise((resolve) => setTimeout(() => resolve([{}]), 6000)),
    ])
  )[0];
  const all = [...new Set(texts.flatMap((text) => lower(text).replace(/’/g, "'").match(IPA_LETTERS) || []))];
  const rare = [
    ...new Set(
      all
        .filter((word) => /^[a-z]{2,}$/.test(word) && shards[word[0]] && !shards[word[0]][word])
        .map((word) => word.slice(0, 2)),
    ),
  ];
  const moreShards = {};
  if (rare.length) {
    await Promise.race([
      Promise.all(rare.map((letters) => loadShard(`more/${letters}`).then((shard) => (moreShards[letters] = shard)))),
      new Promise((resolve) => setTimeout(resolve, 6000)),
    ]);
  }
  const one = (wanted, us) => {
    let ipa = shards[key(wanted)]?.[wanted];
    if (!ipa && (ipa = moreShards[wanted.slice(0, 2)]?.[wanted])) calculatedSounds.add(wanted);
    return ipa ? ipa.split('|')[us] || ipa.split('|')[0] : '';
  };
  const VOWEL = /^[ˈˌ]*[aɑæʌɒɔəɜeɛɪiʊuo]/;
  const quiet = new Set(small.quiet || []);
  for (const text of texts) {
    const tk = text.split(' ');
    const ws = tk.map((token) => lower(token).replace(/’/g, "'").match(IPA_LETTERS) || []);
    const real = ws.map((word, i) => (word.length ? i : -1)).filter((i) => i >= 0);
    const out = [0, 1].map((us) => {
      let ok = true;
      const line = tk.map((token, i) => {
        if (!ws[i].length) return '-';
        const after = real.find((j) => j > i);
        const stop = after === undefined || /[.,;:?!)]$/.test(token);
        const next = after === undefined ? '' : one(ws[after][0], us);
        return ws[i]
          .map((part) => {
            let sound = one(part, us);
            if (!sound) {
              if (real.length > 3) return '-';
              ok = false;
              return '';
            }
            if (real.length > 1) {
              if (ws[i].length === 1) {
                if (part === 'the') sound = VOWEL.test(next) ? 'ði' : 'ðə';
                else if (part === 'to') sound = stop ? 'tuː' : VOWEL.test(next) ? 'tu' : 'tə';
                else if (small.weak?.[part] && !stop) sound = (us && small.weakUS[part]) || small.weak[part];
              }
              if (!quiet.has(part) && !/[ˈˌ]/.test(sound)) sound = `ˈ${sound}`;
            }
            return sound;
          })
          .join('-');
      });
      return ok ? line.join(' ') : '';
    });
    if (out[0] || out[1]) state.pronunciations[text] = out;
  }
}

export const loadLessonSounds = (lesson) =>
  loadSounds([
    lesson.clean,
    ...lesson.pieces.flatMap((piece) => [
      piece.r.item,
      ...piece.ex.map(fullSentence),
      ...piece.sim.map((similar) => similar.answer),
      ...piece.slips.map((slip) => slip[1]),
    ]),
  ]);
