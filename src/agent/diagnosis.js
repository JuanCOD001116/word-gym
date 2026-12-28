// "Why did I get it wrong?": the question to Gemini, and what the app accepts as an answer.
import { instructions, schemaOf, student, tidy } from './prompts.js';

export const MAX_ATTEMPTS = 6;

export function diagnosisRequest({ coachText, contract, profile, attempts, fresh = [] }) {
  const list = attempts.slice(0, MAX_ATTEMPTS).map((attempt, i) => ({
    n: i + 1,
    exercise: attempt.kind,
    item: attempt.item,
    question: attempt.ask,
    he_wrote: attempt.given,
    right: attempt.want,
    ...(attempt.full ? { whole: attempt.full } : {}),
    ...(attempt.meaning ? { meaning: attempt.meaning } : {}),
    ...(attempt.trap ? { known_trap: attempt.trap } : {}),
  }));
  return {
    system: instructions(coachText, 'diagnose'),
    input: `STUDENT:\n${JSON.stringify(student(profile, fresh))}\n\nATTEMPTS:\n${JSON.stringify(list)}`,
    schema: schemaOf(contract, 'diagnosis'),
    temperature: 0.3,
  };
}

/** The question at the end only stays if it has one gap, one answer and options that are different. */
function goodCheck(check) {
  if (!check) return null;
  const answer = tidy(check.answer);
  const wrong = [...new Set((check.wrong || []).map(tidy))]
    .filter((word) => word && word.toLowerCase() !== answer.toLowerCase())
    .slice(0, 2);
  const sentence = tidy(check.sentence);
  return answer && wrong.length && sentence.split('____').length === 2
    ? { sentence, answer, wrong, because: tidy(check.because) }
    : null;
}

/** Keeps only what is complete and belongs to a real attempt. Throws if nothing is left. */
export function readDiagnosis(data, attempts, contract) {
  const items = [];
  for (const item of data?.items || []) {
    const attempt = attempts[item.n - 1];
    const why = tidy(item.why);
    if (!attempt || !why || !contract.causes[item.cause] || items.some((i) => i.id === attempt.id)) continue;
    items.push({
      id: attempt.id,
      cause: item.cause,
      label: contract.causes[item.cause],
      confidence: item.confidence,
      why,
      rule: tidy(item.rule),
      rule_name: tidy(item.rule_name).toLowerCase(),
      trick: tidy(item.trick),
      check: goodCheck(item.check),
    });
  }
  if (!items.length) throw new Error('no diagnosis');
  const pattern = data.pattern || {};
  const next = data.next || {};
  return {
    items,
    good: tidy(data.good),
    pattern:
      tidy(pattern.name) && tidy(pattern.evidence)
        ? { name: tidy(pattern.name), evidence: tidy(pattern.evidence), advice: tidy(pattern.advice) }
        : null,
    next: contract.activities[next.activity]
      ? { activity: next.activity, topic: tidy(next.topic), reason: tidy(next.reason) }
      : null,
  };
}
