// The sounds that he practises now: first the ones that he has not heard, and then the ones that he failed.
import { kindOfEnding, pairGroups } from '../core/lesson-kinds.js';
import { shortId } from '../lib/text.js';
import { freshFirst, noteSeen } from './seen.js';
import { state } from './state.js';

/** The vault makes the same id (services/sections.py). */
const idOf = (sound) =>
  shortId(sound.p || sound.w || sound.pair?.join('|') || [sound.s].flat().join('') || `${sound.a}|${sound.b}`);

/** only: one difference ("ship-sheep") or one ending ("t"). */
export function nextSounds(kind, count, only) {
  const all = state.soundsLab[kind];
  const chosen = !only
    ? all
    : kind === 'pairs'
      ? pairGroups(all)[only]
      : all.filter((one) => kindOfEnding(one) === only);
  return freshFirst(chosen || all, kind, idOf).slice(0, count);
}

export const markSound = (kind, sound, isRight) => noteSeen(idOf(sound), kind, isRight ? 'right' : 'wrong');
