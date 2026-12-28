// The top of the page: the barbell, the status line and the dots.
import { $ } from '../lib/dom.js';
import { html } from '../lib/html.js';
import { state } from '../store/state.js';
import { kiloArt } from './kilo.js';

export function dropPlates() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  for (let i = 0; i < 34; i++) {
    const bit = document.createElement('i');
    bit.className = 'bit';
    bit.style.cssText = `left:${Math.random() * 100}vw;--x:${Math.random() * 120 - 60}px;border-color:var(--${['green', 'blue', 'gold'][i % 3]});animation-duration:${1.6 + Math.random() * 1.6}s;animation-delay:${Math.random() * 0.5}s`;
    bit.onanimationend = () => bit.remove();
    document.body.append(bit);
  }
}

export function drawBar(all = 10, fresh = false, face) {
  const col = { right: 'var(--green)', unsure: 'var(--blue)', wrong: 'var(--raise)', wait: 'none' };
  const last = state.plates.at(-1);
  const middle = 52;
  const step = Math.min(24, 190 / Math.max(1, Math.ceil(state.plates.length / 2)));
  let row = 0;
  let art = html`<path d="M30 ${middle}h580" stroke="#8fa9ab" stroke-width="8" /><path
      d="M258 ${middle - 12}v24M382 ${middle - 12}v24"
      stroke="#8fa9ab"
      stroke-width="9"
    />`;
  state.plates.forEach((plate, i) => {
    row = plate === 'right' ? row + 1 : 0;
    const pair = i >> 1;
    const side = i % 2 ? 1 : -1;
    const height = plate === 'right' ? 92 - pair * 4 : plate === 'unsure' ? 66 - pair * 3 : 34;
    const width = Math.min(18, step - 4);
    const left = side > 0 ? 394 + pair * step : 246 - pair * step - width;
    art += html`<rect
      class="${fresh && i === state.plates.length - 1 ? 'new' : ''}"
      x="${left}"
      y="${middle - height / 2}"
      width="${width}"
      height="${height}"
      rx="5"
      fill="${plate === 'right' && row >= 3 ? 'var(--gold)' : col[plate]}"
      stroke="${plate === 'wait' || plate === 'wrong' ? 'var(--soft)' : 'none'}"
      stroke-width="2"
    />`;
  });
  const mood = face || (fresh ? (last === 'right' ? 'cheer' : last === 'wrong' ? 'oops' : 'think') : 'happy');
  $('#bar').innerHTML = html`<g class="${fresh && last === 'right' ? 'lift' : ''}"
      >${art}<path
        d="M284 142C262 118 268 84 284 58M356 142c22-24 16-58 0-84"
        stroke="var(--green)"
        stroke-width="13"
        fill="none" /><circle cx="285" cy="54" r="10" fill="var(--green)" stroke="none" /><circle
        cx="355"
        cy="54"
        r="10"
        fill="var(--green)"
        stroke="none" /></g
    ><g transform="translate(260 72) scale(1)">${kiloArt(mood)}</g>`;
  $('#bar').setAttribute(
    'aria-label',
    `Kilo lifts a barbell with ${state.plates.filter((result) => result === 'right').length} big plates out of ${all}`,
  );
}

export const setStatus = (text) => ($('#say').textContent = text);

export const drawProgressDots = (total, i) =>
  ($('#seg').innerHTML = Array.from(
    { length: total },
    (_, pair) => html`<i class="${pair < i ? 'right' : pair === i ? 'now' : ''}"></i>`,
  ).join(''));
