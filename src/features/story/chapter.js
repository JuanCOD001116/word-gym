// One chapter: he reads it or hears it, answers two questions and says what he thinks that will happen.
import { storyArt } from '../../ui/story-art.js';
import { connectPrediction, predictionView } from './prediction.js';
import { askAbout } from './questions.js';
import { paragraphView } from './story-words.js';
import { offerWords } from '../touch/touch-words.js';
import { $, app, onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { localStore } from '../../lib/local-store.js';
import { escapeHtml } from '../../lib/text.js';
import { explainGithubError } from '../../services/github.js';
import { loadAudio } from '../../services/listening-audio.js';
import { recordActivity, saveAndReport } from '../../services/outbox.js';
import { playEffect } from '../../services/sound-effects.js';
import { loadPart } from '../../services/story.js';
import { chaptersRead, partInfo, partOfChapter, storyNow } from '../../store/rewards.js';
import { state } from '../../store/state.js';
import { streak } from '../../store/streak.js';
import { goHome, startActivity } from '../../ui/navigation.js';
import { celebration, openPage, thinkingScreen } from '../../ui/page.js';
import { currentLevel } from '../../store/streak.js';

const LONGEST_READING = 10; // minutes

const isRead = (n) => chaptersRead().has(String(n));

/** What he thought yesterday, and what has really happened. */
function guessView(before) {
  const guess = localStore.get('guess', null);
  if (!before || guess?.n !== before.n) return '';
  const { o: options, a: truth } = before.guess;
  const isRight = guess.i === truth;
  return html`<div class="fb ${isRight ? 'ok' : 'mid'}">
    <p>
      <b>${isRight ? 'You saw it coming.' : 'It was not what you thought.'}</b> ${escapeHtml(before.guess.s)} You said:
      ${escapeHtml(options[guess.i])}.${isRight ? '' : ` ${escapeHtml(options[truth])}.`}
    </p>
  </div>`;
}

const chapterView = (chapter, part) =>
  html`<article class="tale">
    ${storyArt(part.part)}
    <p class="kind">${escapeHtml(state.story.index.title)}. Part ${part.part}: ${escapeHtml(part.title)}</p>
    <h2>${chapter.n}. ${escapeHtml(chapter.title)}</h2>
    <div class="row">
      <button id="hear" aria-pressed="false">Listen to it</button
      ><button id="only" aria-pressed="false">Hide the text</button>
    </div>
    <div id="tale">${chapter.text.map(paragraphView).join('')}</div>
    <p class="soft small">
      The words with a line under them are in your list. Touch any other word, or select some, to see what they mean
      here and to save them.
    </p>
    <button id="q0" class="go">I have read it</button>
  </article>`;

/** The voice reads the paragraphs, and the screen says where it is. */
function connectVoice(chapter, page) {
  const lines = chapter.text.flatMap((text) =>
    text
      .replace(/\*/g, '')
      .match(/[^.?!]+[.?!]+["”]?|[^.?!]+$/g)
      .map((sentence) => ['A', sentence.trim()]),
  );
  let isOn = false;
  const show = (isPlaying) => {
    isOn = isPlaying;
    $('#hear').textContent = isPlaying ? 'Pause' : 'Listen to it';
    $('#hear').setAttribute('aria-pressed', isPlaying);
  };
  $('#hear').onclick = async () => {
    if (isOn) {
      page.A.pause();
      return show(false);
    }
    const isNew = !page.A;
    if (isNew) $('#hear').textContent = 'Getting the voice…';
    page.A ??= await loadAudio({ id: `story-${chapter.n}`, lines, voices: { A: 'Nora' } });
    if (state.activity !== page) return;
    if (!page.A) return void ($('#hear').textContent = 'This device has no voice');
    // some phones want another touch if the voice took long to arrive
    if (isNew) page.A.play(() => state.activity === page && show(false))?.catch(() => show(false));
    else page.A.resume();
    show(true);
  };
  $('#only').onclick = ({ currentTarget: button }) => {
    const isHidden = $('#tale').classList.toggle('blur');
    button.textContent = isHidden ? 'Show the text' : 'Hide the text';
    button.setAttribute('aria-pressed', isHidden);
  };
}

/** What waits for him after this one: another chapter, a lock, or tomorrow. */
function nextView() {
  const now = storyNow();
  if (now.kind === 'end') {
    return html`<h2>The end</h2>
      <p>You have read the whole story, in English.</p>`;
  }
  if (now.kind === 'lock') {
    return html`<h2>There is a lock</h2>
      <p>The story closes here until you open it. It has five of your own mistakes.</p>
      <button class="go" data-m="story">Try the lock</button>`;
  }
  const title = html`<h2>Next: ${escapeHtml(now.chapter.title)}</h2>`;
  if (now.kind === 'chapter') {
    return html`${title}<button class="go" data-m="story">Read chapter ${now.chapter.n}</button>`;
  }
  return html`${title}
    <p class="soft">
      ${streak().isDoneToday ? 'It opens tomorrow, when the day counts.' : 'It opens when today counts.'}
    </p>`;
}

const endView = ({ chapter, before, result, levelBefore, isRepeated }) =>
  html`<section class="tale-end" tabindex="-1">
    <p class="teaser">${escapeHtml(chapter.teaser)}</p>
    ${guessView(before)}
    <p class="soft">${result.right} of ${result.total} right about the chapter.</p>
    <p id="sv" role="status">${isRepeated ? 'You had already read this one.' : 'Saving to your progress…'}</p>
    ${isRepeated ? '' : celebration(levelBefore) + predictionView()}${nextView()}
    <button id="hm" class="wide1">Back to today</button>
  </section>`;

async function finish(chapter, before, page) {
  const isRepeated = isRead(chapter.n);
  const minutes = Math.min(LONGEST_READING, Math.max(1, Math.round((Date.now() - page.t) / 6e4)));
  const result = await askAbout(chapter, () => state.activity === page);
  if (!result) return;
  const levelBefore = currentLevel();
  if (!isRepeated) recordActivity({ round: `Story ${chapter.n}`, minutes, answers: [], reward: true });
  app.insertAdjacentHTML('beforeend', endView({ chapter, before, result, levelBefore, isRepeated }));
  if (!isRepeated) localStore.set('guess', { n: chapter.n, i: result.guess });
  $('.tale-end').scrollIntoView({ behavior: 'smooth', block: 'start' });
  playEffect('end');
  onClick('.tale-end [data-m]', () => {
    goHome(null, '', 'today');
    startActivity('story');
  });
  connectPrediction();
  $('#hm').onclick = () => {
    goHome(null, '', 'today');
    scrollTo(0, 0);
  };
  if (!isRepeated) await saveAndReport($('#sv'));
}

export async function openChapter(n) {
  const page = openPage(state.story.index.title, () => goHome(null, '', isRead(n) ? 'story' : 'today'));
  const isOpen = () => state.activity === page;
  app.innerHTML = thinkingScreen('Getting the chapter', 'Only the first time.');
  let chapter;
  let before;
  try {
    [chapter, before] = await Promise.all(
      [n, n - 1].map(
        async (number) => number && (await loadPart(partOfChapter(number))).find((one) => one.n === number),
      ),
    );
  } catch (error) {
    if (isOpen()) goHome(explainGithubError(error));
    return;
  }
  if (!isOpen()) return;
  page.t = Date.now();
  app.innerHTML = chapterView(chapter, partInfo(partOfChapter(n)));
  offerWords($('#tale'), { expressions: chapter.expressions });
  connectVoice(chapter, page);
  $('#q0').onclick = ({ currentTarget: button }) => {
    button.hidden = true;
    finish(chapter, before, page);
  };
}
