// An error as short text that can be saved: what failed and where, without anything that he wrote and without keys.

const LONGEST = 160;
const NETWORK = /failed to fetch|networkerror|load failed|network connection|aborted|timed? ?out/i;

/** A connection that fails, a full free plan or a bad key are not mistakes of the program, and the screen explains them. */
export const isMistakeOfTheApp = (error) =>
  !error?.status && !error?.kind && !NETWORK.test(String(error?.message ?? error));

/** Only names of the program stay inside quotes: "(reading 'length')". */
const withoutQuotes = (text) =>
  text.replace(/(["'`“])(.*?)(["'`”])/g, (all, open, inside, close, at) =>
    /reading $/.test(text.slice(0, at)) && /^\w+$/.test(inside) ? all : `${open}…${close}`,
  );

export const cleanMessage = (error) =>
  withoutQuotes(String(error?.message || error || 'unknown error'))
    .replace(/\b(github_pat_|gh[a-z]_|AIza|AQ\.|Bearer )\S+/g, '(key)')
    .replace(/\S+@\S+/g, '(address)')
    .replace(/(https?:\/\/[^\s?#]+)\S*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LONGEST);

/** Line and column of the page, "412:80231". tools/find-error.mjs says which file it is. */
export const placeOf = (error) => String(error?.stack || '').match(/:(\d+:\d+)\)?(\n|$)/)?.[1] || '';
