// Words and sentences with their symbols and their sound.
import { html } from '../lib/html.js';
import { escapeHtml } from '../lib/text.js';
import { approximateMark, cleanIpa, ipaOf, loadSounds } from '../services/dictionary.js';
import { canSpeak, setAccent, speak } from '../services/speech.js';
import { state } from '../store/state.js';
import { icon } from './icons.js';

const bothAccents = (draw) => html`<span class="uk">${draw(0)}</span><span class="us">${draw(1)}</span>`;

// Everything in English has its symbols. If a text does not have them yet, it is drawn without them, and they appear a moment later.
const waitingSounds = new Map();

let lazyCount = 0;

let lazyTimer = 0;

function redrawWithSounds(draw, text, args, markup) {
  if (!text || ipaOf(text, 0) || ipaOf(text, 1) || typeof loadSounds !== 'function') return markup;
  const id = `z${++lazyCount}`;
  waitingSounds.set(id, { draw, text, args });
  clearTimeout(lazyTimer);
  lazyTimer = setTimeout(async () => {
    const waiting = [...waitingSounds];
    waitingSounds.clear();
    await loadSounds(waiting.map(([, item]) => item.text)).catch(() => {});
    for (const [id, item] of waiting) {
      const el = document.querySelector(`[data-lz="${id}"]`);
      if (el && (ipaOf(item.text, 0) || ipaOf(item.text, 1))) el.outerHTML = item.draw(...item.args);
    }
  }, 30);
  return html`<span data-lz="${id}" class="lz">${markup}</span>`;
}

/** The IPA, a button to hear it and one to change the accent. */
export function soundLine(text, say = text) {
  if (!ipaOf(text, 0) && !ipaOf(text, 1)) {
    return redrawWithSounds(
      soundLine,
      text,
      [text, say],
      canSpeak ? html`<div class="sound"><button data-say="${escapeHtml(say)}">Hear it</button></div>` : '',
    );
  }
  return html`<div class="sound">
    <span class="ipa"
      >${bothAccents((us) => {
        const ipa = ipaOf(text, us);
        return ipa ? `${approximateMark(text)}/${escapeHtml(cleanIpa(ipa))}/` : 'not available';
      })}</span
    >${canSpeak ? html`<button data-ipa data-say="${escapeHtml(say)}">Hear it</button><button data-ipa data-say="${escapeHtml(say)}" data-slow="1">Slowly</button>` : ''}<button
      data-accent-swap
    >
      <span class="sr">Change accent, now </span>${bothAccents((us) => (us ? 'US' : 'UK'))}
    </button>
  </div>`;
}

export const hearSentence = (text) =>
  canSpeak && text
    ? html`<div class="sound">
        <button data-say="${escapeHtml(text)}">Hear the sentence</button
        ><button data-say="${escapeHtml(text)}" data-slow="1">Slowly</button>
      </div>`
    : '';

/** Each word with its sound under it. Tap one to hear it. */
export function sentenceWithIpa(text) {
  const words = (text || '').split(/\s+/).filter(Boolean);
  const symbols = [ipaOf(text, 0).split(' '), ipaOf(text, 1).split(' ')];
  if (!words.length) return '';
  if (symbols[0].length !== words.length && symbols[1].length !== words.length) {
    return redrawWithSounds(sentenceWithIpa, text, [text], html`<p>${escapeHtml(text)}</p>`);
  }
  return html`<div class="read">
    ${words
      .map(
        (word, i) =>
          html`<button class="rw" data-ipa data-say="${escapeHtml(word.replace(/[^\p{L}\p{N}' -]/gu, ''))}">
            <span>${escapeHtml(word)}</span
            ><small
              >${bothAccents((us) => {
                const mine = symbols[us];
                return mine.length === words.length && mine[i] !== '-' ? escapeHtml(mine[i]) : '&nbsp;';
              })}</small
            >
          </button>`,
      )
      .join('')}
  </div>`;
}

