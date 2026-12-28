// "Why did I get it wrong?": the question to Gemini, and what the app accepts as an answer.
import {instructions, schemaOf, student, tidy} from './prompts.mjs';

export const MAX_ATTEMPTS = 6;

export function diagnosisRequest({coachText, contract, profile, attempts, fresh = []}) {
  const list = attempts.slice(0, MAX_ATTEMPTS).map((a, i) => ({n: i + 1, exercise: a.kind, item: a.item, question: a.ask, he_wrote: a.given, right: a.want, ...(a.full ? {whole: a.full} : {}), ...(a.meaning ? {meaning: a.meaning} : {}), ...(a.trap ? {known_trap: a.trap} : {})}));
  return {system: instructions(coachText, 'diagnose'), input: `STUDENT:\n${JSON.stringify(student(profile, fresh))}\n\nATTEMPTS:\n${JSON.stringify(list)}`, schema: schemaOf(contract, 'diagnosis'), temperature: .3};
}

/** The question at the end only stays if it has one gap, one answer and options that are different. */
function goodCheck(c) {
  if (!c) return null;
  const answer = tidy(c.answer), wrong = [...new Set((c.wrong || []).map(tidy))].filter(w => w && w.toLowerCase() !== answer.toLowerCase()).slice(0, 2), sentence = tidy(c.sentence);
  return answer && wrong.length && sentence.split('____').length === 2 ? {sentence, answer, wrong, because: tidy(c.because)} : null;
}

/** Keeps only what is complete and belongs to a real attempt. Throws if nothing is left. */
export function readDiagnosis(o, attempts, contract) {
  const items = [];
  for (const x of o?.items || []) {
    const attempt = attempts[x.n - 1], why = tidy(x.why);
    if (!attempt || !why || !contract.causes[x.cause] || items.some(i => i.id === attempt.id)) continue;
    items.push({id: attempt.id, cause: x.cause, label: contract.causes[x.cause], confidence: x.confidence, why, rule: tidy(x.rule), rule_name: tidy(x.rule_name).toLowerCase(), trick: tidy(x.trick), check: goodCheck(x.check)});
  }
  if (!items.length) throw new Error('no diagnosis');
  const p = o.pattern || {}, n = o.next || {};
  return {
    items, good: tidy(o.good),
    pattern: tidy(p.name) && tidy(p.evidence) ? {name: tidy(p.name), evidence: tidy(p.evidence), advice: tidy(p.advice)} : null,
    next: contract.activities[n.activity] ? {activity: n.activity, topic: tidy(n.topic), reason: tidy(n.reason)} : null,
  };
}
