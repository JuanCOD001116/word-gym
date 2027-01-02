// The tab Progress: level, streak, what to train next, skills and words.
import { formatKilos, GEAR, kilosForLevel } from '../../core/leveling.js';
import { DAYS_FOR_A_SHIELD, MOST_SHIELDS } from '../../core/shields.js';
import { feedbackLink } from '../feedback/feedback.js';
import { weakestList } from '../practise/weakest.js';
import { thenAndNow } from '../story/then-and-now.js';
import { modelCard } from './model-card.js';
import { goalView } from './goal-view.js';
import { skillsView } from './skills-graph.js';
import { addDays, today } from '../../lib/dates.js';
import { html } from '../../lib/html.js';
import { countMistakes } from '../../store/mistakes.js';
import { state } from '../../store/state.js';
import { dayCounts } from '../../store/streak.js';
import { icon } from '../../ui/icons.js';
import { kilo, scene } from '../../ui/kilo.js';

/** The shields save the streak on a day without study. He wins them, and he sees it when he comes back. */
function shieldText({ shields, towards }) {
  const has = `${shields} of ${MOST_SHIELDS} shields. `;
  if (shields === MOST_SHIELDS) return `${has}That is the most that you can have.`;
  const left = DAYS_FOR_A_SHIELD - towards;
  return `${has}${left} more ${left === 1 ? 'day' : 'days'} of study and you win ${shields ? 'the other' : 'one'}. Each one takes the hit of a day without study.`;
}

export function progressTab({ mastered, improving, weak, streak, kilos, level }) {
  const days = new Set([
    ...state.words.flatMap((word) => word.history.map((entry) => entry[0])),
    ...Object.keys(state.workByDay),
  ]);
  const { mistakes } = countMistakes();
  const from = kilosForLevel(level);
  const to = kilosForLevel(level + 1);
  const nextGear = GEAR.find(([needed]) => needed > level);
  return html`<section class="hero">
      ${scene()}${kilo('cheer')}
      <div class="talk">
        <b>Level ${level}</b
        ><span>${formatKilos(kilos)} lifted. ${formatKilos(to - kilos)} to level ${level + 1}.</span>
        <div class="meter"><i style="width:${((kilos - from) / (to - from)) * 100}%"></i></div>
      </div>
    </section>
    <p class="soft small">
      Each right answer lifts 10 kg, and a wrong one 5, here and with your tutor. Each minute of speaking or writing
      lifts 10. Every five words you master put a new weight on the rack.
    </p>
    <section class="streak ${streak.isDoneToday ? 'lit' : ''}">
      ${icon('flame')}
      <div>
        <b>${streak.days} ${streak.days === 1 ? 'day' : 'days'} in a row</b
        ><span
          >${streak.isDoneToday ? 'Today counts. See you tomorrow.' : `${streak.days ? 'Keep it alive today' : 'Start it today'}: finish any activity, or study 15 minutes with your tutor.`}</span
        >
      </div>
    </section>
    <div class="week" role="img" aria-label="Your last 7 days">
      ${Array.from({ length: 7 }, (_, i) => {
        const day = addDays(today(), i - 6);
        const ok = dayCounts(day);
        return html`<span
          >${new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'narrow' })}<i
            class="${ok ? 'on' : streak.covered.includes(day) ? 'saved1' : days.has(day) ? 'half' : ''} ${i === 6 ? 't' : ''}"
            >${ok ? '✓' : ''}</i
          ></span
        >`;
      }).join('')}
    </div>
    <p class="soft small shields">
      ${Array.from({ length: MOST_SHIELDS }, (_, i) => html`<i class="${i < streak.shields ? 'got' : ''}">${icon('shield')}</i>`).join('')}<span
        >${shieldText(streak)}</span
      >
    </p>
    ${goalView()}
    <h2>What to train next</h2>
    <p class="soft small">The most urgent is first.</p>
    ${weakestList()} ${feedbackLink()}
    <h2>Your four skills</h2>
    ${skillsView()}
    <button class="tutor1" data-go="mistakes">
      ${icon('wrench', 1)}<span
        ><b>Your mistakes, counted</b
        ><small>${mistakes ? `${mistakes} in the last 7 days. See each kind` : 'None in the last 7 days'}</small></span
      >
    </button>
    ${modelCard()}${thenAndNow()}
    <h2>Your words</h2>
    <div class="nums">
      <div><b>${mastered}</b>mastered</div>
      <div><b>${improving}</b>getting there</div>
      <div><b>${weak}</b>hard</div>
    </div>
    <h2>Kilo's gear</h2>
    <ul class="gear">
      ${GEAR.map(([needed, label]) => html`<li class="${level >= needed ? 'got' : ''}">${kilo('happy', needed)}<b>${label}</b>${level >= needed ? 'Won' : `Level ${needed}`}</li>`).join('')}
    </ul>
    ${nextGear ? '' : '<p class="soft">Kilo has everything. You did that.</p>'}`;
}
