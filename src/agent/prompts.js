// Reads the instructions of the agent. They live in the vault of the student, not here: coach.md, contract.json and config.json.

const tidy = (text) =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim();

/** The "## name" sections of a note. */
export const sections = (md) =>
  Object.fromEntries(
    (md || '')
      .split(/^## /m)
      .slice(1)
      .map((section) => {
        const i = section.indexOf('\n');
        return [section.slice(0, i).trim(), section.slice(i).trim()];
      }),
  );

/** Who the coach is, and one of its jobs. */
export function instructions(md, job) {
  const all = sections(md);
  if (!all.identity || !all[job]) throw new Error(`coach.md needs the sections "identity" and "${job}"`);
  return `${all.identity}\n\n${all[job]}`;
}

/** A form of answer of the contract, with the lists of allowed values in their place. */
export function schemaOf(contract, name) {
  const fill = (value) =>
    Array.isArray(value)
      ? value.map(fill)
      : value && typeof value === 'object'
        ? Object.fromEntries(
            Object.entries(value).map(([key, inner]) => [
              key,
              key === 'enum' && typeof inner === 'string' ? Object.keys(contract[inner]) : fill(inner),
            ]),
          )
        : value;
  return fill(contract[name]);
}

/**
 * What the coach needs to know about him in one question: the profile of GitHub, plus what he has done since then on this
 * device. now: what is counted here, which is newer than the profile.
 */
export function student(profile, fresh = [], now = {}) {
  const { last_attempts: old = [], ...rest } = profile || {};
  return {
    ...rest,
    ...now,
    last_attempts: [
      ...old,
      ...fresh.map(({ item, kind, given, want, cause }) => ({ item, kind, given, want, ...(cause ? { cause } : {}) })),
    ].slice(-12),
  };
}

export { tidy };
