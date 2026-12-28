// Kilo, the kettlebell, with its gear and its gym.
import { stateOf } from '../core/word-state.js';
import { html } from '../lib/html.js';
import { state } from '../store/state.js';
import { currentLevel } from '../store/streak.js';

export function kiloArt(mood = 'happy', level = currentLevel()) {
  const eye =
    mood === 'sleep'
      ? '<path d="M40 80q6 5 12 0M68 80q6 5 12 0"/>'
      : mood === 'oops'
        ? '<path d="M41 76l9 5-9 5M79 76l-9 5 9 5"/>'
        : html`<g class="blink" fill="#fff" stroke="none"
            ><circle cx="46" cy="80" r="8.500" /><circle cx="74" cy="80" r="8.500" /><g fill="#06211a"
              ><circle cx="${mood === 'think' ? 49 : 47}" cy="${mood === 'think' ? 76 : 81}" r="4.500" /><circle
                cx="${mood === 'think' ? 77 : 73}"
                cy="${mood === 'think' ? 76 : 81}"
                r="4.500" /></g
          ></g>`;
  const mouth =
    {
      cheer: html`<path
        d="M50 ${level >= 6 ? '92h20q-1 10-10 10t-10-10z' : '94h20q-1 13-10 13t-10-13z'}"
        fill="#06211a"
      />`,
      oops: '<path d="M52 101q8-8 16 0"/>',
      think: '<path d="M54 98h11"/>',
      sleep: '<path d="M55 97q5 4 10 0"/>',
    }[mood] || '<path d="M50 95q10 10 20 0"/>';
  return html`<g stroke="#06211a" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round" fill="none"
    >${level >= 20 ? '<path d="M26 62Q0 92 4 126q20-8 36-2h40q16-6 36 2 4-34-22-64z" fill="#7b4fd6" stroke="none"/>' : ''}<path
      d="M37 56C26 8 94 8 83 56"
      stroke="var(--blue)"
      stroke-width="13"
    /><ellipse cx="42" cy="122" rx="12" ry="6" fill="var(--blue)" stroke="none" /><ellipse
      cx="78"
      cy="122"
      rx="12"
      ry="6"
      fill="var(--blue)"
      stroke="none"
    /><path
      d="M60 46c27 0 44 18 44 41S86 122 60 122 16 110 16 87s17-41 44-41z"
      fill="var(--green)"
      stroke="none"
    /><path
      d="M27 72q6-14 19-18"
      stroke="#a9f5d0"
      stroke-width="5"
    />${level >= 6 ? '<path d="M19 104q41 14 82 0" stroke="#7a4a12" stroke-width="10"/><rect x="52" y="104" width="16" height="12" rx="3" fill="var(--gold)" stroke="none"/>' : ''}${eye}${mouth}${level >= 3 ? '<path d="M23 66q37-15 74 0" stroke="#f4f7ff" stroke-width="8"/><path d="M23 66q37-15 74 0" stroke="var(--bad)" stroke-width="2.500"/>' : ''}${level >= 9 && mood !== 'sleep' ? '<path d="M33 73h24v7q-2 9-12 9t-12-9zM63 73h24v7q-2 9-12 9t-12-9z" fill="#0b1416"/><path d="M56 76h8M38 78l6-2" stroke="#9fd6ff"/>' : ''}${level >= 12 ? '<path d="M44 112l10 10 10-10" stroke="var(--blue)" stroke-width="5"/><circle cx="54" cy="123" r="8" fill="var(--gold)" stroke="none"/>' : ''}${level >= 16 ? '<path d="M40 20l-3-20 13 9L60-5l10 14 13-9-3 20z" fill="var(--gold)" stroke="none"/>' : ''}</g
  >`;
}

export const kilo = (mood, level) =>
  html`<svg class="kilo" viewBox="0 0 120 130" role="img" aria-label="Kilo, a kettlebell with a face">
    ${kiloArt(mood, level)}
  </svg>`;

export function scene() {
  const hour = new Date().getHours();
  const day = hour >= 6 && hour < 18;
  const dusk = hour === 5 || hour === 18;
  const mastered = state.words.filter((word) => stateOf(word) === 'mastered').length;
  const shelf = Math.min(12, Math.ceil(mastered / 5) || 0);
  const COLOURS = ['var(--green)', 'var(--blue)', '#c8b3ff', '#ffab9e'];
  const sky = day ? '#2f86b8' : dusk ? '#7a4a6b' : '#0a1830';
  const hills = day ? '#1f6d5a' : dusk ? '#3b2c4d' : '#0f2740';
  return html`<svg class="scene" viewBox="0 0 360 100" aria-hidden="true">
    <g stroke="none">
      <clipPath id="win"><rect x="18" y="16" width="112" height="70" rx="10" /></clipPath>
      <g clip-path="url(#win)">
        <path d="M18 16h112v70H18z" fill="${sky}" />
        ${day ? '<circle cx="100" cy="38" r="11" fill="#ffe08a"/><path d="M34 42q4-10 14-7 5-9 14-2 9-1 9 9z" fill="#e6f5ff" opacity=".85"/>' : dusk ? '<circle cx="92" cy="64" r="14" fill="#ffb27a"/>' : '<circle cx="100" cy="38" r="11" fill="#e8eefc"/><circle cx="105" cy="34" r="9" fill="#0a1830"/><g fill="#cfe0ff"><circle cx="40" cy="32" r="1.500"/><circle cx="62" cy="44" r="1.200"/><circle cx="76" cy="27" r="1.500"/><circle cx="50" cy="55" r="1.200"/></g>'}
        <path d="M18 86V68l22-14 20 16 26-20 44 26v14z" fill="${hills}" />
      </g>
    </g>
    <rect x="18" y="16" width="112" height="70" rx="10" stroke="#35525a" stroke-width="5" />
    <path d="M74 16v70" stroke="#35525a" stroke-width="4" />
    <g stroke="#35525a" stroke-width="5"><path d="M160 90V18M342 90V18M160 50h182M160 86h182" /></g>
    <g stroke="none">
      ${Array.from({ length: 12 }, (_, i) => {
        const left = 172 + (i % 6) * 28;
        const top = i < 6 ? 86 : 50;
        const on = i < shelf;
        const size = 20 + (i % 3) * 3;
        return on
          ? html`<rect
                x="${left}"
                y="${top - size - 2}"
                width="8"
                height="${size}"
                rx="3"
                fill="${COLOURS[i % 4]}"
              /><rect
                x="${left + 10}"
                y="${top - size + 1}"
                width="6"
                height="${size - 6}"
                rx="3"
                fill="${COLOURS[i % 4]}"
                opacity=".65"
              />`
          : html`<rect x="${left}" y="${top - size - 2}" width="16" height="${size}" rx="4" fill="#17333a" />`;
      }).join('')}
    </g>
  </svg>`;
}
