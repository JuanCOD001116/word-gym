// The island of the story, drawn here: the cliff, the station and the light. Each part of the story changes something in it.
import { html } from '../lib/html.js';

const STARS = [
  [22, 18],
  [58, 34],
  [96, 14],
  [140, 40],
  [172, 20],
  [214, 32],
  [330, 24],
  [348, 52],
  [40, 58],
  [300, 12],
];

/** What is different in each part: which light turns, who is there, what the sea is like. */
const SCENES = {
  1: { station: true },
  2: { station: true, car: true },
  3: { station: true, girls: true },
  4: { station: true, ferry: true },
  5: { station: true, wreck: true },
  6: { lamp: 'west', cave: true },
  7: { isDark: true, lamp: 'harbour', isStormy: true, ferry: true },
  8: { station: true, ferry: true, girls: true, isDawn: true },
};

const beam = (x, y, colour) =>
  html`<g class="beam" style="transform-origin:${x}px ${y}px">
    <path d="M${x} ${y}L${x - 350} ${y - 38}v88z" fill="${colour}" opacity=".16" />
  </g>`;

const lampAt = (x, y) =>
  html`<circle cx="${x}" cy="${y}" r="13" fill="#ffcb52" opacity=".22" /><circle
      cx="${x}"
      cy="${y}"
      r="4.500"
      fill="#ffcb52"
    />`;

const waves = (isStormy) => {
  const height = isStormy ? 11 : 4;
  const row = (y, colour) =>
    html`<path
      d="M0 ${y}${Array.from({ length: 9 }, () => `q10-${height} 20 0t20 0`).join('')}V120H0z"
      fill="${colour}"
    />`;
  return row(92, '#103246') + row(102, '#0d293a');
};

const FIGURES = html`<g fill="#e9f5f1"
  ><circle cx="233" cy="49" r="2.600" /><path d="M230 62v-7q3-4 6 0v7z" /><circle cx="242" cy="53" r="2" /><path
    d="M240 62v-5q2-3 4 0v5z"
/></g>`;

const FERRY = html`<g
  ><path d="M52 88h40l-6 9H60z" fill="#e0604f" /><path d="M62 80h20v8H62z" fill="#f3f7f6" /><path
    d="M74 73h5v7h-5z"
    fill="#e0604f"
/></g>`;

const starsAndRain = ({ isStormy, isDawn }) => {
  if (isStormy) {
    const drops = Array.from({ length: 26 }, (_, i) => html`<path d="M${(i * 47) % 360} ${(i * 29) % 90}l-5 14" />`);
    return html`<g stroke="#8fa9ab" opacity=".35">${drops.join('')}</g>`;
  }
  if (isDawn) return '';
  const stars = STARS.map(([x, y], i) => html`<circle cx="${x}" cy="${y}" r="${i % 3 ? 1 : 1.5}" />`);
  return html`<g fill="#cfe0ff" opacity=".8">${stars.join('')}</g>`;
};

const WRECK =
  '<path d="M96 90l26-9 8 11z" fill="#0b1a24"/><path d="M112 84l-4-22" stroke="#0b1a24" stroke-width="2.500"/>';
const CAVE =
  '<path d="M190 104q8-16 18 0v16h-18z" fill="#050b0d"/><path d="M193 106q6-11 12 0v14h-12z" fill="#ffcb52" opacity=".25"/>';
const CAR = '<path d="M212 61v-5h4l3-4h8l3 4h4v5z" fill="#0b1416"/>';

const onTheCliff = ({ girls, car, lamp }) =>
  [girls && FIGURES, car && CAR, lamp === 'west' && lampAt(206, 56), lamp === 'harbour' && lampAt(300, 57)]
    .filter(Boolean)
    .join('');

const cliff = ({ cave, station, isDark }) =>
  html`<path d="M168 120l10-34 14-8 8-16h100l14-10h46v68z" fill="#132a2c" /><path
      d="M200 62h100l14-10h46v5h-44l-14 10H198z"
      fill="#1f4a41"
    />${cave ? CAVE : ''}<path d="M258 62V46l14-9 14 9v16z" fill="#28454b" /><path
      d="M255 47l17-12 17 12z"
      fill="#3b626a"
    /><path d="M268 50h8v7h-8z" fill="${station && !isDark ? '#ffcb52' : '#16282c'}" />`;

const lighthouse = (isDark) =>
  html`<path d="M311 52l3-16h8l3 16z" fill="#dfe9e8" /><path d="M312.500 45h11l.8 4h-12.600z" fill="#e0604f" /><path
      d="M313 29h10v7h-10z"
      fill="${isDark ? '#1c2e32' : '#fff3cf'}"
    /><path d="M312 29l6-5 6 5z" fill="#3b626a" />`;

const skyOf = ({ isDawn, isStormy }) => {
  if (isDawn) return ['#2b4a6b', '#c98a6b'];
  return isStormy ? ['#0c1418', '#1b2a30'] : ['#0a1830', '#17395a'];
};

export function storyArt(part = 1, className = 'isle') {
  const scene = SCENES[part] || SCENES[1];
  const { isDark, isStormy, isDawn, ferry, wreck } = scene;
  const [top, bottom] = skyOf(scene);
  return html`<svg class="${className}" viewBox="0 0 360 120" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="sky${part}" x2="0" y2="1">
        <stop stop-color="${top}" />
        <stop offset="1" stop-color="${bottom}" />
      </linearGradient>
    </defs>
    <path d="M0 0h360v120H0z" fill="url(#sky${part})" />
    ${starsAndRain(scene)}${isDark ? '' : beam(318, 33, isDawn ? '#fff3cf' : '#fff')}
    ${wreck ? WRECK : ''}${ferry ? FERRY : ''}${waves(isStormy)}${cliff(scene)}${lighthouse(isDark)}
    ${onTheCliff(scene)}
  </svg>`;
}

/** The chest. isOpen: with its lid up and the light inside. */
export const chestArt = (isOpen, isGold) => {
  const [body, edge] = isGold ? ['#a9761b', '#ffcb52'] : ['#235c8a', '#62bbff'];
  return html`<svg class="chest ${isOpen ? 'open' : ''}" viewBox="0 0 120 100" aria-hidden="true">
    ${isOpen ? '<path class="glow" d="M22 48L6 4h108L98 48z" fill="#ffcb52" opacity=".28"/>' : ''}
    <path d="M18 48h84v36a6 6 0 0 1-6 6H24a6 6 0 0 1-6-6z" fill="${body}" />
    <path d="M18 56h84" stroke="${edge}" stroke-width="4" />
    <path d="M34 48v42M86 48v42" stroke="${edge}" stroke-width="5" />
    <g class="lid">
      <path d="M18 48V38a20 20 0 0 1 20-20h44a20 20 0 0 1 20 20v10z" fill="${body}" />
      <path d="M34 48V19M86 48V19M18 46h84" stroke="${edge}" stroke-width="5" />
    </g>
    <rect x="52" y="42" width="16" height="18" rx="4" fill="${edge}" />
    <path d="M60 48v6" stroke="#0b1416" stroke-width="3.500" stroke-linecap="round" />
  </svg>`;
};
