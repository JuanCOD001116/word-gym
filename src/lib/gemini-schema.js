// Short names to describe the form of an answer.

export const listOfObjects = (properties, required = Object.keys(properties)) => ({
  type: 'ARRAY',
  items: { type: 'OBJECT', properties, required },
});

export const TEXT = { type: 'STRING' };

export const BOOLEAN = { type: 'BOOLEAN' };

export const NUMBER = { type: 'NUMBER' };

export const INTEGER = { type: 'INTEGER' };

export const TEXTS = { type: 'ARRAY', items: TEXT };

export const objectOf = (properties) => ({ type: 'OBJECT', properties, required: Object.keys(properties) });
