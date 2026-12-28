// The icons, drawn here.
import { html } from '../lib/html.js';

const ICONS = {
  flame:
    '<path d="M12 3c1 3.500 5.500 5.500 5.500 10.500a5.500 5.500 0 0 1-11 0C6.500 11 8 9.500 8.500 8c1.500 1 2 2 2 3C12 9 12.500 6 12 3z"/>',
  weight: '<path d="M8.500 8a3.500 3.500 0 1 1 7 0M6 9h12l2 11H4z"/>',
  gear: '<path d="M10.1 5.3L10.4 2.5L13.6 2.5L13.9 5.3L15.5 5.9L17.5 4.2L19.8 6.5L18.1 8.5L18.7 10.1L21.5 10.4L21.5 13.6L18.7 13.9L18.1 15.5L19.8 17.5L17.5 19.8L15.5 18.1L13.9 18.7L13.6 21.5L10.4 21.5L10.1 18.7L8.5 18.1L6.5 19.8L4.2 17.5L5.9 15.5L5.3 13.9L2.5 13.6L2.5 10.4L5.3 10.1L5.9 8.5L4.2 6.5L6.5 4.2L8.5 5.9z"/><circle cx="12" cy="12" r="2.800"/>',
  check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  sun: '<circle cx="12" cy="12" r="4.500"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400"/>',
  bars: '<path d="M5 20v-6M12 20V5M19 20v-9"/>',
  cards: '<rect x="4" y="7" width="12" height="13" rx="2.500"/><path d="M8 4h9.500A2.500 2.500 0 0 1 20 6.500V16"/>',
  bell: '<path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  ear: '<path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z"/>',
  ask: '<circle cx="12" cy="12" r="9.500"/><path d="M9.200 9.300a2.900 2.900 0 1 1 4 2.700c-.8.4-1.200 1-1.200 2M12 17.300v.1"/>',
  pen: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>',
  sound: '<path d="M4 10v4h4l5 4V6L8 10zM16.500 9a4.500 4.500 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>',
  wrench: '<path d="M14 7a4.500 4.500 0 0 1 6-3l-3 3 .5 2.500 2.500.5 3-3a4.500 4.500 0 0 1-6 6l-8 8-3-3z"/>',
  exam: '<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h5"/>',
  spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 16l.8 2.200L22 19l-2.200.8L19 22l-.8-2.200L16 19l2.200-.8z"/>',
  chat: '<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>',
  leaf: '<path d="M5 19C4 9 10 4 20 4c0 10-5 16-15 15zM5 19c3-5 6-8 10-10"/>',
  book: '<path d="M12 6c-2-2-5-2.500-9-2v14c4-.5 7 0 9 2 2-2 5-2.500 9-2V4c-4-.5-7 0-9 2zM12 6v14"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M10 10h4v4h-4zM9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>',
  heart:
    '<path d="M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500c0 3-2 6.500-9 11.500z"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-6-6l-1.500 1.500M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 6 6l1.500-1.500"/>',
  branch: '<path d="M6 4v16M6 13c0-5 12-2 12-9M15 7l3-3 3 3"/>',
  mask: '<path d="M4 5c5 2 11 2 16 0 1 9-3 14-8 15C7 19 3 14 4 5z"/><path d="M8 11h2M14 11h2M9 15q3 2 6 0"/>',
  swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>',
  star: '<path d="M12 3.500l2.600 5.500 6 .8-4.400 4.200 1.100 6L12 17l-5.300 3 1.100-6L3.400 9.800l6-.8z"/>',
  puzzle: '<path d="M4 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4H4z"/>',
  cup: '<path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2.500 2.500 0 0 1 0 5h-2M8 5V3M12 5V3"/>',
  bus: '<rect x="4" y="4" width="16" height="13" rx="3"/><path d="M4 11h16M8 17v3M16 17v3M8 14h.1M16 14h.1"/>',
  lock: '<rect x="5" y="10.500" width="14" height="10" rx="2.500"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500M12 14.500v2.500"/>',
  box: '<path d="M4 11h16v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 11V9a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2M12 9.500v4"/>',
  tower: '<path d="M9 21l1-11h4l1 11zM9.500 10V6h5v4M9 6l3-2.500L15 6M4 7l3 .5M17 7.500L20 7M7 21h10"/>',
  shield: '<path d="M12 3.500l7 2.500v5.500c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V6zM9 12l2.200 2.200L15.200 10"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 5.500A1.500 1.500 0 0 0 14.500 4h-9A1.500 1.500 0 0 0 4 5.500v9A1.500 1.500 0 0 0 5.500 16"/>',
};

const ICON_TINTS = {
  plus: 1,
  bell: 3,
  ear: 4,
  ask: 2,
  pen: 5,
  leaf: 1,
  book: 2,
  chip: 5,
  heart: 3,
  chat: 4,
  link: 2,
  branch: 5,
  mask: 3,
  swap: 4,
  puzzle: 1,
  cup: 3,
  bus: 2,
  star: 4,
  sun: 1,
  wrench: 5,
  exam: 3,
  spark: 4,
};

export const icon = (name, isBig) =>
  html`<svg viewBox="0 0 24 24" aria-hidden="true" class="${isBig ? `c${ICON_TINTS[name] || 2}` : ''}">
    ${ICONS[name] || ICONS.star}
  </svg>`;

export const topicIcon = (topic) =>
  icon(
    [
      [/environ|nature|climat/, 'leaf'],
      [/educat|study|academ/, 'book'],
      [/technolog|digital|program/, 'chip'],
      [/health|medic/, 'heart'],
      [/connector|link/, 'link'],
      [/idiom|everyday|express|conversation|discourse|tutorial/, 'chat'],
      [/condition|wish|inversion|tense|passive|grammar/, 'branch'],
      [/false|confus/, 'mask'],
      [/rephras|paraphras/, 'swap'],
      [/formation|collocation|phrasal|prepos|gerund|insepar/, 'puzzle'],
      [/stress|sound|listen|pronun|speed/, 'ear'],
      [/shade|movement/, 'star'],
      [/travel|transport/, 'bus'],
      [/own/, 'pen'],
      [/speak|ielts/, 'cup'],
    ].find(([pattern]) => pattern.test(topic.toLowerCase()))?.[1] || 'star',
    1,
  );
