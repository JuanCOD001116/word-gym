// The questions of the sounds lab, made from the pairs, endings, stress and links of the vault.
import { html } from '../lib/html.js';
import { pickOne } from '../lib/random.js';
import { escapeHtml } from '../lib/text.js';

/** One question of each kind: what it plays, what he can choose, and what he learns after. */
export const LAB_QUESTIONS = {
  pairs: (item) => {
    const word = pickOne([item.a, item.b]);
    return {
      ask: 'Which word do you hear?',
      say: word,
      opts: [item.a, item.b],
      good: word,
      words: [item.a, item.b],
      why: item.tip,
    };
  },
  endings: (item) =>
    item.pair
      ? {
          ask: 'Which one do you hear?',
          say: pickOne(item.pair),
          opts: item.pair,
          words: [],
          why: item.tip,
          get good() {
            return this.say;
          },
        }
      : {
          ask: html`How does it end? <b>${escapeHtml(item.w)}</b>`,
          say: item.w,
          quiet: true,
          opts: ['/t/', '/d/', '/ɪd/'],
          good: item.e,
          words: [item.w],
          why:
            item.tip ||
            {
              '/t/': 'After a sound without voice (p, k, f, s, sh, ch), "-ed" is only a t. There is no extra syllable.',
              '/d/': 'After a sound with voice, "-ed" is only a d. There is no extra syllable.',
              '/ɪd/': 'Only after t or d, "-ed" is a new syllable.',
            }[item.e],
        },
  stress: (item) => ({
    ask: 'Press the strong syllable',
    say: item.s.join(''),
    quiet: true,
    opts: item.s,
    good: item.i,
    byPlace: true,
    words: [item.s.join('')],
    why: item.tip,
  }),
  links: (item) => ({ ask: 'Write what you hear', say: item.p, write: true, good: item.p, words: [], why: item.how }),
};
