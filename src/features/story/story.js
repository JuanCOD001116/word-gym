// The button of the story: it opens what he can do now, a chapter or a lock, or the page with everything.
import { openLock } from './lock.js';
import { storyNow } from '../../store/rewards.js';
import { goHome, openChapter } from '../../ui/navigation.js';

export function openStory() {
  const now = storyNow();
  if (now?.kind === 'chapter') return openChapter(now.chapter.n);
  if (now?.kind === 'lock') return openLock(now.part);
  scrollTo(0, 0);
  goHome(null, '', 'story');
}
