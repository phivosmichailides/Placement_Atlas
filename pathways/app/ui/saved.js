/* Saved: things kept for later, and saved searches. Every profession gets this page; its own words come from its module. */
import { html } from '../core/html.js?v=20261225165446-6390424edc';
import { SEARCH_LIMIT, activeOf, isSample, readQuery, sharedPairs } from '../core/searches.js?v=20261225165446-6390424edc';
import { NOTE_LIMIT, byKind } from '../core/shortlist.js?v=20261225165446-6390424edc';
import { pageLink } from '../core/platform.js?v=20261225165446-6390424edc';
import { filtered, h1, kindsFor } from './pages.js?v=20261225165446-6390424edc';
import { caveats, whyHere } from './explain.js?v=20261225165446-6390424edc';
import { badge, chip, empty, eyebrow, field, match, plural, stagingMark } from './parts.js?v=20261225165446-6390424edc';

export function savedPage(app) {
  const p = app.profession, x = app.extras.get(), kinds = app.mod.KINDS, own = { kinds, cat: app.cat };
  const groups = byKind(x.saved, { ...own, sample: app.sample }), searches = x.searches.filter(s => isSample(s.query) === app.sample);
  const apart = app.sample ? 0 : byKind(x.saved, { ...own, sample: true }).reduce((n, g) => n + g.rows.length, 0) + x.searches.length - searches.length;
  return html`<div data-staging class="saved">${h1('', 'Saved', app.mod.SAVED_NOTE)}
  ${apart > 0 && html`<p class="notice">You have also saved ${apart} sample ${apart === 1 ? 'thing' : 'things'}. They are made up, so they are kept apart. <button class="link" data-act="saved-sample">Show sample data</button></p>`}
  ${!groups.length && !searches.length ? empty('Nothing saved yet', 'Choose Save on any card in Explore. To keep a search, choose some filters there first.', html`<p><a class="btn primary" href="#/${p}/explore">Explore</a></p>`)
    : html`<section><h2>Saved searches <span class="count">${searches.length}</span></h2>${searches.length ? html`<ul class="searches cards">${searches.map(s => searchRow(app, s))}</ul>` : html`<p class="small">None yet. In Explore, choose some filters and then Save this search.</p>`}${x.searches.length >= SEARCH_LIMIT && html`<p class="small">You have ${SEARCH_LIMIT}, which is as many as you can keep.</p>`}</section>
    ${groups.map(g => html`<section><div class="split"><h2>${g.kind ? kinds[g.kind].many : 'Other'} <span class="count">${g.rows.length}</span></h2><button class="btn" data-act="exportsaved" data-kind="${g.kind || ''}">Download spreadsheet<span class="sr"> of saved ${g.kind ? kinds[g.kind].many.toLowerCase() : 'things'}</span></button></div>
      <ul class="saved-${g.kind || 'other'} cards">${g.rows.map(r => itemRow(app, g.kind, r))}</ul></section>`)}
    ${groups.length > 0 && html`<p class="small">Newest first. This order is not a ranking.</p>${groups.some(g => g.kind && g.rows.some(r => r.item && app.score(g.kind, r.item).state !== 'not-personalised')) && caveats(app)}`}`}</div>`;
}

function searchRow(app, s) {
  const p = app.profession, specs = app.filterSpecs(s.kind), kind = app.wordsFor(s.kind), ours = kind && kindsFor(app).includes(s.kind), f = readQuery(specs, s.query);
  // Counted now, from what is on the page. It is never kept, so it cannot be out of date.
  const n = ours ? filtered(app, s.kind, f).length : 0, about = kind ? activeOf(specs, f, app.items(s.kind), app.cat).map(a => a.label) : [];
  const pairs = sharedPairs(specs, s.query), open = !!kind && !!pageLink({ profession: p, page: 'explore', kind: s.kind, search: pairs }), error = app.searchError?.at === s.id && app.searchError.text;
  return html`<li class="card"><div class="split"><div><h3>${ours ? html`<a href="#/${p}/explore?${s.query}">${s.name}</a>` : s.name}</h3><p class="chips">${isSample(s.query) ? badge('fictional') : ''}${[kind?.many, ...about].filter(Boolean).map(chip)}</p></div><p>${ours ? html`<b>${plural(n, kind.one)}</b> now` : 'Not one of your lists at this stage'}</p></div>
    ${app.renaming === s.id && html`<form class="row" data-form="rename" data-id="${s.id}">${field('New name', html`<input name="rename" maxlength="60" autocomplete="off" value="${s.name}" ${error ? html`aria-invalid="true" aria-describedby="search-error"` : ''}>`)}<button class="btn primary">Save</button><button type="button" class="btn" data-act="rename-cancel" data-id="${s.id}">Cancel</button></form>${error && html`<p id="search-error" class="error">${error}</p>`}`}
    <div class="actions"><button class="btn" data-act="search-rename" data-id="${s.id}" data-key="rename-${s.id}">Rename<span class="sr"> ${s.name}</span></button>${open && html`<button class="btn" data-act="share" data-search="${s.id}" data-key="share-${s.id}">Share<span class="sr"> ${s.name}</span></button>`}<button class="btn quiet" data-act="search-drop" data-id="${s.id}">Delete<span class="sr"> ${s.name}</span></button></div>
    ${open ? f.q?.trim() && html`<p class="small">A shared link includes the words you typed: “${f.q.trim()}”.</p>` : html`<p class="small">This one cannot be shared, because it has a postcode in it or uses your own file.</p>`}</li>`;
}

function itemRow(app, kind, { id, item, name, note }) {
  const title = item ? app.mod.title(item) : name || 'Something you saved', result = item && app.score(kind, item), c = item && app.views.card(kind, item, result, app);
  const box = html`<label class="field"><span>Your note<span class="sr"> about ${title}</span></span><textarea rows="2" maxlength="${NOTE_LIMIT}" data-change="savednote" data-owner="${app.profession}" data-id="${id}" data-key="savednote-${id}">${note}</textarea></label>`;
  if (!item) return html`<li class="card gone"><div><h3>${title}</h3><p><b>No longer listed.</b> It may have left the published list, or come from a file that is not loaded now.</p>${!name && html`<p class="small">${id}</p>`}</div>${box}<div class="actions">${app.dropButton(id, title)}</div></li>`;
  return html`<li class="card ${item.fictional ? 'is-sample' : ''}"><div class="card-main"><div>${c.eyebrow && eyebrow(c.eyebrow)}<h3><a href="${c.href}">${title}</a></h3><p class="chips">${stagingMark(item)}${item.dataStatus !== 'confirmed' && badge(item.dataStatus)}${c.chips.filter(Boolean).map(chip)}</p></div>${app.mod.CRITERIA[kind]?.length > 0 && result.state !== 'not-personalised' && match(result, { to: app.prefsLink(kind) })}</div>
    ${whyHere(app, kind, item, 4)}${box}${c.locked ? html`<div class="actions"><a class="btn" href="${c.href}">Details</a>${app.keepButtons(kind, item, { drop: true })}</div>` : html`${!app.inList(kind, item) && !app.list(kind).order.includes(item.id) && html`<p class="small">${app.profession === 'medicine' ? 'Outside your current school or group' : 'Outside your current scheme'}, so it cannot go in this ranking.</p>`}${app.actions(kind, item, { saved: true })}`}</li>`;
}
