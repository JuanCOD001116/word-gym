// Marks the HTML that is written inside the code.

/** Marks a template as HTML, so the editor colours it and Prettier formats it. The text does not change. */
export const html = (strings, ...values) => strings.reduce((text, piece, i) => text + values[i - 1] + piece);
