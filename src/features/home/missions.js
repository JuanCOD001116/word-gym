// The three missions of the day: the first step, what he needs most, and a surprise. The three together open the box.
// They come from the path, so they are the same on every device, and they do not change while he trains.
import { drawOne } from '../../core/draw.js';
import { today } from '../../lib/dates.js';
import { canSpeak } from '../../services/speech.js';
import { state } from '../../store/state.js';
import { failedBefore } from '../../store/selection.js';

const MINUTES = 5;
const FEWEST_FAILED = 5;

/** go: what its button starts. done: the name that the activity leaves when he finishes it. */
const SURPRISES = [
  { go: 'revenge', t: 'Revenge', s: 'Five that beat you before', done: 'Revenge', i: 'flame' },
  {
    go: 'numbers',
    t: 'Numbers at full speed',
    s: 'Prices, dates and names, once',
    done: 'Numbers and names',
    i: 'ear',
  },
  { go: 'listen', t: 'Only your ears', s: 'You hear it and you write it', done: 'Listen and write', i: 'ear' },
  { go: 'write', t: 'The repair shop', s: 'Broken sentences to fix', done: 'Repair shop', i: 'wrench' },
  { go: 'lab', t: 'The grammar lab', s: 'The same idea, said another way', done: 'Grammar lab', i: 'branch' },
  { go: 'new', t: 'Six strangers', s: 'Words that you have never met', done: 'New words', i: 'spark' },
];

const isPossible = ({ go }) => {
  if (['numbers', 'listen'].includes(go)) return canSpeak;
  return go !== 'revenge' || failedBefore().length >= FEWEST_FAILED;
};

const doneNames = () => state.doneByDay[today()] || new Set();

function surpriseOf(steps) {
  const isInPath = ({ go }) => steps.some((step) => step.m === go || (go === 'write' && step.m === 'best:sentences'));
  const possible = SURPRISES.filter((one) => isPossible(one) && !isInPath(one));
  const chosen = drawOne(possible.length ? possible : SURPRISES.slice(-1), `${today()} surprise`);
  return {
    m: chosen.go,
    t: chosen.t,
    s: `${chosen.s}. ${MINUTES} min`,
    i: chosen.i,
    done: [...doneNames()].some((name) => name === chosen.done || name.startsWith(`${chosen.done} `)),
    minutes: MINUTES,
    isSurprise: true,
  };
}

/** The path with its three missions first. steps: in their order, with isWeakest in what he needs most. */
export function withMissions(steps) {
  const [first, ...others] = steps;
  const weakest = others.find((step) => step.isWeakest) || others[0];
  const surprise = surpriseOf(steps);
  const missions = [first, weakest, surprise].filter(Boolean).map((step) => ({ ...step, isMission: true }));
  const isHidden = !surprise.done && !missions.slice(0, -1).some((step) => step.done);
  missions.at(-1).isHidden = isHidden; // he sees it when he has done another one
  return [...missions, ...others.filter((step) => step !== weakest)];
}

export const missionsOf = (steps) => steps.filter((step) => step.isMission);
