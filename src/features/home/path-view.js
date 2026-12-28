// The path of today on the screen: the three missions, the chapter, the box, and more if he has time.
import { DAILY_ANSWERS, DAILY_MINUTES } from '../../core/leveling.js';
import { missionsOf } from './missions.js';
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { findOfToday, isBoxOpenToday, storyNow } from '../../store/rewards.js';
import { state } from '../../store/state.js';
import { streak } from '../../store/streak.js';
import { icon } from '../../ui/icons.js';

/** picture, title, text, and what it does. look: "done", "now", "gift" (it is open), "shut" (not yet) or nothing. */
const nodeView = ({ picture, title, text, action, look = '' }) =>
  html`<li class="${look}">
    <span class="dot">${icon(look === 'done' ? 'check' : picture)}</span
    ><button ${action}><b>${escapeHtml(title)}</b><small>${escapeHtml(text)}</small></button>
  </li>`;

const stepView = (step, isNow) => {
  if (step.isHidden) {
    return nodeView({
      picture: 'ask',
      title: 'A surprise',
      text: 'Finish one of the others to see it, or press to go in without looking',
      action: `data-m="${step.m}"`,
      look: isNow ? 'now' : '',
    });
  }
  return nodeView({
    picture: step.i,
    title: step.t,
    text: step.done ? 'Done. You can repeat it.' : step.s,
    action: `data-m="${step.m}"`,
    look: step.done ? 'done' : isNow ? 'now' : '',
  });
};

/** What is left for today to count, with the shortest way. */
function leftToday() {
  const { answers, minutes } = streak();
  const left = Math.max(1, DAILY_ANSWERS - answers);
  return `${left} more ${left === 1 ? 'answer' : 'answers'}, or ${Math.max(1, DAILY_MINUTES - minutes)} minutes`;
}

function storyNode() {
  const now = storyNow();
  if (!now) return '';
  const base = { picture: 'tower', action: 'data-m="story"' };
  if (now.kind === 'lock') {
    return nodeView({
      ...base,
      picture: 'lock',
      title: `The lock of part ${now.part.part}`,
      text: 'Five of your own mistakes keep the story closed',
      look: 'gift',
    });
  }
  if (now.kind === 'end') {
    return nodeView({ ...base, title: state.story.index.title, text: 'You have read it all', look: 'done' });
  }
  const { n, title } = now.chapter;
  if (now.kind === 'chapter') {
    return nodeView({ ...base, title: `Chapter ${n}: ${title}`, text: 'It is open. 3 min', look: 'gift' });
  }
  const text = streak().isDoneToday ? 'It opens tomorrow, when the day counts' : `It opens with ${leftToday()}`;
  return nodeView({ ...base, picture: 'lock', title: `Chapter ${n}: ${title}`, text, look: 'shut' });
}

function boxNode(missions) {
  if (!state.story.finds.length) return '';
  const done = missions.filter((step) => step.done).length;
  const base = { picture: 'box', action: 'data-m="box"' };
  if (isBoxOpenToday()) {
    const find = findOfToday();
    return nodeView({ ...base, title: 'Your box of today', text: find?.text || find?.title || 'Open', look: 'done' });
  }
  if (done === missions.length) {
    return nodeView({ ...base, title: 'Open your box', text: 'The three missions are done', look: 'gift' });
  }
  const text = `It opens with the three missions. ${done} of ${missions.length} done`;
  return nodeView({ ...base, title: "Today's box", text, look: 'shut' });
}

/** The missions come from everything that he has done. Showing them before it is here would change them in front of him. */
const waitingView = () =>
  html`<p class="soft" role="status">Choosing your missions…</p>
    <ol class="path missions" aria-hidden="true">
      ${'<li class="wait"><span class="dot"></span><div></div></li>'.repeat(3)}
    </ol>`;

export function pathView(steps) {
  if (!state.isMaterialHere) return waitingView();
  const missions = missionsOf(steps);
  const more = steps.filter((step) => !step.isMission);
  const now = steps.find((step) => !step.done);
  const draw = (list) => list.map((step) => stepView(step, step === now)).join('');
  return html`<ol class="path missions">
      ${draw(missions)}${storyNode()}${boxNode(missions)}
    </ol>
    ${
      more.length
        ? html`<h2>If you have more time</h2>
            <ol class="path">
              ${draw(more)}
            </ol>`
        : ''
    }
    <p class="soft small">
      It starts with what you need most. <button class="link" data-go="progress">See why</button>
    </p>`;
}
