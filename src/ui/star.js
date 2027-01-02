// The star that marks something as a favourite.
import { html } from '../lib/html.js';
import { escapeHtml } from '../lib/text.js';
import { onClick } from '../lib/dom.js';
import { isFavourite, toggleStar } from '../store/favourites.js';
import { icon } from './icons.js';

/** name: from starOf. label: what it is, for a screen reader. */
export const starButton = (name, label) =>
  html`<button
    type="button"
    class="star1"
    data-star="${escapeHtml(name)}"
    aria-pressed="${isFavourite(name)}"
    aria-label="Favourite: ${escapeHtml(label.slice(0, 80))}"
  >
    ${icon('star')}
  </button>`;

/** What he takes off stays on the screen until the list is drawn again, so a wrong touch is easy to undo. */
export const connectStars = (root) =>
  onClick('[data-star]', ({ star }, button) => button.setAttribute('aria-pressed', toggleStar(star)), root);

/** The filter of a list. */
export const starFilter = (isOn) =>
  html`<button data-stars="1" class="stars1" aria-pressed="${isOn}">${icon('star')}Favourites</button>`;
