/* One at a time: the current Explore list, one option on each screen. The rules are in core/review.js. */
import { html } from '../core/html.js?v=20261225165446-6390424edc';
import { activeOf } from '../core/searches.js?v=20261225165446-6390424edc';
import { KEYS, lastStep, progress, walkOf } from '../core/review.js?v=20261225165446-6390424edc';
import { NOT_PLACED, cardTop, h1, kindOf, results } from './pages.js?v=20261225165446-6390424edc';
import { caveats, whyHere } from './explain.js?v=20261225165446-6390424edc';
import { chip, empty, match, reasons } from './parts.js?v=20261225165446-6390424edc';

const DID = { yes: 'saved', maybe: 'left for later', no: 'hidden' };
const button = (value, label, tone, item, app, extra = '') => html`<button class="btn ${tone}" data-act="decide" data-kind="${extra.kind}" data-id="${item.id}" data-value="${value}" data-key="decide-${value}" ${!app.extras.get().keysOff && html`aria-keyshortcuts="${KEYS.find(k => k[1] === value)[0]}"`} ${extra.about && html`aria-describedby="${extra.about}"`}>${label}<span class="sr"> ${app.mod.title(item)}</span></button>`;

export function reviewPage(app) {
  const p = app.profession, kind = kindOf(app), words = app.mod.KINDS[kind], marks = app.marks(), rows = results(app, kind, { ...app.filters, hidden: true });
  // Kept for the buttons, so that a decision does not have to work out every match a second time.
  const ids = app.walk = walkOf(rows.map(r => r.item.id), marks, app.filters.hidden), now = progress(ids, marks), row = now.id && rows.find(r => r.item.id === now.id);
  const list = html`href="#/${p}/explore?${app.listQuery(kind)}"`, active = activeOf(app.filterSpecs(kind), app.filters, app.items(kind), app.cat);
  return html`<div class="review" data-staging>${h1('', 'One at a time', `${words.many}, in the order they have in Explore. Nothing here changes your ranking.`)}
  ${active.length > 0 && html`<p class="chips">${active.map(a => chip(a.label))}</p>`}
  ${row ? asking(app, kind, row, now, list) : over(app, words, now, list)}
  ${now.state !== 'empty' && html`${last(app, ids, marks)}${row && shortcuts(app)}`}</div>`;
}

function asking(app, kind, { item, result }, now, list) {
  const c = app.views.card(kind, item, result, app), note = app.mod.HIDE_NOTE[kind], unplaced = result.state === 'insufficient' && (app.filters.sort || 'match') === 'match';
  // It is not dimmed if it is hidden, as it is in the list: here it is the whole page, and has to be easy to read. A sentence says it.
  return html`<div class="split walk-top"><p class="walk-count"><b>${now.at + 1} of ${now.total}</b>, ${now.decided} decided</p><a class="btn" ${list} data-key="to-list">Back to the list</a></div>
  ${unplaced && html`<p class="notice">${NOT_PLACED}</p>`}
  <article class="card ${item.fictional ? 'is-sample' : ''}" data-swipe data-id="${item.id}" aria-label="${app.mod.title(item)}"><div class="card-main">${cardTop(item, c)}${app.mod.CRITERIA[kind]?.length > 0 && match(result, { to: app.prefsLink(kind) })}</div>
    ${c.body}${reasons(result)}${result.state !== 'not-personalised' && caveats(app)}${whyHere(app, kind, item)}${app.extras.get().saved[item.id] && html`<p class="small">This is in Saved already.</p>`}${app.state.hidden[item.id] && html`<p class="small">You have hidden this one already.</p>`}<p class="swipe-hint" aria-hidden="true"></p></article>
  <div class="decide"><div class="actions" role="group" aria-label="Your decision">${button('yes', 'Save', 'primary', item, app, { kind })}${button('maybe', 'Later', '', item, app, { kind })}${button('no', 'Hide', '', item, app, { kind, about: note && 'hide-note' })}</div>
    ${note && html`<p class="small" id="hide-note">${note}</p>`}</div>`;
}
/** The end of the list, in the words for how it ended. */
function over(app, words, now, list) {
  const saved = html`<a class="btn primary" href="#/${app.profession}/saved">See what you saved</a>`, back = html`<a class="btn" ${list}>Back to the list</a>`, sum = `${now.saved} saved and ${now.hidden} hidden`;
  if (now.state === 'empty') return empty('There is nothing in this list', 'Go back to the list and try fewer filters.', html`<p>${back}</p>`);
  if (now.state === 'decided') return empty('You have decided on everything here', `${sum}, out of ${now.total}.`, html`<p class="row">${saved}${back}</p>`);
  return empty('You have reached the end of the list', `${sum}. ${now.later} left for later, out of ${now.total}.`, html`<p class="row">${saved}<button class="btn" data-act="review-again" data-key="review-again">Go through the ${now.later} left for later</button>${back}</p>`);
}
function last(app, ids, marks) {
  const step = lastStep(app.trail, ids, marks), item = step && app.cat.byId.get(step.id), name = item && app.mod.title(item);
  return html`<p class="row last-step"><button class="btn" data-act="undecide" data-key="undecide" ${step ? '' : 'disabled'} ${!app.extras.get().keysOff && html`aria-keyshortcuts="U"`}>Undo</button>${step && html`<span>Last decision: <b>${name}</b>, ${DID[step.value]}.</span>`}</p>`;
}
const shortcuts = app => html`<section class="keys" aria-label="Shortcuts">${app.extras.get().keysOff ? html`<p>Keys are off. <button class="link" data-act="keys" data-key="keys">Turn keys on</button></p>`
  : html`<ul class="chips">${KEYS.map(([key, , label]) => html`<li><kbd>${key}</kbd> ${label}</li>`)}</ul><p><button class="link" data-act="keys" data-key="keys">Turn keys off</button></p>`}
  <p class="small">On a touch screen you can also swipe the card: right to save it, left for later. To stop, move back before you let go.</p></section>`;
