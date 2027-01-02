// What the code can explain alone, without asking anybody. It is the first detective, and it costs nothing.

import { changesOnlyItsEnd, isMisspelt } from '../lib/spelling.js';

const KINDS = {
  'capital letter': {
    cause: 'slip',
    trick: 'Before you send it, look only at the first letter, at every "I" and at the names.',
    rule: 'Capitals: the first word, "I", names, days, months, languages and countries.',
  },
  punctuation: {
    cause: 'slip',
    trick: 'Read it aloud in your head. Where your voice stops, look for a full stop or a comma.',
    rule: 'A sentence ends with a full stop or a question mark, and two sentences are never joined with only a comma.',
  },
  spelling: {
    cause: 'spelling',
    trick: 'Say the word letter by letter once, and write it again without looking.',
    rule: '',
  },
};
const EMPTY = /^(no idea|zzz+|\?+|-+|x+)?$/i;
const same = (one, other) => (one || '').toLowerCase().trim() === (other || '').toLowerCase().trim();

/** The ones that IELTS itself repeats: 15 and 50, False and Not given. */
const TEEN = /^(1[3-9]|[3-9]0)$/;
function ofTheExam({ kind, given, want }, say) {
  const typed = (given || '').trim();
  const right = (want || '').trim();
  if (kind === 'reading-tfn' && right === 'Not given') {
    return say(
      'reading',
      `You wrote ${typed}, so you used what sounds logical or what you already knew. The text never says it.`,
      {
        rule_name: 'not given',
        rule: 'Not given: you cannot put your finger on a sentence that says yes, or on one that says no.',
        trick: 'Ask yourself: which exact words prove it? If you cannot point at them, it is Not given.',
      },
    );
  }
  if (kind === 'reading-tfn' && typed === 'Not given') {
    return say(
      'reading',
      `You wrote Not given, but there is a sentence that answers it, with other words. You were looking for the same words of the question.`,
      {
        rule_name: 'not given',
        rule: 'If the text says the opposite, it is False. Not given is only for what it does not mention.',
        trick: 'Before you choose Not given, look for the synonym of the main verb of the question.',
      },
    );
  }
  if (kind === 'reading-tfn') {
    return say('reading', 'You found the right sentence, but not the word that turns it around.', {
      confidence: 'medium',
      rule_name: 'small words in reading',
      rule: 'Words like only, all, before, no longer, unless and at least decide the answer.',
      trick: 'Underline the small words of the question before you read the text.',
    });
  }
  if (
    kind === 'listening' &&
    TEEN.test(typed.replace(/\D/g, '')) &&
    TEEN.test(right.replace(/\D/g, '')) &&
    typed !== right
  ) {
    return say('ear', `You heard ${typed} and it was ${right}. These pairs sound almost the same.`, {
      confidence: 'high',
      rule_name: '-teen and -ty',
      rule: '-teen is long and strong at the end: fifTEEN. -ty is short and weak: FIFty.',
      trick: 'Listen for where the voice goes up: at the end, it is -teen.',
    });
  }
  return null;
}

/** He wrote nothing: it is new for him, or it did not come in time. */
function notLearntYet({ given, item, meaning, fails }, say) {
  if (!EMPTY.test((given || '').trim())) return null;
  const why =
    fails > 1
      ? 'You have seen it before, but it was not there when you needed it. That is normal: it needs more days, not more hours.'
      : 'You had not learnt it yet, so this is not a mistake. It is the first meeting.';
  return say('new', why, {
    trick: meaning ? `Make one sentence of your own life with "${item}" now, before you go on.` : '',
  });
}

function sameAsBefore(attempt, say, before) {
  const old = before.find(
    (other) =>
      other.cause &&
      other.why &&
      other.id !== attempt.id &&
      same(other.item, attempt.item) &&
      same(other.given, attempt.given),
  );
  return old && say(old.cause, `The same answer as last time. ${old.why}`, { rule_name: old.rule_name || '' });
}

