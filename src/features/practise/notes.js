// His notes: the sections of his notebooks, his class material and his tests.
import { DEFAULT_SPEC } from '../../core/session-spec.js';
import { STATE_LABELS, stateOf } from '../../core/word-state.js';
import { SAMPLE_NOTE } from '../../demo/samples.js';
import { openLesson } from './lesson.js';
import { startSession } from './session.js';
import { $, onClick } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { markdownToHtml, noteSection } from '../../lib/markdown.js';
import { escapeHtml } from '../../lib/text.js';
import { explainGithubError, githubFile } from '../../services/github.js';
import { findWord } from '../../store/answers.js';
import { shelfById, shelfGroups, shelfScore, shelfWords } from '../../store/notes.js';
import { state } from '../../store/state.js';
import { guideView } from '../../ui/help.js';
import { growthBox, lessonsList } from '../../ui/growth.js';
import { icon } from '../../ui/icons.js';
import { openWordCard } from '../../ui/navigation.js';

const shelfRow = (shelf) => {
  const count = shelfWords(shelf).length;
  const score = shelfScore(shelf);
  return html`<button class="tp" data-shelf="${escapeHtml(shelf.id)}">
    ${icon('book', 1)}
    <div>
      <span>${escapeHtml(shelf.title)}<em>${escapeHtml(shelf.level)}</em></span
      ><small
        >${count ? `${count} ${count === 1 ? 'item' : 'items'}${score === null ? ', new for you here' : `, you know ${score}%`}` : 'Practised with reading'}</small
      >
    </div>
  </button>`;
};

export const notesList = () =>
  shelfGroups()
    .map(
      (group) =>
        html`<details>
          <summary>${escapeHtml(group)}</summary>
          <div class="topics">
            ${state.shelves
              .filter((shelf) => shelf.group === group)
              .map(shelfRow)
              .join('')}
          </div>
        </details>`,
    )
    .join('');

/** The note that GitHub writes with each new batch of lessons, if there is one. */
const newLessons = (id) =>
  state.growth[`notes ${id}`]?.last?.new.length ? `10-English-IELTS/New-lessons/${id.replaceAll(' ', '-')}.md` : '';

/** Shows a note of the vault in the same dialog. section: only that part of it. */
async function openNote(button, path, section) {
  const dialog = $('#wd');
  button.textContent = 'Opening…';
  try {
    const text = state.isDemo ? SAMPLE_NOTE : await (await githubFile(encodeURI(path))).text();
    if (!dialog.open) return;
    const part = section ? noteSection(text, section) : text;
    dialog.innerHTML = html`<div class="sheet note">
      ${markdownToHtml(part)}<button id="wx" class="go">Close</button>
    </div>`;
    dialog.scrollTop = 0;
    $('#wx').onclick = () => dialog.close();
  } catch (error) {
    button.textContent = explainGithubError(error);
  }
}

export function shelfSheet(id) {
  const shelf = shelfById(id);
  const words = shelfWords(shelf);
  const dialog = $('#wd');
  const score = shelfScore(shelf);
  dialog.innerHTML = html`<div class="sheet">
    <h2>${escapeHtml(shelf.title)}</h2>
    <p class="soft small">
      ${escapeHtml(shelf.group)}.
      ${words.length ? `${words.length} items${score === null ? '' : `, you know ${score}%`}.` : ''}
    </p>
    ${growthBox(`notes ${id}`)}${lessonsList(...shelf.topics.flatMap((topic) => [`repair ${topic}`, `lab ${topic}`]))}
    ${words.length || shelf.also ? html`<button class="go" id="s1">Practise it, 10 minutes</button>` : ''}${shelf.guide && state.guides[shelf.guide] ? guideView(shelf.guide).replace(/<h2>.*?<\/h2>/, '') : ''}${shelf.note ? '<button id="s2" class="wide1">Read my note</button>' : ''}${newLessons(id) ? '<button id="s3" class="wide1">Read the new lessons</button>' : ''}${
      words.length
        ? html`<h3>Inside</h3>
            <div class="list">
              ${words
                .slice(0, 40)
                .map(
                  (word) =>
                    html`<button data-w="${escapeHtml(word.item)}">
                      <i class="${STATE_LABELS[stateOf(word)][0]}"></i><b>${escapeHtml(word.item)}</b
                      ><small>${escapeHtml(word.meaning)}</small>
                    </button>`,
                )
                .join('')}
            </div>`
        : ''
    }<button id="wx" class="wide1">Close</button>
  </div>`;
  $('#wx').onclick = () => dialog.close();
  if ($('#s1')) {
    $('#s1').onclick = () => {
      dialog.close();
      startSession({
        ...DEFAULT_SPEC,
        skills: words.length ? ['words', 'grammar'] : ['reading'],
        src: 'notes',
        shelves: [id],
        min: 10,
      });
    };
  }
  onClick('[data-lesson]', ({ lesson }) => (dialog.close(), openLesson(lesson)), dialog);
  onClick('#s2', (_, button) => openNote(button, shelf.note, shelf.section), dialog);
  onClick('#s3', (_, button) => openNote(button, newLessons(id)), dialog);
  dialog
    .querySelectorAll('[data-w]')
    .forEach((button) => (button.onclick = () => openWordCard(findWord(button.dataset.w))));
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
