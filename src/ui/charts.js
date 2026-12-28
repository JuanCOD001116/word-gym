// The drawings of Task 1: lines, bars, a process and two maps.
import { html } from '../lib/html.js';
import { escapeHtml } from '../lib/text.js';
import { mapDrawing } from './ielts-questions-view.js';

// Three colours that a colour-blind person can tell apart on this dark background.
const COLOURS = ['#4a90e2', '#c98500', '#d55181'];
const STEPS = [1, 2, 5, 10, 20, 25, 50];
const MAX_LINES = 5;
const WIDTH = 340;
const HEIGHT = 210;
const LEFT = 34;
const RIGHT = 8;
const TOP = 10;

const figure = (title, content) =>
  html`<figure class="chart">
    <figcaption>${escapeHtml(title)}</figcaption>
    ${content}
  </figure>`;

const label = (x, y, text) => html`<text x="${x}" y="${y}" text-anchor="middle">${escapeHtml(text)}</text>`;

/** A long name goes in two lines. */
function splitName(name) {
  const words = name.split(' ');
  if (words.length < 2 || name.length <= 9) return [name];
  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(' '), words.slice(half).join(' ')];
}

/** Where each value goes, with round numbers in the axis. */
function scaleOf(values, bottom) {
  const top = Math.max(...values);
  const step = STEPS.find((size) => top / size <= MAX_LINES) || 100;
  const max = Math.ceil(top / step) * step;
  const y = (value) => TOP + (HEIGHT - TOP - bottom) * (1 - value / max);
  return { y, marks: Array.from({ length: max / step + 1 }, (_, i) => i * step) };
}

const gridView = ({ y: heightOf, marks }) =>
  marks
    .map(
      (mark) =>
        html`<path d="M${LEFT} ${heightOf(mark)}H${WIDTH - RIGHT}" stroke="var(--line)" stroke-width="1" /><text
            x="${LEFT - 6}"
            y="${heightOf(mark) + 4}"
            text-anchor="end"
            >${mark}</text
          >`,
    )
    .join('');

function linesView({ x: names, y: series }, { y: heightOf }) {
  const placeOf = (i) => LEFT + 8 + (i * (WIDTH - LEFT - RIGHT - 16)) / (names.length - 1);
  const line = ([name, values], j) => {
    const path = values.map((value, i) => `${i ? 'L' : 'M'}${placeOf(i)} ${heightOf(value)}`).join('');
    const dots = values.map(
      (value, i) =>
        html`<circle
          cx="${placeOf(i)}"
          cy="${heightOf(value)}"
          r="4"
          fill="${COLOURS[j]}"
          stroke="var(--card)"
          stroke-width="2"
          ><title>${escapeHtml(name)}, ${escapeHtml(names[i])}: ${value}</title></circle
        >`,
    );
    return html`<path d="${path}" stroke="${COLOURS[j]}" stroke-width="2.5" fill="none" />${dots.join('')}`;
  };
  return (
    names.map((name, i) => label(placeOf(i), HEIGHT - 8, name)).join('') + Object.entries(series).map(line).join('')
  );
}

function barsView({ x: names, y: series }, { y: heightOf }, bottom) {
  const all = Object.entries(series);
  const groupWidth = (WIDTH - LEFT - RIGHT) / names.length;
  const width = Math.min(20, (groupWidth - 12) / all.length);
  const group = (name, i) => {
    const centre = LEFT + groupWidth * i + groupWidth / 2;
    const names = splitName(name).map((part, row) => label(centre, HEIGHT - bottom + 16 + row * 13, part));
    const bars = all.map(([key, values], j) => {
      const left = centre - (width * all.length) / 2 + j * width + 1;
      return html`<path
        d="M${left} ${heightOf(0)}V${heightOf(values[i]) + 3}q0-3 3-3h${width - 8}q3 0 3 3V${heightOf(0)}z"
        fill="${COLOURS[j]}"
        stroke="none"
        ><title>${escapeHtml(name)}, ${escapeHtml(key)}: ${values[i]}</title></path
      >`;
    });
    return names.join('') + bars.join('');
  };
  return names.map(group).join('');
}

const cells = (tag, values) => values.map((value) => `<${tag}>${escapeHtml(value)}</${tag}>`).join('');

/** The same figures in a table, for who prefers to read them. */
const tableView = ({ x: names, y: series }) =>
  html`<details>
    <summary>See the figures</summary>
    <table>
      <tr>
        <th></th>
        ${cells('th', names)}
      </tr>
      ${Object.entries(series)
        .map(
          ([name, values]) =>
            html`<tr>
              ${cells('th', [name])}${cells('td', values)}
            </tr>`,
        )
        .join('')}
    </table>
  </details>`;

function figuresView(chart) {
  const hasLongNames = chart.kind === 'bar' && chart.x.some((name) => splitName(name).length > 1);
  const bottom = hasLongNames ? 44 : 26;
  const scale = scaleOf(Object.values(chart.y).flat(), bottom);
  const content = chart.kind === 'line' ? linesView(chart, scale) : barsView(chart, scale, bottom);
  const key = Object.keys(chart.y).map(
    (name, j) => html`<span><i style="background:${COLOURS[j]}"></i>${escapeHtml(name)}</span>`,
  );
  return html`<div class="key">${key.join('')}</div>
    <svg viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeHtml(chart.title)}">
      ${gridView(scale)}${content}
    </svg>
    ${tableView(chart)}`;
}

const processView = ({ steps }) =>
  html`<ol class="steps1">
    ${steps.map((step) => html`<li>${escapeHtml(step)}</li>`).join('')}
  </ol>`;

const mapsView = ({ maps }) =>
  maps
    .map(
      (map) =>
        html`<h4>${escapeHtml(map.title)}</h4>
          ${mapDrawing(map)}`,
    )
    .join('');

const DRAWINGS = { process: processView, maps: mapsView };

/** chart: a prompt of Task 1. */
export const chartView = (chart) => figure(chart.title, (DRAWINGS[chart.kind] || figuresView)(chart));