/** The words are right, and only the way of writing them fails. */
function onlyDetails({ slips = [] }, say) {
  if (!slips.length || !slips.every((slip) => KINDS[slip.kind])) return null;
  const [first] = slips;
  const { cause, rule, trick } = KINDS[first.kind];
  const examples = slips.slice(0, 3).map((slip) => `"${slip.wrong}" is "${slip.right}"`);
  return say(
    cause,
    `The words are right. What failed is ${slips.length === 1 ? 'one detail' : `${slips.length} details`} of how you write it: ${examples.join(', ')}.`,
    { rule: rule || first.rule, rule_name: first.rule.replace(/^spelling: .*/, 'spelling'), trick },
  );
}

function mixedUp({ kind, item, mixed }, say) {
  if (!mixed) return null;
  const why =
    kind === 'meaning'
      ? `You chose the meaning of "${mixed.item}", and that is another word.`
      : `You chose "${mixed.item}", and that is "${mixed.meaning}".`;
  return say('mixed-up', why, {
    confidence: 'medium',
    trick: `Say one sentence with "${item}" and one with "${mixed.item}", with two different pictures in your head.`,
  });
}

/** The exercise already explains why that option is wrong. */
const explainedOption = ({ given, reason }, say) =>
  reason ? say('rule', `You chose "${given}", but ${reason.replace(/\.$/, '')}.`, { confidence: 'medium' }) : null;

/** He knew the word. What fails is one sound at the end, and in the exam it is a wrong answer. */
const theLastS = (kind, given, want, say) =>
  say(kind.startsWith('listen') ? 'ear' : 'form', `You had the word. You wrote "${given}", and it is "${want}".`, {
    rule_name: 'singular and plural',
    rule: 'Before you write a noun, decide if it is one or more than one: the -s decides if the answer is right.',
    trick: kind.startsWith('listen')
      ? 'Listen to the small word before it (a, one, some, these) and to the last sound of the noun.'
      : 'Look at the word before the gap: a and one want a singular, some and these want a plural.',
  });

function almostRight({ kind, given, want }, say) {
  const isOneWord = ['gap', 'recall', 'listen', 'listening'].includes(kind) && !/\s/.test(given.trim());
  const [typed, right] = [given, want || ''].map((text) => text.toLowerCase().trim());
  if (isOneWord && changesOnlyItsEnd(typed, right)) return theLastS(kind, given, want, say);
  if (!isOneWord || !isMisspelt(typed, right)) return null;
  return say('spelling', `You had the word. You wrote "${given}", and it is "${want}".`, {
    rule_name: 'spelling',
    trick: KINDS.spelling.trick,
  });
}

/** The order matters: from what is sure to what is only likely. */
const EXPLANATIONS = [notLearntYet, sameAsBefore, onlyDetails, ofTheExam, mixedUp, explainedOption, almostRight];

/**
 * @param {object} attempt  {id, item, given, want, slips: [{kind, rule, wrong, right}], reason, meaning, fails}
 * @param {object[]} before  attempts that already have a diagnosis
 * @returns a diagnosis in the same form as the ones of Gemini, or null if nobody can know it without thinking
 */
export function knownCause(attempt, before, contract) {
  const say = (cause, why, more = {}) => ({
    id: attempt.id,
    cause,
    label: contract.causes[cause],
    confidence: 'high',
    why,
    rule: '',
    rule_name: '',
    trick: '',
    check: null,
    by: 'code',
    ...more,
  });
  for (const explain of EXPLANATIONS) {
    const cause = explain(attempt, say, before);
    if (cause) return cause;
  }
  return null;
}

/** Is it worth asking the detective? Only for what the code does not know, and when it can teach something. */
export function worthAsking(unknown, before) {
  if (unknown.length >= 2) return true;
  return unknown.some((attempt) => before.filter((old) => same(old.item, attempt.item)).length >= 1); // the same item, wrong again
}
