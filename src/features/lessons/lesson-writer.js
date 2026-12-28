// Asks Gemini to explain a word or a sentence, and a second reading takes away what is not sure.
import { fullSentence, GAP, gapOf } from '../../core/exercises.js';
import { ITEM_TYPES, LESSON_SCHEMA } from '../../core/schemas.js';
import { CEFR, isGrammar } from '../../core/word-state.js';
import { SAMPLE_LESSON } from '../../demo/samples.js';
import { BOOLEAN, INTEGER, listOfObjects, TEXT } from '../../lib/gemini-schema.js';
import { countWords, lower, normalize, tidy } from '../../lib/text.js';
import { askGemini } from '../../services/coach-team.js';
import { badAnswer, sampleAnswer } from '../../services/examiner.js';
import { state } from '../../store/state.js';
import { sortSimilar } from '../../ui/word-parts.js';

const MAX_PIECES = 3;
const MAX_MISTAKES = 3;

const clean = (value) => tidy(String(value ?? ''));
const levelOf = (value) => (CEFR.includes(value) ? value : 'B2');

/** An example is an exercise too: the item goes between {}. Null if it is not a complete sentence. */
function readExample({ s: raw, level }, word) {
  const sentence = clean(raw);
  const parts = sentence.match(/^([^{}]*)\{([^{}|/]+)\}([^{}]*)$/);
  if (!parts || /[|[\]]/.test(sentence)) return null;
  const whole = parts.slice(1).join('');
  const words = countWords(whole);
  if (words < 4 || words > 30 || !/^[^a-z].*[.?!"']$/.test(whole)) return null;
  const gap = isGrammar(word) ? null : gapOf({ ...word, example: whole });
  return {
    k: 's',
    l: Math.min(4, Math.max(1, level | 0)),
    s: gap ? `${gap.before}{${gap.answer}}${gap.after}` : sentence,
    by: 'gemini',
  };
}

const readSimilar = (similar, item) =>
  (similar || [])
    .map(({ word, cefr, same, gap, note }) => ({
      answer: clean(word),
      cefr: levelOf(cefr),
      same: !!same,
      gap: clean(gap),
      note: clean(note),
    }))
    .filter((other) => other.answer && other.note && normalize(other.answer) !== normalize(item));

const readMistakes = (mistakes) =>
  (mistakes || [])
    .map(({ wrong, right, why }) => [clean(wrong), clean(right), clean(why)])
    .filter((mistake) => mistake.every(Boolean) && mistake[0] !== mistake[1])
    .slice(0, MAX_MISTAKES);

/** A word or a structure that is worth keeping, ready for his memory. Null if something important is missing. */
function readPiece(raw) {
  const item = clean(raw.item).replace(/[.,;:!]+$/, '');
  const meaning = clean(raw.meaning);
  if (!item || !meaning || /[{}|]/.test(item)) return null;
  const word = {
    project: 'english',
    item,
    type: ITEM_TYPES.includes(raw.type) ? raw.type : 'word',
    meaning,
    topic: lower(clean(raw.topic)).slice(0, 60) || 'everyday conversation',
    cefr: levelOf(raw.cefr),
    watch_out: clean(raw.watch_out),
    parts: clean(raw.parts),
    collocations: clean(raw.collocations),
  };
  const examples = (raw.examples || []).map((example) => readExample(example, word)).filter(Boolean);
  if (!examples.length) return null;
  word.example = fullSentence(examples[0]);
  return {
    r: word,
    ex: examples,
    sim: readSimilar(raw.similar, item),
    form: clean(raw.form),
    use: clean(raw.use),
    slips: readMistakes(raw.mistakes),
  };
}

/** Checks what Gemini wrote and turns it into words and exercises of the app. */
function readLesson(raw, text) {
  const lesson = {
    said: text,
    kind: raw.kind,
    clean: clean(raw.clean) || text,
    fixed: clean(raw.fixed),
    idea: clean(raw.idea),
    tone: lower(clean(raw.tone)),
    when: clean(raw.when),
    skeleton: clean(raw.skeleton),
    pieces: (raw.pieces || []).slice(0, MAX_PIECES).map(readPiece).filter(Boolean),
  };
  if (!lesson.idea) throw badAnswer();
  if (lesson.kind !== 'sentence' && lesson.pieces.length) {
    lesson.pieces.length = 1;
    lesson.clean = lesson.pieces[0].r.item;
  }
  return lesson;
}

/** What the second reader has to look at: [the thing, its kind, how it is written]. */
const claimsOf = (lesson) =>
  lesson.pieces.flatMap(({ r: word, ex: examples, sim, slips }) => [
    ...slips.map((slip) => [slip, 'MISTAKE', `wrong: "${slip[0]}" right: "${slip[1]}"`]),
    ...sim
      .filter((other) => other.same)
      .map((other) => {
        const swapped = other.gap ? examples[0].s.replace(GAP, () => other.gap) : other.answer;
        return [other, 'SWAP', `"${word.example}" becomes "${swapped}"`];
      }),
    ...examples.map((example) => [
      example,
      'EXAMPLE',
      `target: "${word.item}" (${word.meaning}). "${fullSentence(example)}"`,
    ]),
  ]);

function removeDoubtful(lesson, doubtful) {
  for (const piece of lesson.pieces) {
    piece.slips = piece.slips.filter((slip) => !doubtful.has(slip));
    for (const other of piece.sim) if (doubtful.has(other)) other.same = false;
    const good = piece.ex.filter((example) => !doubtful.has(example));
    if (!good.length) continue; // at least one example stays
    piece.ex = good;
    piece.r.example = fullSentence(good[0]);
  }
}

/** A second reading: what is not surely right does not reach him. */
async function reviewLesson(lesson) {
  const claims = claimsOf(lesson);
  const rules = state.teacherRules['explain-check'];
  if (!claims.length || !rules) return;
  try {
    const verdicts = await askGemini(
      'reviewer',
      rules,
      claims.map(([, kind, text], i) => `${i + 1}. ${kind}: ${text}`).join('\n'),
      listOfObjects({ n: INTEGER, why: TEXT, ok: BOOLEAN }),
      { ms: 24000 },
    );
    const refused = verdicts.filter((verdict) => verdict.ok === false);
    removeDoubtful(lesson, new Set(refused.map((verdict) => claims[verdict.n - 1]?.[0])));
  } catch {
    lesson.alone = true; // the screen says that nobody has checked it
  }
}

/** known: the word, if he already has it. Then only that meaning is explained. */
export async function explainItem(text, known) {
  if (state.isDemo) return sampleAnswer(sortSimilar(readLesson(SAMPLE_LESSON, text)));
  const onlyThis = known
    ? `\nHe already has it in his notes with this meaning: "${known.meaning}". Explain exactly that meaning, as a ${known.type}, and use this same item: "${known.item}".`
    : '';
  const raw = await askGemini(
    'teacher',
    state.teacherRules.explain,
    `HIS TEXT: ${JSON.stringify(text.slice(0, 300))}${onlyThis}`,
    LESSON_SCHEMA,
    { temperature: 0.2, ms: 45000 },
  );
  const lesson = readLesson(raw, text);
  await reviewLesson(lesson);
  return sortSimilar(lesson);
}
