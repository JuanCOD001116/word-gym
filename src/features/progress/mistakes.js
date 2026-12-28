// His mistakes on the screen, counted by kind, by rule and by exercise.
import { $, app } from '../../lib/dom.js';
import { html } from '../../lib/html.js';
import { capitalize, escapeHtml } from '../../lib/text.js';
import { countMistakes, sentencesFixed } from '../../store/mistakes.js';
import { goHome, openCoach } from '../../ui/navigation.js';

let mistakeDays = 7;

export function mistakesTab() {
  const counted = countMistakes({ days: mistakeDays });
  const fixed = sentencesFixed(mistakeDays);
  const top = counted.kinds[0]?.times || 1;
  return html`<button data-go="progress" class="back1">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7" /></svg>Progress
    </button>
    <h2 style="margin-top:10px">Your mistakes, counted</h2>
    <div class="pills">
      ${[
        [1, 'Today'],
        [7, '7 days'],
        [30, '30 days'],
      ]
        .map(
          ([days, label]) => html`<button data-days="${days}" aria-pressed="${mistakeDays === days}">${label}</button>`,
        )
        .join('')}
    </div>
    ${
      counted.mistakes
        ? html`<div class="nums">
              <div><b>${counted.mistakes}</b>${counted.mistakes === 1 ? 'mistake' : 'mistakes'}</div>
              <div><b>${counted.kinds.length}</b>${counted.kinds.length === 1 ? 'kind' : 'kinds'}</div>
              ${fixed.total ? html`<div><b>${fixed.right}/${fixed.total}</b>sentences fixed</div>` : html`<div><b>${counted.texts}</b>texts looked at</div>`}
            </div>
            <div class="kinds">
              ${counted.kinds
                .map(
                  (kind, i) =>
                    html`<details ${i < 1 ? 'open' : ''}>
                      <summary>
                        <span>${escapeHtml(capitalize(kind.kind))}</span><b>${kind.times}</b
                        ><i style="width:${(kind.times / top) * 100}%"></i>
                      </summary>
                      ${kind.rules
                        .map(
                          (rule) =>
                            html`<div class="cs">
                              <h3>${escapeHtml(capitalize(rule.rule))} (${rule.times})</h3>
                              <ul class="alts why">
                                ${rule.examples.map((example) => html`<li><s>${escapeHtml(example.wrote)}</s> <b>${escapeHtml(example.right)}</b></li>`).join('')}
                              </ul>
                            </div>`,
                        )
                        .join('')}
                    </details>`,
                )
                .join('')}
            </div>
            <h2>Where they happen</h2>
            <div class="tb">
              <table>
                <tr>
                  <th>Exercise</th>
                  <th>Texts</th>
                  <th>Mistakes</th>
                </tr>
                ${counted.exercises
                  .map(
                    (name) =>
                      html`<tr>
                        <td>${escapeHtml(name.exercise)}</td>
                        <td>${name.texts}</td>
                        <td>${name.mistakes}</td>
                      </tr>`,
                  )
                  .join('')}
              </table>
            </div>
            <button class="go" data-m="write" style="margin-top:16px">Train them in the Repair shop</button
            ><button class="wide1" data-askc="1">Ask the coach why</button>`
        : html`<p class="soft">
              No mistakes in this time. Write something: the Repair shop, a dictation or the writing desk.
            </p>
            <button class="go" data-m="write">Repair shop</button>`
    }`;
}

export function mistakesEvents() {
  app.querySelectorAll('[data-days]').forEach(
    (button) =>
      (button.onclick = () => {
        mistakeDays = +button.dataset.days;
        goHome(null, '', 'mistakes');
      }),
  );
  if ($('[data-askc]')) {
    $('[data-askc]').onclick = () =>
      openCoach(
        `Count my mistakes of the last ${mistakeDays === 1 ? 'day' : `${mistakeDays} days`} and tell me why the most common one happens.`,
      );
  }
}
