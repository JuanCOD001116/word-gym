// From a place of the page to a place in a text: what he touched or selected, with the sentence around it.
import { pickFrom } from '../../core/expressions.js';

const PARAGRAPH = 'p, li, h2, h3, h4, dd, dt, td, figcaption, blockquote, label';

const CONTROLS = 'button, a, summary'; // a double press on a button also selects its name

const isInline = (element) => getComputedStyle(element).display.startsWith('inline');

function paragraphOf(node) {
  let element = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  const known = element?.closest(PARAGRAPH);
  if (known) return known;
  while (element?.parentElement && isInline(element)) element = element.parentElement;
  return element;
}

/** The lines of a paragraph: what is between two <br>, or inside another block. Each one is a list of pieces of text. */
function linesOf(paragraph) {
  const lines = [[]];
  const cut = () => lines.at(-1).length && lines.push([]);
  const read = (parent) => {
    for (const node of parent.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) lines.at(-1).push(node);
      else if (node.nodeName === 'BR') cut();
      else if (node.nodeType === Node.ELEMENT_NODE) {
        const isBlock = !isInline(node);
        if (isBlock) cut();
        read(node);
        if (isBlock) cut();
      }
    }
  };
  read(paragraph);
  return lines.filter((line) => line.length);
}

const textOf = (line) => line.map((node) => node.data).join('');

/** Where a letter of the page is in its line, or null if it is in another one. */
function offsetIn(line, node, offset) {
  const i = line.indexOf(node);
  return i < 0 ? null : line.slice(0, i).reduce((sum, before) => sum + before.data.length, 0) + offset;
}

/** The first piece of text of an element, or of the one after it. */
function firstText(node, offset) {
  if (node.nodeType === Node.TEXT_NODE) return { node, offset };
  const start = node.childNodes[offset] || node;
  const walker = document.createTreeWalker(start, NodeFilter.SHOW_TEXT);
  return start.nodeType === Node.TEXT_NODE ? { node: start, offset: 0 } : { node: walker.nextNode(), offset: 0 };
}

/** What is under his finger. root: the text where he can touch. */
export function pickTouched({ clientX: x, clientY: y }, root) {
  const place = document.caretPositionFromPoint?.(x, y);
  const range = place ? null : document.caretRangeFromPoint?.(x, y);
  const node = place?.offsetNode || range?.startContainer;
  if (node?.nodeType !== Node.TEXT_NODE || !root.contains(node)) return null;
  const line = linesOf(paragraphOf(node)).find((one) => one.includes(node));
  return line ? pickFrom(textOf(line), offsetIn(line, node, place?.offset ?? range.startOffset)) : null;
}

/** What he has selected, if it starts in this text. If it ends in another line, it is cut at the end of the first one. */
export function pickSelected(root) {
  const selection = getSelection();
  if (selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  const from = firstText(range.startContainer, range.startOffset);
  if (!from.node || !root.contains(from.node) || from.node.parentElement.closest(CONTROLS)) return null;
  const line = linesOf(paragraphOf(from.node)).find((one) => one.includes(from.node));
  if (!line) return null;
  const text = textOf(line);
  const start = offsetIn(line, from.node, from.offset);
  const isText = range.endContainer.nodeType === Node.TEXT_NODE;
  const end = (isText && offsetIn(line, range.endContainer, range.endOffset)) || text.length;
  return end > start ? pickFrom(text, start, end) : null;
}
