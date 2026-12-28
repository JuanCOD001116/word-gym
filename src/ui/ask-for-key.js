// The way to the box of the Gemini key.
import { $ } from '../lib/dom.js';
import { openSettings } from './navigation.js';

/** Opens Settings on the box of the Gemini key. */
export function askForKey() {
  openSettings();
  $('#ak')?.scrollIntoView({ block: 'center' });
  $('#ak')?.focus();
}
