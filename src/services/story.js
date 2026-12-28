// The chapters of the story. The titles and the boxes arrive with the rest of the material, in services/memory.js.
import { noteError } from './error-log.js';
import { copyFirst } from './github.js';
import { partOfChapter, storyNow } from '../store/rewards.js';
import { state } from '../store/state.js';

/** The chapters of one part. Raises an error without a connection and without a copy. */
export async function loadPart(part) {
  state.story.parts[part] ??= await (await copyFirst(`00-System/story/part-${part}.json`)).json();
  return state.story.parts[part];
}

/** The next chapter is on the device before he opens it, so he can read it without a connection. */
export function keepNextPart() {
  const chapter = storyNow()?.chapter;
  if (chapter && !state.isDemo) loadPart(partOfChapter(chapter.n)).catch(noteError);
}
