// Settings: what failed in the app on this device.
import { html } from '../../lib/html.js';
import { escapeHtml } from '../../lib/text.js';
import { errorsOfDevice, VERSION } from '../../services/error-log.js';

export function errorNotes() {
  const errors = errorsOfDevice();
  const list = errors
    .map(({ message, screen, date }) => html`<li>${date}, ${escapeHtml(screen)}: ${escapeHtml(message)}</li>`)
    .join('');
  return html`<h2>If something fails</h2>
    <p class="small soft">
      The app writes down its own errors and sends them to your repository with your next round, without anything that
      you wrote. ${errors.length ? '' : 'None on this device.'} Version ${VERSION}.
    </p>
    ${
      errors.length
        ? html`<details>
            <summary>The last ones (${errors.length})</summary>
            <ul class="small">
              ${list}
            </ul>
          </details>`
        : ''
    }`;
}
