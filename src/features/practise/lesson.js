// Trains one lesson and nothing else: only the spelling, only ship and sheep, only the essays of two views.
import { kindOfText } from '../../core/lesson-kinds.js';
import { pickOne } from '../../lib/random.js';
import { isListeningDone, isReadingDone } from '../../store/exam-progress.js';
import { nextUnasked } from '../../store/prompts.js';
import { state } from '../../store/state.js';
import {
  goHome,
  openDesk,
  openListening,
  openNumbers,
  openReading,
  openSoundsRound,
  startActivity,
} from '../../ui/navigation.js';

const TALKS = { part1: 'talk-p1', cards: 'talk-p2', explain: 'talk-explain' };
/** The kinds of question that belong to each lesson of grammar. */
const DRILLS = { repair: ['verbs', 'fix'], lab: ['turn', 'pick', 'why'] };

/** One that he has not done or, if he has done them all, any of them. */
const nextOf = (texts, isDone) => pickOne(texts.filter((text) => !isDone(text)).slice(0, 3)) || pickOne(texts);

const openPrompt = (desk, list, isOne) => openDesk(desk, nextUnasked(list, state.prompts[list].filter(isOne)));

const drill = (kind) => (topic) =>
  startActivity('set', { title: topic, f: (word) => word.topic === topic, n: 8, news: 3, kinds: DRILLS[kind] });

const OPENERS = {
  numbers: (kind) => openNumbers(kind),
  listening: (part) =>
    openListening(
      nextOf(
        state.listenings.filter((one) => String(one.part) === part),
        isListeningDone,
      ),
    ),
  reading: (kind) =>
    openReading(
      nextOf(
        state.readings.filter((text) => kindOfText(text) === kind),
        isReadingDone,
      ),
    ),
  dictation: () => startActivity('listen'),
  talk: (list) => startActivity(TALKS[list]),
  essay: (type) => openPrompt('essay', 'task2', (prompt) => prompt.type === type),
  chart: (kind) => openPrompt('chart', 'task1', (prompt) => prompt.kind === kind),
  repair: drill('repair'),
  lab: drill('lab'),
  pairs: (group) => openSoundsRound('pairs', group),
  endings: (ending) => openSoundsRound('endings', ending),
  stress: () => openSoundsRound('stress'),
  links: () => openSoundsRound('links'),
  aloud: () => openSoundsRound('aloud'),
};

/** name: as the vault counts it, "numbers name". */
export async function openLesson(name) {
  const [kind, ...rest] = name.split(' ');
  await state.bankReady;
  if (!state.isMaterialHere && !state.isDemo) return goHome('It is not here yet. Try in a minute.', 'fb mid');
  return OPENERS[kind](rest.join(' '));
}
