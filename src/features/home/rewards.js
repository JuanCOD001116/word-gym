// What he has just won, and how near the next thing is: for the end of a round.
import { missionsOf } from './missions.js';
import { isBoxOpenToday, storyNow } from '../../store/rewards.js';
import { state } from '../../store/state.js';

/** Something is open and waiting: { m, t } for the button "Next". */
export function nextReward(steps) {
  const missions = missionsOf(steps);
  if (state.story.finds.length && !isBoxOpenToday() && missions.every((step) => step.done)) {
    return { m: 'box', t: 'open your box' };
  }
  const now = storyNow();
  if (now?.kind === 'chapter' && !now.isReadToday) return { m: 'story', t: `chapter ${now.chapter.n} is open` };
  return null;
}

export function missionsLeft(steps) {
  if (!state.story.finds.length || isBoxOpenToday()) return '';
  const left = missionsOf(steps).filter((step) => !step.done).length;
  if (!left) return 'The three missions are done: your box is open.';
  return left === 1 ? 'One more mission and your box opens.' : `${left} missions left to open your box.`;
}
