// The Sunday exam: one piece of each skill, once a week.
import { bandFromMarks, bandOfSession, roundToHalf } from '../../core/ielts-bands.js';
import { html } from '../../lib/html.js';
import { pickOne } from '../../lib/random.js';
import { SUNDAY_PARTS, sundayExamOf } from '../../store/exam-progress.js';
import { state } from '../../store/state.js';
import { nextListening, nextReading } from '../../store/weak-points.js';
import { icon } from '../../ui/icons.js';
import { kilo } from '../../ui/kilo.js';
import {
  goHome,
  openDesk,
  openListening,
  openReading,
  openSettings,
  openSpeaking,
  startActivity,
} from '../../ui/navigation.js';
import { bandsView } from '../../ui/word-parts.js';

export function sundayTab() {
  const parts = sundayExamOf();
  const done = SUNDAY_PARTS.filter(([part]) => parts[part]).length;
  const now = SUNDAY_PARTS.findIndex(([part]) => !parts[part]);
  const four = ['listening', 'reading', 'writing', 'speaking'].map((skill) => {
    const marks = (skill === 'listening' ? [parts.listening, parts.talk] : [parts[skill]]).filter(Boolean);
    if (!marks.length) return null;
    return skill === 'listening'
      ? bandFromMarks(
          'listening',
          marks.reduce((total, mark) => total + mark.correct, 0),
          marks.reduce((total, mark) => total + mark.total, 0),
        )
      : bandOfSession(marks[0]);
  });
  const all = four.every(Boolean) ? roundToHalf(four.reduce((a, b) => a + b) / 4) : 0;
  return html`<button data-go="exam" class="back1">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7" /></svg>Exam
    </button>
    <h2 style="margin-top:10px">Sunday exam</h2>
    <p>
      ${done === 6 ? 'You finished the exam of this week.' : 'A small mock test, about one hour. No hints. You can stop between the parts and go on later, on any device.'}
    </p>
    ${
      done === 6
        ? html`<div class="end" style="padding-top:0">
              ${kilo(all >= 6.5 ? 'cheer' : 'happy')}
              <h2>${all ? `Around band ${all}` : 'Done'}</h2>
              <p class="soft">An estimate with few questions. What matters is the line of the coming weeks.</p>
            </div>
            ${bandsView(Object.fromEntries(['listening', 'reading', 'writing', 'speaking'].map((skill, i) => [skill, four[i]])))}`
        : ''
    }
    <ol class="path">
      ${SUNDAY_PARTS.map(
        ([part, picture, title, time], j) =>
          html`<li class="${parts[part] ? 'done' : j === now ? 'now' : ''}">
            <span class="dot">${icon(parts[part] ? 'check' : picture)}</span
            ><button data-sun="${part}" ${parts[part] ? 'disabled' : ''}>
              <b>${title}</b
              ><small
                >${parts[part] ? (parts[part].total ? `${parts[part].correct} of ${parts[part].total} right` : `Around band ${parts[part].band}`) : time}</small
              >
            </button>
          </li>`,
      ).join('')}
    </ol>
    ${state.geminiKey || state.isDemo ? '' : '<p class="soft small">Writing and speaking need your Gemini key, in Settings.</p>'}<button
      data-go="progress"
      style="width:100%;text-align:center"
    >
      See my graph
    </button>`;
}

export function sundayPart(part) {
  if (part === 'listening' || part === 'talk') {
    const isMine = (listening) => (part === 'listening' ? listening.part === 1 : listening.part > 1);
    const text = nextListening(isMine) || pickOne(state.listenings.filter(isMine));
    return text
      ? openListening(text, 'sunday')
      : goHome('The listenings are not here yet. Try in a minute.', 'fb mid', 'weekly');
  }
  if (part === 'reading') {
    const text = nextReading() || pickOne(state.readings);
    return text
      ? openReading(text, 'sunday')
      : goHome('The texts are not here yet. Try in a minute.', 'fb mid', 'weekly');
  }
  if (part === 'language') return startActivity('test', 'sunday');
  if (!state.geminiKey && !state.isDemo) {
    openSettings();
    return;
  }
  if (part === 'writing') return openDesk('sunday');
  openSpeaking('sunday');
}
