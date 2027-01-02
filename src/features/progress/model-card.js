// What the app is learning about how he learns, without hiding how sure it is.
import { html } from '../../lib/html.js';
import { state } from '../../store/state.js';

const percent = (model) => Math.round((1 - model.error / model.plain) * 100);

function textOf(model) {
  const { answers, needed, live, tested, error, plain } = model;
  if (live) {
    return `It guesses your next answer ${percent(model)}% better than the plain rule, so it chooses how hard your questions are: you should get four of five right.`;
  }
  if (answers < needed || !tested) {
    return `It has ${answers} of your answers and it needs ${needed}. Until then, the plain rules choose your exercises.`;
  }
  return `It has ${answers} answers, but it does not guess clearly better than the plain rule yet (${error.toFixed(2)} and ${plain.toFixed(2)}, less is better). So it only watches.`;
}

export function modelCard() {
  const model = state.learnerModel;
  if (!model) return '';
  return html`<section class="model1">
    <h2>A model that learns from you</h2>
    <p>${textOf(model)}</p>
    <div class="meter" role="img" aria-label="${model.answers} of ${model.needed} answers">
      <i style="width:${Math.min(100, (model.answers / model.needed) * 100)}%"></i>
    </div>
  </section>`;
}
