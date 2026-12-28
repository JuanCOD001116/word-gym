// "£27.50" and "27.50 pounds" are the same answer: what he hears, written in one way.
import { lower, tidy } from '../lib/text.js';

export const MONTHS = 'january february march april may june july august september october november december'.split(
  ' ',
);

/**
 * The same answer written in different ways: £27.50, 27.50 pounds, 3rd March, March 3. Same rules as listening.py.
 */
export function normalizeHeard(heard) {
  let text = lower(tidy(heard).replace(/[£$€%]/g, '')).replace(/^[ .,]+|[ .,]+$/g, '');
  if (/\d/.test(text)) {
    text = text
      .replace(/(\d),(\d{3})\b/g, '$1$2')
      .replace(/(\d)[.:](\d\d)\b/g, '$1:$2')
      .replace(/(\d)(st|nd|rd|th)\b/g, '$1')
      .replace(/(\d)(am|pm|kg|cm)\b/g, '$1')
      .replace(
        /\b(of|the|am|pm|a\.m\.?|p\.m\.?|o'clock|pounds?|euros?|dollars?|kg|kilos?|cm|per cent|percent)(?![a-z])/g,
        ' ',
      );
    const match = text.trim().match(new RegExp(`^(${MONTHS.join('|')})\\s+(\\d+)$`));
    return (match ? match[2] + match[1] : text).replace(/[\s-]/g, '');
  }
  return text
    .replace(/[^a-z' ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .join(' ')
    .replace(/^(the|a|an) /, '');
}
