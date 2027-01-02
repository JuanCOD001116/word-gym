// The bar at the bottom after an answer never covers what he has to read: the page always leaves it its exact space.
import { $, element } from '../lib/dom.js';

const AIR = 16; // pixels between the last line and the bar
const MORE = 'More below';

const dockNow = () => document.querySelector('.dock');

/** How many pixels of the page are still under the bar. */
const hiddenPixels = () => document.documentElement.scrollHeight - innerHeight - scrollY;

function drawMore(dock) {
  const isMore = hiddenPixels() > AIR * 2;
  let hint = $('#more');
  if (!isMore || !dock) return hint?.remove();
  if (hint?.parentElement === dock) return undefined;
  hint?.remove();
  hint = element('button', { id: 'more', type: 'button', className: 'more1', textContent: MORE });
  hint.onclick = () => scrollBy({ top: innerHeight * 0.6, behavior: 'smooth' });
  return dock.append(hint);
}

/** main.js calls it once. Any screen can draw a ".dock" and forget about it. */
export function watchDock() {
  let dock = null;
  const measure = () => {
    document.documentElement.style.setProperty('--dock', `${dock?.isConnected ? dock.offsetHeight : 0}px`);
    drawMore(dock);
  };
  const sizes = new ResizeObserver(measure);
  sizes.observe(document.body); // an explanation that arrives later makes the page longer
  new MutationObserver(() => {
    const now = dockNow();
    if (now === dock) return;
    if (dock) sizes.unobserve(dock);
    dock = now;
    if (dock) sizes.observe(dock);
    measure();
  }).observe(document.body, { childList: true, subtree: true });
  addEventListener('scroll', () => dock && drawMore(dock), { passive: true });
}

/** After an answer, the correction goes to where he can read it: all of it if it fits, and if not, from its first line. */
export function showWhole(box) {
  const dock = dockNow();
  const { top, bottom } = box.getBoundingClientRect();
  const end = innerHeight - (dock?.offsetHeight || 0) - AIR;
  if (bottom <= end) return;
  const header = document.querySelector('.top')?.getBoundingClientRect().bottom || 0;
  scrollBy({ top: Math.min(bottom - end, top - Math.max(0, header) - AIR) });
}
