/* Guided set-up: one question on each screen, then must-haves, then how much each thing matters. The steps are in core/setup.js. */
import { html } from '../core/html.js?v=20261225143515-81b1cda715';
import { MUSTS, WEIGHTS, answered, stepAt, stepsFor, toWeigh } from '../core/setup.js?v=20261225143515-81b1cda715';
import { asking, criteriaFor, emphasis, h1, homeForm, mustList, mustOptions, question, weightOf } from './pages.js?v=20261225143515-81b1cda715';
import { field } from './parts.js?v=20261225143515-81b1cda715';

export function setupPage(app) {
  const kind = asking(app), p = app.prefs(kind), criteria = criteriaFor(app, kind), words = app.mod.KINDS[kind], { step, number, of, back, next } = stepAt(stepsFor(criteria), app.query.get('step')), c = step.criterion;
  return html`<div class="setup" data-staging>${h1(`${words.many}, guided set-up`, `Step ${number} of ${of}: ${step.label}`)}
  <span class="range" aria-hidden="true"><i style="width:${Math.round(number / of * 100)}%"></i></span>
  ${app.sample && html`<p class="notice">These are your own answers. Changes here stay when you leave the sample data.</p>`}
  ${c ? html`${c.needsHome && homeForm(app)}${question(c, kind, p, app, { weigh: false })}` : step.id === MUSTS ? musts(app, kind, criteria, p) : weights(kind, criteria, p)}
  <p class="row steps">${back && html`<a class="btn" href="${app.setupLink(kind, back.id)}" data-key="step-back">Back</a>`}${next ? html`<a class="btn primary" href="${app.setupLink(kind, next.id)}" data-key="step-next">${(c ? answered(c, p) : p.hard.length) ? 'Next' : 'Skip'}</a>`
    : html`<a class="btn primary" href="#/${app.profession}/explore?kind=${kind}${app.sample ? '&sample=1' : ''}" data-act="setup-done" data-kind="${kind}" data-key="step-next">See ${words.many.toLowerCase()}</a>`}</p>
  <p class="small">You can stop at any point. What you have answered is kept. <a href="${app.prefsLink(kind)}">See all the questions on one page</a></p></div>`;
}
const musts = (app, kind, criteria, p) => html`<section class="panel"><h2>What must it have?</h2><p>Things an option must have. An option is never ruled out because a fact is not published.</p>${mustList(app, kind, criteria, p)}
  <form class="row" data-form="must" data-kind="${kind}">${field('Add a must-have', html`<select name="must" data-key="must">${mustOptions(criteria)}</select>`)}<button class="btn" data-key="must-add">Add</button></form></section>`;
function weights(kind, criteria, p) {
  const mine = toWeigh(criteria, p);
  return html`${mine.length ? html`<section class="panel"><h2>Your answers</h2><p>The ones that matter more count for more.</p>${mine.map(c => weightOf(c, kind, p, html`<b>${c.label}</b>`))}</section>` : html`<section class="panel"><h2>Nothing to weigh yet</h2><p>You have not answered a question, so there is no match to show. You can go back, or go on to the list as it is.</p></section>`}
  ${emphasis(kind, criteria, p)}`;
}
