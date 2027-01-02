// He says again something that was corrected some days ago. Did the old mistake come back, and did he use what he learnt?
import { changesOf } from './feedback-card.js';
import { bareText } from '../lib/text.js';

const NOTHING = '(nothing)';
/** In another sentence nobody can look for a capital, a comma or an article that was missing. */
const INVISIBLE = ['capital letter', 'punctuation', 'article', 'missing word'];

const has = (text, piece) => ` ${text} `.includes(` ${piece} `);

/**
 * @returns {{ back, used, missing, result }} back: old mistakes that are there again. used: the better words that he wrote.
 *   result: wrong if an old mistake came back, right if he used something better, unsure if he said it in another way
 */
export function checkRewrite(card, typed) {
  const text = bareText(typed).replace(/\s+/g, ' ').trim();
  const changes = changesOf(card).filter(({ kind, better }) => !INVISIBLE.includes(kind) || better === NOTHING);
  const isBack = ({ said, better }) =>
    has(text, bareText(said)) && !(better !== NOTHING && has(text, bareText(better)));
  const isUsed = ({ better }) => better !== NOTHING && has(text, bareText(better));
  const back = changes.filter(isBack);
  const used = changes.filter(isUsed);
  const missing = changes.filter((change) => change.better !== NOTHING && !isUsed(change) && !isBack(change));
  return { back, used, missing, result: back.length ? 'wrong' : used.length ? 'right' : 'unsure' };
}