const IPA_GUIDE = {
  ˈ: 'the syllable after this mark is the strong one',
  ː: 'hold the sound longer',
  ə: 'a very short, lazy vowel, mouth relaxed: <b>a</b>bout',
  ɪ: 'short, between Spanish i and e: sh<b>i</b>p',
  iː: 'long i, lips smiling: sh<b>ee</b>p',
  æ: 'between a and e, mouth wide open: c<b>a</b>t',
  ʌ: 'a short a, mouth half closed: c<b>u</b>p',
  ɑː: 'a long a from the throat: f<b>a</b>ther',
  ɒ: 'a short o, lips round: h<b>o</b>t',
  ɔː: 'a long o, lips round: d<b>oo</b>r',
  ʊ: 'a short u, lips relaxed: b<b>oo</b>k',
  uː: 'a long u: f<b>oo</b>d',
  ɜː: 'like ə, but long: b<b>ir</b>d',
  eɪ: 'like Spanish ei: d<b>ay</b>',
  aɪ: 'like Spanish ai: m<b>y</b>',
  ɔɪ: 'like Spanish oi: b<b>oy</b>',
  əʊ: 'from ə to u: g<b>o</b>',
  oʊ: 'from o to u: g<b>o</b>',
  aʊ: 'like Spanish au: n<b>ow</b>',
  ɪə: 'from ɪ to ə: h<b>ere</b>',
  eə: 'from e to ə: h<b>air</b>',
  ʊə: 'from ʊ to ə: t<b>our</b>',
  θ: 'tongue between the teeth, only air: <b>th</b>ink',
  ð: 'the same with voice, like the d in Spanish <i>cada</i>: <b>th</b>is',
  ʃ: 'the sound to ask for silence: <b>sh</b>e',
  ʒ: 'like ʃ, with voice: vi<b>s</b>ion',
  tʃ: 'like Spanish ch: <b>ch</b>air',
  dʒ: 'like ch, with voice: <b>j</b>ob',
  ŋ: 'n at the back of the mouth, with no g after it: si<b>ng</b>',
  j: 'like the i in Spanish <i>hielo</i>, not a j: <b>y</b>es',
  h: 'only air, softer than Spanish j: <b>h</b>ouse',
  r: 'the tongue touches nothing: <b>r</b>ed',
  v: 'top teeth on the bottom lip, not a b: <b>v</b>ery',
  z: 'an s with voice, like a bee: <b>z</b>oo',
  w: 'lips round, no g before it: <b>w</b>ater',
};

export function ipaGuide(...texts) {
  const get = (us) => {
    const ipa = texts.map((text) => ipaOf(text, us)).join(' ');
    const out = new Set();
    for (let i = 0; i < ipa.length;) {
      const two = ipa.slice(i, i + 2);
      if (IPA_GUIDE[two]) {
        out.add(two);
        i += 2;
      } else {
        if (IPA_GUIDE[ipa[i]]) out.add(ipa[i]);
        i++;
      }
    }
    return [...out];
  };
  const british = get(0);
  const american = get(1);
  if (!british.length && !american.length) return '';
  return html`<details>
    <summary>How to read these symbols</summary>
    ${[british, american].map((list, us) => html`<div class="${us ? 'us' : 'uk'}"><div class="sym">${list.map((symbol) => html`<b>${symbol}</b><span>${IPA_GUIDE[symbol]}</span>`).join('')}</div></div>`).join('')}
  </details>`;
}

export const playOnClick = (event) => {
  const button = event.target.closest('[data-say]');
  if (button) {
    const voice = speak(button.dataset.say, button.dataset.slow ? 0.6 : 0.95, 'ipa' in button.dataset ? 'ipa' : null);
    if (voice && !('ipa' in button.dataset)) {
      let label = button.querySelector('small');
      if (!label) {
        label = document.createElement('small');
        button.append(' ', label);
      }
      label.textContent = voice;
    }
  }
  if (event.target.closest('[data-accent-swap]')) setAccent(state.accent === 'uk' ? 'us' : 'uk');
};

export const inlineSound = (text, said = text) =>
  redrawWithSounds(
    inlineSound,
    text,
    [text, said],
    html`<span class="mini"
      >${
        ipaOf(text, 0) || ipaOf(text, 1)
          ? html`<span class="ipa"
              >${bothAccents((us) => {
                const ipa = ipaOf(text, us);
                return ipa ? `${approximateMark(text)}/${escapeHtml(cleanIpa(ipa))}/` : '';
              })}</span
            >`
          : ''
      }${canSpeak ? html`<button data-ipa data-say="${escapeHtml(said)}" aria-label="Hear ${escapeHtml(text)}">${icon('sound')}</button>` : ''}</span
    >`,
  );

export const slashedIpa = (word) => {
  const ipa = ipaOf(word, 1) || ipaOf(word, 0);
  return ipa ? html`<span class="ipa">/${escapeHtml(cleanIpa(ipa))}/</span>` : '';
};
