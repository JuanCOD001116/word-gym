// Reads the instructions of the agent. They live in the vault of the student, not here: coach.md, contract.json and config.json.

const tidy = s => String(s ?? '').replace(/\s+/g, ' ').trim();

/** The "## name" sections of a note. */
export const sections = md => Object.fromEntries((md || '').split(/^## /m).slice(1).map(x => { const i = x.indexOf('\n'); return [x.slice(0, i).trim(), x.slice(i).trim()]; }));

/** Who the coach is, and one of its jobs. */
export function instructions(md, job) {
  const s = sections(md);
  if (!s.identity || !s[job]) throw new Error(`coach.md needs the sections "identity" and "${job}"`);
  return `${s.identity}\n\n${s[job]}`;
}

/** A form of answer of the contract, with the lists of allowed values in their place. */
export function schemaOf(contract, name) {
  const fill = x => Array.isArray(x) ? x.map(fill) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === 'enum' && typeof v === 'string' ? Object.keys(contract[v]) : fill(v)])) : x;
  return fill(contract[name]);
}

/** What the coach needs to know about him in one question: the profile of GitHub, plus what he has done since then on this device. */
export function student(profile, fresh = []) {
  const {last_attempts: old = [], ...rest} = profile || {};
  return {...rest, last_attempts: [...old, ...fresh.map(({item, kind, given, want, cause}) => ({item, kind, given, want, ...(cause ? {cause} : {})}))].slice(-12)};
}

export {tidy};
