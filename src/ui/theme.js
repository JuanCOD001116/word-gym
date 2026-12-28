// Green or blue.
import { localStore } from '../lib/local-store.js';

export let tone = localStore.get('tone', 'green');

export const setTone = (name) => {
  tone = name;
  localStore.set('tone', name);
  document.documentElement.dataset.tone = name;
};
