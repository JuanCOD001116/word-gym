// The small tools to touch the page.

export const $ = (selector, root = document) => root.querySelector(selector);

export const app = $('#app');

/** A new element with its properties: element('p', { className: 'soft', textContent: 'Saving…' }). */
export const element = (tag, properties = {}) => Object.assign(document.createElement(tag), properties);

/** A line that screen readers read aloud when it appears. */
export function statusLine(text, className = 'soft') {
  const line = element('p', { className, textContent: text });
  line.setAttribute('role', 'status');
  return line;
}

/** The same action for every button that matches. It receives the data-* of the button, and the button. */
export function onClick(selector, action, root = app) {
  for (const button of root.querySelectorAll(selector)) button.onclick = () => action(button.dataset, button);
}
