// The story in his repository: the titles and the boxes arrive with the rest of the material, and each part when he needs it.
import { githubFile } from './github.js';
import { storyNow, partOfChapter } from '../store/rewards.js';
import { state } from '../store/state.js';

const FOLDER = '00-System/story';

const readJson = async (name) => (await githubFile(`${FOLDER}/${name}.json`, { cache: 'no-cache' })).json();

/** The chapters of one part. Raises an error without a connection and without a copy. */
export async function loadPart(part) {
  state.story.parts[part] ??= await readJson(`part-${part}`);
  return state.story.parts[part];
}

export async function loadStory() {
  try {
    const [index, finds] = await Promise.all([readJson('index'), readJson('finds')]);
    Object.assign(state.story, { index, finds });
    const { chapter } = storyNow();
    if (chapter) await loadPart(partOfChapter(chapter.n)); // so it is also here without a connection
  } catch (error) {
    if (error.status !== 404 && !state.isOffline) throw error; // 404: a vault without the story
  }
}
