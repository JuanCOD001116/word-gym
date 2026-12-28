// The card that says what is weakest in a skill.
import { AREAS_UI, partName, reasonText, weakestPart } from '../core/areas.js';
import { html } from '../lib/html.js';
import { escapeHtml } from '../lib/text.js';
import { areaOf } from '../store/weak-points.js';
import { icon } from './icons.js';

/** "Your weakest here", with the button that trains it. */
export function weakestCard(name) {
  const area = areaOf(name);
  const part = weakestPart(area);
  const label = part ? partName(part) : AREAS_UI[name][0].toLowerCase();
  return html`<section class="weak1">
    ${icon('spark', 1)}
    <div><b>Your weakest here: ${escapeHtml(label)}</b><small>${reasonText(part?.asked ? part : area)}</small></div>
    <button class="go" data-m="best:${name}">Train it</button>
  </section>`;
}
