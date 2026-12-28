// What is weakest and the best exercise for it.
import * as Agent from '../../agent/index.js';
import { AREAS_UI, reasonText, TALK_KIND, weakestPart } from '../../core/areas.js';
import { DEFAULT_SPEC } from '../../core/session-spec.js';
import { isStructure } from '../../core/word-state.js';
import { SESSION_SKILLS } from './session-plan.js';
import { startSession } from './session.js';
import { today } from '../../lib/dates.js';
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { localStore } from '../../lib/local-store.js';
import { pickOne } from '../../lib/random.js';
import { capitalize, escapeHtml } from '../../lib/text.js';
import { canSpeak } from '../../services/speech.js';
import { exercisesOf } from '../../store/bank.js';
import { state } from '../../store/state.js';
import { areaOf, nextReading, weakMap, weakTopics } from '../../store/weak-points.js';
import { icon } from '../../ui/icons.js';
import { goHome, openDesk, openReading, openSettings, openSoundsRound, startActivity } from '../../ui/navigation.js';

/** A round with his weak topics and one that he has not seen. */
function trainTopics(area) {
  const isForGrammar = area === 'grammar';
  const { weak, fresh } = weakTopics(area);
  const topics = new Set([...weak, fresh]);
  startActivity('set', {
    title: isForGrammar ? 'Weakest grammar' : 'Weakest words',
    n: 10,
    news: Agent.newOfTen(state.words, today()),
    f: (word) =>
      word.type !== 'concept' &&
      isStructure(word) === isForGrammar &&
      topics.has(word.topic || 'other') &&
      (!isForGrammar || exercisesOf(word).length > 0),
    kinds: isForGrammar ? ['order', 'turn', 'pick', 'why', 'gap', 'verbs', 'use'] : null,
  });
}

/** The best exercise for the weakest part of each area. */
const TRAINING = {
  listening: ({ part }) => startActivity({ numbers: 'numbers', dictation: 'listen' }[part] || 'hear'),
  reading({ minutes }) {
    const text = nextReading({ long: minutes >= 20 }) || pickOne(state.readings);
    if (text) return openReading(text);
    goHome('The texts are not here yet. Try in a minute.', 'fb mid');
  },
  speaking({ part }) {
    if (!state.geminiKey && !state.isDemo) return openSettings();
    startActivity(`talk-${TALK_KIND[part] || 'p2'}`);
  },
  writing({ part, minutes }) {
    if (!state.geminiKey && !state.isDemo) return openSettings();
    if (!state.prompts.task1.length) return goHome('The topics are not here yet. Try in a minute.', 'fb mid');
    if (part === 'task 1') return openDesk('chart');
    openDesk(minutes >= 40 ? 'essay' : 'para');
  },
  sounds({ parts }) {
    const kind = parts.find((part) => state.soundsLab[part.sub]?.length)?.sub;
    if (kind && canSpeak) return openSoundsRound(kind);
    goHome(null, '', 'sounds');
  },
  sentences: () => startActivity('write'),
  words: () => trainTopics('words'),
  grammar: () => trainTopics('grammar'),
};

/** minutes: the time that he has. With a lot, a long text or a full essay. */
export async function trainWeakest(area, minutes = 0) {
  await state.bankReady;
  const measured = areaOf(area);
  return TRAINING[area]({ minutes, parts: measured.parts, part: weakestPart(measured)?.sub });
}

export function weakestList() {
  const areas = weakMap();
  return html`<div class="kinds need">
      ${areas
        .map((area, i) => {
          const parts = area.parts.filter((part) => part.asked).slice(0, 5);
          return html`<details ${i < 1 ? 'open' : ''}>
            <summary>
              <span>${icon(AREAS_UI[area.area][1], 1)}${AREAS_UI[area.area][0]}</span
              ><b>${area.asked ? `${Math.round(area.ready * 100)}%` : '?'}</b
              ><i style="width:${area.asked ? Math.max(2, area.ready * 100) : 0}%"></i>
            </summary>
            <p>${reasonText(area)}. It gets ${Math.max(1, Math.round(area.share * 100))}% of your time.</p>
            ${
              parts.length
                ? html`<ul class="alts">
                    ${parts.map((part) => html`<li><b>${escapeHtml(capitalize(part.sub))}</b>: ${Math.round(part.ready * 100)}% of the way, with ${part.asked} ${part.asked === 1 ? 'answer' : 'answers'}</li>`).join('')}
                  </ul>`
                : ''
            }<button class="wide1" data-m="best:${area.area}">Train it now</button>
          </details>`;
        })
        .join('')}
    </div>
    <details>
      <summary>How is this calculated?</summary>
      <p>100% is your goal: band ${state.goal?.band || 7} in the four skills, and 85% right in words and grammar.</p>
      <p>
        Each answer counts, and it loses half of its weight in ${state.tunedModel?.halfLife || Agent.HALF_LIFE} days.
        What you have not measured, or what you left weeks ago, goes up. The four skills of the exam count more than the
        rest.
      </p>
      <p>
        After you train something, it rests for a day, so one weak point does not take all your week. And two or more of
        each ten questions are new.
      </p>
      <p>
        ${state.tunedModel?.learnt ? `The model has adjusted itself with ${state.tunedModel.answers} of your answers: it guesses your results better than at the start.` : `With ${Agent.ENOUGH} answers that it can compare (now ${state.tunedModel?.answers || 0}), the model starts to adjust itself to your memory.`}
        It is only arithmetic: no AI writes these numbers.
      </p>
    </details>`;
}

export function weakestEvents() {
  app.querySelectorAll('[data-day]').forEach(
    (button) =>
      (button.onclick = () => {
        localStore.set('dayMin', +button.dataset.day);
        const place = scrollY;
        goHome(null, '', 'today');
        scrollTo(0, place);
      }),
  );
  if ($('[data-allweak]')) {
    $('[data-allweak]').onclick = () =>
      startSession({ ...DEFAULT_SPEC, skills: SESSION_SKILLS.map((skill) => skill[0]), min: state.sessionSpec.min });
  }
}
