// The story, the locks and the boxes: what is open, what is not, and what he has.
// Nothing new is saved for this: each chapter, lock and box is a line of his sessions, so it is the same on every device.
import { drawFind } from '../core/draw.js';
import { today } from '../lib/dates.js';
import { state } from './state.js';
import { dayCounts } from './streak.js';

const CHAPTERS_IN_A_PART = 5;

const everythingDone = () => Object.values(state.doneByDay).flatMap((names) => [...names]);

/** The numbers or the names after a word: "Story 3" → "3". */
const doneAfter = (word, names = everythingDone()) =>
  new Set(names.map((name) => name.match(new RegExp(`^(?:${word}) (\\S+)$`))?.[1]).filter(Boolean));

export const chaptersRead = () => doneAfter('Story');
export const locksOpen = () => doneAfter('Lock');
export const findsOwned = () => doneAfter('Box|Chest');

const isDoneToday = (word) => doneAfter(word, [...(state.doneByDay[today()] || [])]).size > 0;

export const allChapters = () => state.story.index?.parts.flatMap((part) => part.chapters) || [];
export const partOfChapter = (n) => Math.ceil(n / CHAPTERS_IN_A_PART);
export const partInfo = (number) => state.story.index.parts.find(({ part }) => part === number);

/** Each day that counts since the story began opens one chapter. */
const chaptersOpen = () => {
  const { from } = state.story.index;
  return Object.keys(state.workByDay).filter((day) => day >= from && dayCounts(day)).length;
};

/**
 * What comes now in the story, or null if there is no story here.
 * kind: "chapter" (he can read it), "wait" (it opens when a day counts), "lock" (five mistakes close it) or "end".
 */
export function storyNow() {
  const chapters = allChapters();
  if (!chapters.length) return null;
  const read = chaptersRead();
  const chapter = chapters.find(({ n }) => !read.has(String(n)));
  const before = chapter ? partOfChapter(chapter.n) - 1 : state.story.index.parts.length;
  const isFirstOfPart = !chapter || chapter.n % CHAPTERS_IN_A_PART === 1;
  if (before && isFirstOfPart && !locksOpen().has(String(before))) return { kind: 'lock', part: partInfo(before) };
  if (!chapter) return { kind: 'end' };
  return { kind: chapter.n <= chaptersOpen() ? 'chapter' : 'wait', chapter, isReadToday: isDoneToday('Story') };
}

export const isBoxOpenToday = () => isDoneToday('Box');

/** Today's box has the same thing on all his devices. */
export const todaysFind = () => drawFind(state.story.finds, findsOwned(), today());
export const findOfLock = (part) => drawFind(state.story.finds, findsOwned(), `lock ${part}`, 'chest');

export const findById = (id) => state.story.finds.find((find) => find.id === id);

/** What came out of the box of today, to see it again. */
export const findOfToday = () => findById([...doneAfter('Box', [...(state.doneByDay[today()] || [])])][0]);
