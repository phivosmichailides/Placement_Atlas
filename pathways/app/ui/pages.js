/* Pages shared by medicine and dentistry. Anything that differs comes from the profession module. */
import { html } from '../core/html.js?v=20261225134852-00a8442b34';
import { compareResults, compareScenarios } from '../core/score.js?v=20261225134852-00a8442b34';
import { DIMENSIONS, criteriaFor as forLevel, emphasisOf } from '../core/recommend.js?v=20261225134852-00a8442b34';
import { MARKS, readAmount, readMarks } from '../core/criteria.js?v=20261225134852-00a8442b34';
import { activeOf, findSearch, optionsOf, passes } from '../core/searches.js?v=20261225134852-00a8442b34';
import { decisionOf } from '../core/review.js?v=20261225134852-00a8442b34';
import { runPIA, runRankOrder } from '../core/allocation.js?v=20261225134852-00a8442b34';
import { miles, roundMiles, visitOrder } from '../core/geo.js?v=20261225134852-00a8442b34';
import { daysUntil, inWords, next, range, show, status } from '../core/dates.js?v=20261225134852-00a8442b34';
import * as M from '../professions/medicine.js?v=20261225134852-00a8442b34';
import * as D from '../professions/dentistry.js?v=20261225134852-00a8442b34';
import * as mv from './medicine.js?v=20261225134852-00a8442b34';
import * as dv from './dentistry.js?v=20261225134852-00a8442b34';
import { areasPanel, caveats, marks, marksFor, topPanel, whyHere } from './explain.js?v=20261225134852-00a8442b34';
import { regionRent } from './facts.js?v=20261225134852-00a8442b34';
import { calendarNote, dateRows, dateSources, datesDone } from './dates.js?v=20261225134852-00a8442b34';
import { TURNED } from '../core/explain.js?v=20261225134852-00a8442b34';
import { badge, chip, empty, eyebrow, field, match, onlyStaging, out, plural, select, stagingMark, timeline } from './parts.js?v=20261225134852-00a8442b34';

const NAMES = { medicine: 'Medicine', dentistry: 'Dentistry' };
export const h1 = (over, text, sub = '') => html`<header class="page-head"><div>${over && eyebrow(over)}<h1 tabindex="-1">${text}</h1>${sub && html`<p>${sub}</p>`}</div></header>`;

export function shell(app, body) {
  const p = app.profession, tabs = p && app.flags[p] ? app.mod.TABS : [], toast = app.toast, problem = p && (app.store.problem() || (app.staging && app.extras.problem())); app.toast = null;
  return html`<header class="top"><div class="top-row"><a class="brand" href="#/"><img src="/placement-atlas-globe.svg" alt="" width="30" height="30"><span>Placement Atlas</span></a>
      <nav class="switch" aria-label="Profession"><a href="/">Pharmacy</a>${Object.entries(NAMES).map(([k, n]) => html`<a href="#/${k}/overview" ${k === p ? html`aria-current="true"` : ''}>${n}</a>`)}</nav>
      <button class="icon" data-act="theme" aria-label="Switch between light and dark"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></button></div>
    ${tabs.length > 0 && html`<nav class="tabs" aria-label="${NAMES[p]}">${tabs.map(([id, label]) => html`<a href="#/${p}/${id}" ${app.page === id ? html`aria-current="page"` : app.staging && app.shared.some(x => x.id === app.page && x.under === id) ? html`aria-current="true"` : ''}>${label}</a>${app.staging && app.shared.filter(x => !x.under && (tabs.some(([t]) => t === x.after) ? x.after : tabs.at(-1)[0]) === id).map(x => html`<a href="#/${p}/${x.id}" data-staging ${app.page === x.id ? html`aria-current="page"` : ''}>${x.label}</a>`)}`)}<a href="#/${p}/data" ${app.page === 'data' ? html`aria-current="page"` : ''}>My data</a></nav>`}</header>
  <main id="main" class="wrap" tabindex="-1">
    ${app.staging && html`<p class="staging-bar" role="note" data-staging><b>Staging:</b> unfinished features and unpublished data. Not for real decisions. <a href="${app.stagingOff}">Turn staging off</a>${app.stagingNote && html` <span>${app.stagingNote}</span>`}</p>`}
    ${app.sample && html`<div class="sample-bar" role="note"><b>Sample data.</b> <span>These hospitals, practices and programmes are made up. Nothing here can be applied for.</span> <button class="btn" data-act="real">Back to real data</button></div>`}
    ${(p ? app.flags.testing[p] : Object.values(app.flags.testing).some(Boolean)) && html`<p class="test-bar" role="note"><b>Test version.</b> Something may be wrong, so check before you rely on it. <a href="mailto:placementatlas@hotmail.com?subject=Medicine%20and%20dentistry%20test">Tell us what you find</a></p>`}
    ${problem && html`<p class="notice" role="alert" data-problem>${problem}</p>`}${body}</main>
  ${toast && html`<div class="toast"><p role="alert">${toast}</p><button class="btn" data-act="shut">Close</button></div>`}
  <footer class="wrap foot"><p><b>Preview.</b> Placement Atlas is independent. It is not run by the NHS, UKFPO, Oriel or any foundation school, and it never sends anything to Oriel. Always check dates and rules at the official source.</p><p><a href="/privacy.html#medicine-dentistry">Privacy</a></p></footer>`;
}
export const failed = () => empty('The data did not load', 'Check your connection and reload the page. Your saved choices are safe on this device.');
export const broken = () => empty('This page did not open', 'Something went wrong on our side. Your saved choices are safe on this device. Try another tab, or reload.', html`<button class="btn" data-act="restage">Change my stage</button>`);
export const missing = app => empty('We cannot find that', 'It may have left the list, or it may be from a file that has been removed.', html`<a class="btn" href="#/${app.profession}/explore">Back to Explore</a>`);
export const closed = (app, saved) => html`${h1('', `${NAMES[app.profession]} is not open yet`, 'We are still building and checking it. The pharmacy planner is open to everyone.')}<p><a class="btn primary" href="/">Go to pharmacy</a></p>${app.flags.invites[app.profession] && html`<p class="small">Were you invited to test it? Open your invite link again in this browser.</p>`}
  ${saved && html`<section class="panel"><h2>Your saved choices</h2><p>Your choices from before are still on this device.</p><p class="row"><button class="btn" data-act="backup">Download a copy</button><button class="btn danger" data-act="wipe">Delete everything</button></p></section>`}`;

export function chooser(app, stores) {
  const list = [['medicine', 'Foundation schools, groups and programmes', 'For the UK Foundation Programme, starting August 2027.'], ['dentistry', 'Schemes, practices and Scottish vocational training', 'For dental foundation training, starting September 2027.']];
  return html`${h1('', 'What are you training as?', 'Each profession keeps its own preferences and rankings. You can switch at any time.')}
  <ul class="choices"><li><a href="/"><b>Pharmacy</b><span>Foundation pharmacist programmes</span><small>Opens the main Placement Atlas planner.</small></a></li>
    ${list.map(([k, t, d]) => html`<li class="${k}"><a href="#/${k}/overview"><b>${NAMES[k]}</b><span>${t}</span><small>${app.flags[k] ? stores[k].get().stage ? 'Carry on where you left off.' : d : 'Not open yet.'}</small></a></li>`)}</ul>`;
}
/** Someone who has never been here may have followed a link that a friend sent. Say that it has not been lost. */
function followed(app) {
  if (app.restaging) return '';
  const item = app.args[0] && app.cat.byId.get(app.args[0]), what = item ? html`<b>${app.mod.title(item)}</b>${item.fictional ? html` ${badge('fictional')}` : ''}` : ['explore', 'review'].includes(app.page) && app.query.size > 0 ? 'a list' : null;
  return what && html`<p class="notice" data-staging>The link you opened is to ${what}. Answer this first and it opens next.</p>`;
}
export function start(app) {
  return html`${h1(app.mod.name, 'Where are you up to?', 'We show what matters at your stage. You can change this later.')}
  ${app.staging && followed(app)}
  <ul class="stages">${app.mod.STAGES.map(s => html`<li><button data-act="stage" data-id="${s.id}"><b>${s.label}</b><span>${s.hint}</span></button></li>`)}</ul>`;
}

const stagePath = app => app.profession === 'medicine'
  ? [['applied', 'School'], ...(M.usesGroups(app.cat.byId.get(app.state.schoolId)) ? [['school', 'Group']] : []), ['group', 'Programme'], ['programme', 'Start']]
  : app.state.stage === 'scotland' ? [['scotland', 'Visits and matching'], ['practice', 'Start']] : [['applied', 'Scheme'], ['scheme', 'Practice'], ['practice', 'Start']];

/** Dates that apply to this person: their nation, and for dentistry their route. */
export function myDates(app) {
  const s = app.state, nation = app.cat.byId.get(s.schoolId)?.nation;
  return app.cat.timeline.filter(i => app.profession === 'medicine' ? !nation || !i.appliesTo || i.appliesTo.includes(nation) : s.stage === 'scotland' ? i.pathway === 'dvt' : s.stage === 'exploring' || i.pathway === 'dft');
}

/** The deadline that matters most at this stage. Smaller dates that come first are named under it. */
function keyDate(app, dates, now) {
  const s = app.state, ni = app.profession === 'medicine' && s.schoolId && !M.usesGroups(app.cat.byId.get(s.schoolId));
  const want = app.profession === 'medicine' ? { applied: ['school-preferences', 'school-allocation'], school: ni ? ['ni-programme-preferences', 'programme-results'] : ['group-preferences', 'group-results'], group: [ni ? 'ni-programme-preferences' : 'programme-preferences', 'programme-results'], programme: ['shadowing', 'start'] } : { applied: ['preferencing', 'offers', 'upgrades'], scheme: ['regions', 'start'], practice: ['start'], scotland: ['sc-visits', 'sc-preferences', 'sc-results', 'sc-clearing', 'sc-start'] };
  return (want[s.stage] || []).map(k => dates.find(d => d.id.endsWith(`:date:${k}`))).find(d => d && status(d, now) !== 'past') || null;
}

const matchPicker = app => {
  const s = app.state, stage = app.mod.STAGES.find(x => x.id === s.stage);
  if (!stage?.needs) return '';
  const schools = app.profession === 'medicine' ? app.cat.schools.filter(x => !x.fictional) : app.cat.schemes.filter(x => !x.fictional && x.inLatest);
  const groups = app.cat.groups.filter(g => g.schoolId === s.schoolId && !g.fictional), noun = app.profession === 'medicine' ? 'Your foundation school' : 'Your scheme';
  return html`<div class="row">${field(noun, select('schoolId', s.schoolId, [['', 'Choose…'], ...schools.map(x => [x.id, app.profession === 'medicine' ? x.name : `${x.region}: ${x.name}${x.kind === 'standard' ? '' : ` (${x.kindLabel})`}`])], 'match'))}
    ${stage.needs === 'group' && s.schoolId && groups.length > 0 && field('Your group', select('groupId', s.groupId, [['', 'Choose…'], ...groups.map(g => [g.id, g.name])], 'match'))}</div>`;
};

export function overview(app) {
  const s = app.state, p = app.profession, now = app.now(), dates = myDates(app);
  // Until a school is chosen, the big date is the one for England, Scotland and Wales. Northern Ireland's is in the list, as Scotland's are for dentists who are just looking.
  // Unpublished dates are in the list, marked. They never become the big one.
  const known = dates.filter(d => !d.staging), main = p === 'dentistry' ? known.filter(d => s.stage !== 'exploring' || d.pathway !== 'dvt') : s.schoolId ? known : known.filter(d => d.appliesTo?.join() !== 'Northern Ireland'), soonest = next(main, now), upcoming = keyDate(app, main, now) || soonest, stage = app.mod.STAGES.find(x => x.id === s.stage), path = stagePath(app);
  const at = s.stage === 'exploring' ? -1 : path.findIndex(([id]) => id === (s.stage === 'school' && !path.some(([x]) => x === 'school') ? 'group' : s.stage)), kind = focusOf(app), days = upcoming && daysUntil(status(upcoming, now) === 'open' || !upcoming.start ? upcoming.end || upcoming.start : upcoming.start, now);
  const rankKind = kind === 'scotland' ? 'trainers' : kind, ranked = app.list(rankKind).order.length;
  const asks = kind === 'groups' ? 'programmes' : kind; // there is nothing to ask about groups
  const todo = kind === 'scotland' ? [['scotland', 'Plan your visits and trainers', `${s.trainers.length} added`]] : [
    [`preferences?kind=${asks}`, Object.keys(app.prefs(asks).weights).length ? 'Adjust what matters to you' : 'Say what matters to you', !criteriaFor(app, asks).some(c => c.needsHome) ? 'Answer what you like and skip the rest' : s.home ? `Home: ${s.home.label}` : 'Add your postcode to compare distance'],
    [`explore?kind=${kind}`, `Explore ${app.mod.KINDS[kind].many.toLowerCase()}`, stage.needs && s.schoolId ? `Only those in ${app.cat.byId.get(s.groupId)?.name || app.cat.byId.get(s.schoolId)?.name}` : 'Everything we hold'],
    ['ranking', 'Build your order', ranked ? `${ranked} in your list` : 'Nothing in your list yet']];
  return html`${h1(app.mod.strap, stage.label, stage.hint)}
  <div class="panel"><ol class="path" aria-label="Your stage">${path.map(([, label], i) => html`<li class="${i < at ? 'done' : i === at ? 'now' : ''}" ${i === at ? html`aria-current="step"` : ''}>${label}</li>`)}</ol>${matchPicker(app)}<button class="link" data-act="restage">Change my stage</button></div>
  ${p === 'dentistry' && s.stage !== 'scotland' && dv.steps(s.stage === 'scheme' || s.stage === 'practice' ? 'practice' : 'scheme')}
  <div class="grid two">
    ${upcoming && html`<section class="panel hero"><p class="eyebrow">${status(upcoming, now) === 'open' ? 'Open now' : soonest === upcoming ? 'Next date' : 'Your next big date'}</p><p class="big">${days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `${days} days`}</p><h2>${upcoming.title}</h2><p>${range(upcoming)}${upcoming.status !== 'confirmed' ? html` ${badge(upcoming.status)}` : ''}</p>${soonest && soonest !== upcoming && html`<p class="small">Before that: ${soonest.title}, ${range(soonest)}.</p>`}</section>`}
    <section class="panel"><h2>What to do now</h2><ul class="todo">${todo.map(([to, text, sub]) => html`<li><a href="#/${p}/${to}"><b>${text}</b><span>${sub}</span></a></li>`)}</ul></section>
  </div>
  <section class="panel"><div class="split"><h2>Your dates</h2><button class="btn" data-act="calendar">Add to my calendar</button></div>${datesDone(app, dates)}${timeline(dates, app.cat, { now, extra: dateRows(app) })}${dateSources(app, dates)}${calendarNote(app)}
    ${p === 'dentistry' && !['scotland', 'practice'].includes(s.stage) && !dates.some(d => d.staging && d.appliesTo?.join() === 'Wales') /* then the dates are in the list, with their own note */ && html`<p class="notice">Interested in Wales? It has also run its own offer for rural practices, with separate dates. We could not confirm the 2027 dates, so check ${out('https://heiw.nhs.wales/education-and-training/dental/training-programmes/dental-foundation-training/dft-national-recruitment', 'Health Education and Improvement Wales')}.</p>`}
    <p class="small">UK time. ${p === 'medicine' ? html`From the ${out(app.cat.sources['ukfp-timeline']?.url, 'UKFPO timeline')}, which is still being added to.` : html`From the ${out(app.cat.sources['dft-timeline']?.url, 'DFT timeline')} and ${out(app.cat.sources['scot-dvt']?.url, 'NHS Education for Scotland')}.`} Checked ${show(Object.values(app.cat.sources).filter(x => !x.staging).map(x => x.retrieved).filter(Boolean).sort()[0])}.</p></section>`;
}

/* Explore ------------------------------------------------------------------------------------------------------- */
/** The lists that apply to this person. Northern Ireland has no groups. */
export const kindsFor = app => Object.keys(app.mod.KINDS).filter(k => k !== 'groups' || M.usesGroups(app.cat.byId.get(app.view.schoolId)));
const focusOf = app => { const focus = app.mod.STAGES.find(s => s.id === app.view.stage)?.focus; return focus === 'groups' && !kindsFor(app).includes('groups') ? 'programmes' : focus; };
/** Questions we hold an answer to: a fact that nothing in the list has is not asked about (`held`). Until practices are listed, distance would only cost someone their postcode. */
export const criteriaFor = (app, kind) => forLevel((app.staging ? app.mod.ALL_CRITERIA : app.mod.CRITERIA)[kind], { staging: app.staging }).filter(c => app.profession !== 'dentistry' || !c.needsHome || (kind === 'practices' && app.sample) || app.cat.practices.some(p => !p.fictional)).filter(c => !c.held || app.cat[app.mod.KINDS[kind].table].some(c.held));
export const kindOf = app => { const kinds = kindsFor(app), asked = app.query.get('kind'), focus = focusOf(app); return kinds.includes(asked) ? asked : app.sample ? kinds.at(-1) : kinds.includes(focus) ? focus : kinds[0]; };
/** Sample mode covers made-up groups, programmes and practices. Everything else on the site is real, and must not sit under the sample banner. */
export function showsRealData(app) {
  const kind = kindOf(app), item = app.args[0] && app.cat.byId.get(app.args[0]);
  if (['overview', 'allocation', 'scotland', 'visits', 'data', 'import'].includes(app.page)) return true;
  return ['explore', 'ranking', 'preferences', 'review', 'setup'].includes(app.page) ? kind === 'schools' || kind === 'schemes' : !!item && !item.fictional;
}
const haystack = new WeakMap();
function words(item, app) {
  if (!haystack.has(item)) haystack.set(item, [item.name, item.code, item.region, item.nation, item.area, item.postcode, item.kindLabel, ...(item.towns || []).map(t => t.name), ...(item.medicalSchools || []),
    ...(item.posts || []).flatMap(p => [p.title, p.employer, app.cat.byId.get(p.siteId)?.name, M.specialtyName(p.specialty)]), app.cat.byId.get(item.schoolId)?.name, app.cat.byId.get(item.groupId)?.name, ...(item.facilities ? app.cat.schemePractices.filter(l => l.practiceId === item.id).map(l => app.cat.byId.get(l.schemeId)?.name) : [])].filter(Boolean).join(' ').toLowerCase());
  return haystack.get(item);
}
/** What a list holds under these filters, without working out any match. */
export function filtered(app, kind, f = app.filters) {
  // The older pages have one group in the address, beside the filters. In the newer ones it is a filter like the rest.
  const group = !app.staging && kind === 'programmes' && app.query.get('group'), terms = String(f.q || '').toLowerCase().split(/\s+/).filter(Boolean), specs = app.filterSpecs(kind).filter(s => [f[s.id]].flat().some(Boolean));
  return app.items(kind).filter(i => {
    if (group && i.groupId !== group) return false;
    if (!f.hidden && app.state.hidden[i.id]) return false;
    if (!specs.every(s => passes(s, i, f[s.id], app.cat))) return false;
    if (terms.length) { const text = words(i, app); if (!terms.every(t => text.includes(t))) return false; }
    return true;
  });
}
export function results(app, kind, f = app.filters) {
  const ctx = app.ctx(), kept = filtered(app, kind, f).map(item => ({ item, result: app.score(kind, item) }));
  const name = i => i.code || `${i.region || ''} ${i.name}`;
  const distance = i => i.posts ? M.travel(i, app.cat, ctx.home).furthest : i.towns ? Math.min(...i.towns.map(t => miles(ctx.home, t) ?? Infinity)) : miles(ctx.home, i);
  const lastRank = i => { const y = i.history && Object.keys(i.history).sort().at(-1); return y ? i.history[y].last ?? Infinity : Infinity; };
  const sort = f.sort || 'match';
  const byName = (a, b) => name(a.item).localeCompare(name(b.item), 'en', { numeric: true });
  if (sort === 'distance' && ctx.home) { const d = new Map(kept.map(x => [x.item.id, distance(x.item) ?? Infinity])); kept.sort((a, b) => d.get(a.item.id) - d.get(b.item.id) || byName(a, b)); }
  else if (sort === 'filled' && kind === 'schemes') kept.sort((a, b) => lastRank(a.item) - lastRank(b.item) || byName(a, b));
  else if (sort === 'name') kept.sort(byName);
  else kept.sort((a, b) => compareResults(a.result, b.result) || byName(a, b));
  return kept;
}
/** The older pages: one choice for each filter. */
function filterFields(app, kind) {
  const f = app.filters, items = app.items(kind);
  return app.filterSpecs(kind).filter(s => !(s.id === 'group' && app.query.get('group'))).map(s => s.flag
    ? html`<label class="check"><input type="checkbox" name="${s.id}" data-change="filter" ${f[s.id] ? 'checked' : ''}> ${s.label}</label>` : field(s.label, select(s.id, f[s.id], [['', 'Any'], ...optionsOf(s, items, app.cat)])));
}
/** The newer pages: as many choices as someone likes. Each filter opens and closes, and stays as it was left (data-hold, in app.js). */
function facets(app, kind) {
  const items = app.items(kind), f = app.filters;
  return html`<div class="facets" data-staging>${app.filterSpecs(kind).map(s => { const chosen = f[s.id] || [];
    if (s.flag) return html`<label class="check"><input type="checkbox" data-change="facet" data-id="${s.id}" data-key="facet-${s.id}" value="1" ${chosen.length ? 'checked' : ''}> ${s.label}</label>`;
    const options = optionsOf(s, items, app.cat);
    if (s.single) return html`<label class="field"><span>${s.label}</span><select data-change="facet" data-id="${s.id}" data-key="facet-${s.id}">${[['', 'Any'], ...options].map(([v, l]) => html`<option value="${v}" ${String(chosen[0] ?? '') === String(v) ? 'selected' : ''}>${l}</option>`)}</select></label>`;
    if (!options.length) return '';
    return html`<details data-hold="${kind}-${s.id}" ${chosen.length || options.length < 5 ? 'open' : ''}><summary>${s.label}${chosen.length > 0 && html` <span class="count">${chosen.length} chosen</span>`}</summary>
      <div class="options" role="group" aria-label="${s.label}" data-hold="${kind}-${s.id}-list"><p class="small">${s.every ? 'Shows those with all you choose.' : 'Shows those with any you choose.'}</p>${options.map(([v, l]) => html`<label class="check"><input type="checkbox" data-change="facet" data-id="${s.id}" value="${v}" data-key="facet-${s.id}-${v}" ${chosen.includes(String(v)) ? 'checked' : ''}> ${l}</label>`)}</div></details>`; })}</div>`;
}
/** The filters in use, each with a button to take it off, and a way to keep them. */
function inUse(app, kind) {
  const active = activeOf(app.filterSpecs(kind), app.filters, app.items(kind), app.cat); if (!active.length && !app.filters.sort) return '';
  const same = findSearch(app.extras.get().searches, app.searchQuery(kind)), error = app.searchError?.at === 'new' && app.searchError.text;
  return html`<div class="in-use" data-staging>${active.length > 0 && html`<div role="group" aria-label="Filters in use" tabindex="-1" data-key="in-use"><ul class="chips">${active.map(a => html`<li><button type="button" class="chip" data-act="unfilter" data-id="${a.id}" data-value="${a.value}">${a.label}<span class="sr"> (remove)</span> <span aria-hidden="true">×</span></button></li>`)}</ul></div>`}
    ${same ? html`<p class="small">Saved as <a href="#/${app.profession}/saved" data-key="search-kept">${same.name}</a>.</p>`
    : app.naming ? html`<form class="row" data-form="savesearch">${field('Name for this search', html`<input name="searchname" maxlength="60" autocomplete="off" ${error ? html`aria-invalid="true" aria-describedby="search-error"` : ''}>`)}<button class="btn primary">Save</button><button type="button" class="btn" data-act="search-cancel">Cancel</button></form>${error && html`<p id="search-error" class="error">${error}</p>`}`
    : html`<button type="button" class="btn" data-act="search-name" data-key="search-name">Save this search</button>`}</div>`;
}
export function explore(app) {
  const kind = kindOf(app), p = app.profession, all = app.items(kind), stage = app.mod.STAGES.find(s => s.id === app.view.stage), kinds = kindsFor(app).map(k => [k, app.mod.KINDS[k]]), f = app.filters;
  const tabs = html`<nav class="segments" aria-label="What to explore">${kinds.map(([k, d]) => html`<a href="#/${p}/explore?kind=${k}" ${k === kind ? html`aria-current="true"` : ''}>${d.many}</a>`)}</nav>`;
  const head = h1('', app.mod.KINDS[kind].many, kind === 'practices' ? 'A scheme offer does not come with a practice. These lists show where a scheme has trained people before.' : kind === 'schemes' ? 'Schemes that took trainees in 2025. The 2027 list was not out when we last checked, on 24 December 2026.' : '');
  if (!all.length) return html`${head}${tabs}${kind === 'practices' ? dv.noPractices(app) : mv.nothingYet(kind, app)}`;
  const found = results(app, kind), shown = found.slice(0, app.limit), group = app.staging ? f.group?.length === 1 && f.group[0] : app.query.get('group'), personal = found.some(r => r.result.state !== 'not-personalised'), used = Object.entries(f).some(([k, v]) => v && k !== 'sort') || group;
  const sorts = [...(app.mod.CRITERIA[kind]?.length ? [['match', personal ? 'Best match first' : 'Standard order']] : [['match', 'Standard order']]), ['name', 'A to Z'], ...(app.state.home && kind !== 'groups' && kind !== 'schemes' ? [['distance', 'Nearest first']] : []), ...(kind === 'schemes' ? [['filled', 'Filled earliest in 2025']] : [])];
  const canMap = points(app).length > 0, notes = marksFor(app, found, (f.sort || 'match') === 'match'), areas = kind === 'schemes' && D.regions(app.cat).filter(([key]) => !f.region?.length || f.region.includes(key)).map(r => r[1]);
  // At staging the ones that cannot be placed are not run on after the weakest match, as if they came last. Order by name or distance means what it says, so nothing is set apart there.
  const apart = app.staging && (f.sort || 'match') === 'match' && found.some(r => r.result.state === 'scored'), partOf = r => apart && PARTS[r.result.state] ? r.result.state : null, unplaced = apart ? found.filter(r => r.result.state === 'insufficient').length : 0;
  const listed = [null, ...Object.keys(PARTS)].map(part => ({ part, cards: shown.flatMap((r, i) => partOf(r) === part ? [cardView(kind, r.item, r.result, app, notes[i])] : []) })).filter(x => x.cards.length);
  return html`${head}${tabs}
  <div class="explore"><form class="panel filters" role="search" aria-label="Filter ${app.mod.KINDS[kind].many.toLowerCase()}" data-form="none" ${app.staging ? html`data-hold="filters"` : ''}>
      ${field('Search', html`<input type="search" name="q" data-change="filter" value="${f.q || ''}" autocomplete="off" ${app.staging ? 'maxlength=100' : ''} placeholder="${kind === 'programmes' ? 'Code, hospital or specialty' : 'Name or place'}">`)}
      ${app.staging ? facets(app, kind) : filterFields(app, kind)}<label class="check"><input type="checkbox" name="hidden" data-change="filter" ${f.hidden ? 'checked' : ''}> Show ones I have hidden</label>
      ${used && html`<a class="btn quiet" href="#/${p}/explore?kind=${kind}" data-act="clear">Clear filters</a>`}</form>
    <section aria-label="Results"><div class="split found"><p ${app.staging ? '' : html`aria-live="polite"` /* there, app.js says it after each change */}><b>${plural(found.length, app.mod.KINDS[kind].one)}</b>${group ? ` in ${app.cat.byId.get(group)?.name}` : stage?.needs && app.view.schoolId ? ` in ${app.cat.byId.get(app.view.groupId || app.view.schoolId)?.name}` : ''}</p>
        <div class="row">${app.staging && found.length > 0 && html`<a class="btn" data-staging data-key="review" href="#/${p}/review?${app.listQuery(kind)}">One at a time</a>`}${canMap && html`<button class="btn" data-act="map" data-key="map" aria-pressed="${app.mapOn}">${app.mapOn ? 'Hide map' : 'Show map'}</button>`}${field('Sort', select('sort', f.sort || 'match', sorts))}</div></div>
      ${app.staging && inUse(app, kind)}
      ${canMap && app.mapOn && html`<div class="map tall" data-map></div>`}
      ${!personal && app.mod.CRITERIA[kind]?.length > 0 && html`<p class="notice"><a href="${app.prefsLink(kind)}">Say what matters to you</a> to see how each one fits, and why.${app.staging && html` <span data-staging>Or <a href="${app.setupLink(kind)}">answer one question at a time</a>.</span>`}</p>`}
      ${areas && regionRent(app, areas)}${personal && caveats(app)}
      ${unplaced > 0 && html`<p class="notice" data-staging>${plural(unplaced, app.mod.KINDS[kind].one)} here ${unplaced === 1 ? 'has' : 'have'} too little known to place, so ${unplaced === 1 ? 'it is' : 'they are'} apart, after the rest. That does not count against ${unplaced === 1 ? 'it' : 'them'}.</p>`}
      ${shown.length ? listed.map(({ part, cards }) => part ? html`<section class="apart" data-staging aria-labelledby="apart-${part}"><h2 id="apart-${part}">${PARTS[part][0]}</h2><p>${PARTS[part][1]}</p><ul class="cards">${cards}</ul></section>` : html`<ul class="cards">${cards}</ul>`) : empty('Nothing matches', 'Try fewer filters.', html`<button class="btn" data-act="clear">Clear filters</button>`)}
      ${found.length > shown.length && html`<p class="more"><button class="btn" data-act="more">Show ${Math.min(30, found.length - shown.length)} more</button> <span class="small">${shown.length} of ${found.length}</span></p>`}</section></div>`;
}
/** Said where the walk through the list gets to the ones that have no place in the order. */
export const NOT_PLACED = 'Not enough is known to place this one. It comes here because it has no place in the order, not because it is a weaker match.';
/** The parts of the list that are not in the order of the match, each under a heading of its own. */
const PARTS = {
  insufficient: ['Not enough known to place', 'Less than half of what you asked about is known for these, so they have no place in the order. They are not below the others. Look at them yourself.'],
  excluded: ['Ruled out by you', 'These do not meet a must-have you set.']
};
/** What a card says first: what it is, where, and the facts that matter most. */
export const cardTop = (item, c, mark = '') => html`<div>${eyebrow(c.eyebrow)}<h2><a href="${c.href}">${c.title}</a></h2>${c.sub && html`<p class="small">${c.sub}</p>`}
      <p class="chips">${stagingMark(item)}${item.dataStatus !== 'confirmed' && badge(item.dataStatus)}${c.chips.filter(Boolean).map(chip)}${mark}</p></div>`;
/** What they decided in "One at a time". */
const DECIDED = { yes: 'You saved this', maybe: 'Left for later', no: 'You hid this' };
const decided = (app, id) => { const d = app.staging && decisionOf(id, app.marks()); return d ? html`<span class="decided" data-staging>${DECIDED[d]}</span>` : ''; };
function cardView(kind, item, result, app, notes) {
  const c = app.views.card(kind, item, result, app), criteria = app.mod.CRITERIA[kind]?.length;
  return html`<li class="card ${item.fictional ? 'is-sample' : ''} ${app.state.hidden[item.id] ? 'is-hidden' : ''}" ${onlyStaging(item.staging)}><div class="card-main">${cardTop(item, c, decided(app, item.id))}${criteria && result.state !== 'not-personalised' ? match(result, { to: app.prefsLink(kind) }) : ''}</div>
    ${c.body}${result.reasons.length > 0 && html`<p class="why">${result.failed.length ? `Ruled out: ${result.failed.map(x => x.text).join('; ')}.` : result.reasons.filter(r => r.direction !== 'neutral').slice(0, 2).map(r => html`<span class="${r.direction}">${r.text}</span>`)}</p>`}${marks(notes)}${whyHere(app, kind, item)}
    ${c.locked ? html`<div class="actions"><a class="btn" href="${c.href}">Details</a>${app.keepButtons(kind, item)}${app.showAgain(item)}</div>` : app.actions(kind, item)}</li>`;
}
export function points(app) {
  if (app.page === 'programme') { const i = app.cat.byId.get(app.args[0]); return i ? mv.programmeMap(i, app) : []; }
  if (app.page === 'school') return mv.schoolMap(app.cat.byId.get(app.args[0]) || { towns: [] });
  if (app.page === 'scheme') { const i = app.cat.byId.get(app.args[0]); return i ? dv.schemeMap(i, app) : []; }
  if (app.page === 'practice') { const i = app.cat.byId.get(app.args[0]); return i?.lat ? [i] : []; }
  if (app.page !== 'explore' || app.sample) return [];
  const kind = kindOf(app), rows = results(app, kind).map(r => r.item);
  if (kind === 'schools') return rows.flatMap(s => { const t = s.towns.filter(x => x.lat); return t.length ? [{ name: s.name, note: `Middle of ${t.length} listed towns`, lat: t.reduce((a, x) => a + x.lat, 0) / t.length, lng: t.reduce((a, x) => a + x.lng, 0) / t.length, href: `#/medicine/school/${encodeURIComponent(s.id)}` }] : []; });
  if (kind === 'practices') return rows.filter(r => r.lat).map(r => ({ ...r, href: `#/dentistry/practice/${encodeURIComponent(r.id)}` }));
  if (kind === 'programmes') { const by = new Map(); for (const r of rows) for (const id of new Set(r.posts.map(x => x.siteId))) { const s = app.cat.byId.get(id); if (s?.lat) by.set(id, { ...s, n: (by.get(id)?.n || 0) + 1 }); } return [...by.values()].map(s => ({ ...s, size: Math.sqrt(s.n) / 2, note: `${plural(s.n, 'programme')} with a placement here` })); }
  return [];
}

/* Compare ------------------------------------------------------------------------------------------------------- */
export function compare(app) {
  const items = app.compared.map(id => app.cat.byId.get(id)).filter(Boolean), kind = Object.keys(app.mod.KINDS).find(k => items.length && app.cat[app.mod.KINDS[k].table].includes(items[0]));
  const own = kind ? items.filter(i => app.cat[app.mod.KINDS[kind].table].includes(i)) : [];
  return html`${h1('', 'Side by side', 'Up to four at a time. If a fact is missing, it is not in the sources we hold.')}
  ${own.length ? html`<div class="scroll" tabindex="0" role="region" aria-label="Comparison table"><table class="compare"><thead><tr><td></td>${own.map(i => html`<th scope="col"><a href="${app.views.card(kind, i, app.score(kind, i), app).href}">${app.mod.title(i)}</a>${i.fictional ? badge('fictional') : ''}${stagingMark(i)}<button class="link" data-act="compare" data-id="${i.id}">Remove<span class="sr"> ${app.mod.title(i)}</span></button></th>`)}</tr></thead><tbody>${app.views.compareRows(kind, own, app)}</tbody></table></div>`
    : empty('Nothing to compare yet', 'Choose Compare on any card in Explore.', html`<a class="btn primary" href="#/${app.profession}/explore">Explore</a>`)}
  ${own.some(i => app.score(kind, i).state !== 'not-personalised') && caveats(app)}
  ${scenarios(app, kind || kindOf(app))}`;
}
function scenarios(app, kind) {
  const saved = app.state.scenarios.filter(s => s.kind === kind); if (saved.length < 1 || !app.mod.CRITERIA[kind]?.length) return '';
  const all = [{ id: 'now', name: 'Now', prefs: app.saved(kind) }, ...saved.slice(-3)], rows = compareScenarios(app.items(kind), app.criteria(kind), all.map(s => ({ ...s, prefs: app.settled(kind, s.prefs) })), app.ctx(), 8);
  return html`<section class="panel"><h2>What if your priorities changed?</h2><p>Where each ${app.mod.KINDS[kind].one} lands under the versions you saved.</p><div class="scroll" tabindex="0" role="region" aria-label="Scenario table"><table><thead><tr><th scope="col">${app.mod.KINDS[kind].one}</th>${all.map(s => html`<th scope="col">${s.name}</th>`)}</tr></thead><tbody>${rows.slice(0, 15).map(r => html`<tr><th scope="row">${app.mod.title(r.item)}</th>${r.positions.map(x => html`<td>${x ?? 'Not scored'}</td>`)}</tr>`)}</tbody></table></div></section>`;
}

/* Ranking ------------------------------------------------------------------------------------------------------- */
export function ranking(app) {
  const p = app.profession, kinds = kindsFor(app), kind = kindOf(app), l = app.list(kind), k = app.mod.KINDS[kind], rows = l.order.map(id => ({ id, item: app.cat.byId.get(id) }));
  const eligible = new Set(app.items(kind).map(i => i.id)), key = app.listKey(kind), wide = app.listKey(kind, { ...app.view, schoolId: null, groupId: null }), from = key !== wide && app.state.lists[wide]?.order.filter(id => eligible.has(id) && !l.order.includes(id)).length;
  const text = { schools: html`Put all ${app.items('schools').length} in order. Oriel ${out('https://foundationprogramme.nhs.uk/programmes/2-year-foundation-programme/ukfp/how-to-apply-on-oriel/preferences/', 'asks for every school')}, by midday on 10 February 2027. Leaving one out here does not stop you being placed there.`, groups: 'Rank every group in your school.', programmes: 'Rank as many as you can. If none of your choices has room, you are placed at random in what is left.', schemes: D.HIDE_NOTE.schemes, practices: 'Your region will send its own form and dates. Use this list to get ready.' }[kind];
  return html`${h1('', `Rank your ${k.many.toLowerCase()}`, text)}<nav class="segments" aria-label="Which list">${kinds.map(x => html`<a href="#/${p}/ranking?kind=${x}" ${x === kind ? html`aria-current="true"` : ''}>${app.mod.KINDS[x].many} <span class="count">${app.list(x).order.length}</span></a>`)}</nav>
  ${from > 0 && html`<p class="notice">${plural(from, 'choice')} from your earlier list ${from === 1 ? 'is' : 'are'} here too. <button class="link" data-act="bring" data-kind="${kind}" data-from="${wide}">Bring ${from === 1 ? 'it' : 'them'} over</button></p>`}
  ${rows.length ? html`<div class="row tools">${app.mod.CRITERIA[kind]?.length > 0 && html`<button class="btn" data-act="suggest" data-kind="${kind}" data-key="suggest">Suggest an order</button>`}<button class="btn" data-act="undo" data-key="undo" ${app.undo?.key === key ? '' : 'disabled'}>Undo</button><button class="btn primary" data-act="exportlist" data-kind="${kind}">Download spreadsheet</button><button class="btn" data-act="print">Print</button></div>
    <p class="small">Placement Atlas does not send this to Oriel. You need to enter it there yourself, and press Save.</p>
    <ol class="ranked">${rows.map(({ id, item }, i) => { const r = item && app.score(kind, item), name = item ? app.mod.title(item) : 'No longer in the list';
      return html`<li data-drag="${id}" data-kind="${kind}" draggable="true" class="${item && eligible.has(id) ? '' : 'gone'}"><span class="grip" aria-hidden="true">⠿</span><input class="pos" type="number" inputmode="numeric" min="1" max="${rows.length}" value="${i + 1}" data-change="position" data-kind="${kind}" data-id="${id}" data-key="pos-${id}" aria-label="Position of ${name}">
        <div class="what"><b>${item ? html`<a href="${app.views.card(kind, item, r, app).href}">${name}</a>` : name}</b> ${item?.fictional ? badge('fictional') : ''}${stagingMark(item)}<span class="small">${!item ? id : !eligible.has(id) ? 'Outside your current school, group or scheme' : kind === 'programmes' ? item.posts.map(x => x.specialty ? M.specialtyName(x.specialty) : x.title || '?').join(' · ') : item.region || item.nation || item.area || item.postcode || ''}</span>
          <input class="note" data-change="note" data-owner="${p}" data-list="${key}" data-kind="${kind}" data-id="${id}" value="${l.notes[id] || ''}" placeholder="Add a note" aria-label="Note about ${name}" maxlength="2000"></div>
        <div class="side">${r?.state === 'scored' && html`<span class="small">${r.band}</span>`}${l.manual[id] && html`<button class="link" data-act="unfix" data-kind="${kind}" data-id="${id}">Placed by you<span class="sr">. Let suggestions move ${name}</span></button>`}
          <span class="arrows"><button data-act="up" data-kind="${kind}" data-id="${id}" data-key="up-${id}" aria-label="Move ${name} up" ${i ? '' : 'disabled'}>↑</button><button data-act="down" data-kind="${kind}" data-id="${id}" data-key="down-${id}" aria-label="Move ${name} down" ${i < rows.length - 1 ? '' : 'disabled'}>↓</button><button data-act="rank" data-kind="${kind}" data-id="${id}" data-key="drop-${id}" aria-label="Remove ${name}">×</button></span></div></li>`; })}</ol>`
    : empty('Your list is empty', `Add ${k.many.toLowerCase()} from Explore, then put them in order here.`, html`<p class="row"><a class="btn primary" href="#/${p}/explore?kind=${kind}">Explore ${k.many.toLowerCase()}</a></p>`)}
  ${rows.some(r => r.item && app.score(kind, r.item).state === 'scored') && caveats(app)}
  ${(() => { const n = app.items(kind).filter(i => app.state.hidden[i.id] && !l.order.includes(i.id)).length; return n > 0 && app.profession === 'medicine' && html`<p class="notice">${plural(n, 'one', 'ones')} you hid ${n === 1 ? 'is' : 'are'} not in this list. ${app.mod.HIDE_NOTE[kind]}</p>`; })()}
  ${eligible.size > rows.length && html`<p class="more"><button class="btn" data-act="addall" data-kind="${kind}" data-key="addall">Add all ${eligible.size} to the end</button> <span class="small">${kind === 'schools' && rows.length ? `You have ranked ${rows.length} of ${eligible.size}. ` : ''}Leaves out any you have hidden. ${kind === 'schemes' ? 'Only do this if you would accept every one.' : ''}</span></p>`}`;
}

/* Preferences --------------------------------------------------------------------------------------------------- */
export const homeForm = app => html`<form class="panel" data-form="home"><h2>Where is home?</h2>${app.state.home ? html`<p>Distances start from <b>${app.state.home.label}</b>. <button type="button" class="link" data-act="homeclear">Remove</button></p>` : ''}
  <div class="row">${field('Postcode', html`<input name="postcode" autocomplete="postal-code" value="${app.homeTried || ''}" ${app.homeError ? html`aria-invalid="true" aria-describedby="home-error"` : ''}>`)}<button class="btn primary" data-key="home-save">${app.state.home ? 'Change' : 'Save'}</button></div>${app.homeError && html`<p id="home-error" class="error">${app.homeError}</p>`}
  <p class="small">We send only the postcode to postcodes.io, an open UK postcode service, and keep a rough location on this device.</p></form>`;
/** One mark for each thing listed. Radio buttons, so the Tab key goes from one to the next and the arrows choose. */
const marksControl = (c, kind, options, answer) => { const marks = readMarks(answer), areas = [...new Set(options.map(o => o[2] || ''))];
  return html`<div class="marks">${areas.map(area => html`<div>${area && html`<p class="eyebrow">${area}</p>`}${options.filter(o => (o[2] || '') === area).map(([v, label]) => html`<div class="mark-row" role="radiogroup" aria-label="${c.label}: ${label}"><span>${label}</span>${MARKS.map(([m, say]) => html`<label><input type="radio" name="mark-${c.id}-${v}" value="${m}" data-change="mark" data-kind="${kind}" data-id="${c.id}" data-option="${v}" data-key="mark-${c.id}-${v}-${m}" ${(marks.get(v) || 'fine') === m ? 'checked' : ''}> ${say}</label>`)}</div>`)}</div>`)}</div>`; };
const amountControl = (c, kind, answer) => { const { value, more } = readAmount(answer), at = html`data-change="amount" data-kind="${kind}" data-id="${c.id}"`;
  return html`<div class="amount"><label class="field"><span>${c.label}, in ${c.unit}</span><input type="number" inputmode="decimal" min="0" step="any" name="amount-${c.id}" value="${value}" ${at} data-key="amount-${c.id}"></label>${c.more && html`<label class="check"><input type="checkbox" name="more-${c.id}" ${more ? 'checked' : ''} ${at} data-key="more-${c.id}"> ${c.more}</label>`}</div>`; };
const pressed = (act, kind, id, options, on, key) => options.map(([v, label]) => html`<button type="button" class="pick" data-act="${act}" data-kind="${kind}" data-id="${id}" data-value="${v}" data-key="${key}-${id}-${v}" aria-pressed="${!!on(v)}">${label}</button>`);
/** How much one answer matters. */
export const weightOf = (c, kind, p, words = 'How much does it matter?') => html`<div class="weights" role="group" aria-label="How much does ${c.label.toLowerCase()} matter?"><span>${words}</span>${pressed('weight', kind, c.id, [[0, 'Ignore'], [1, 'A little'], [3, 'Quite a bit'], [5, 'A lot']], v => (p.weights[c.id] ?? 0) === v, 'w')}</div>`;
/** One question, with the control its kind of answer needs, and how much it matters once it is answered. */
export function question(c, kind, p, app, { weigh = true } = {}) {
  const options = c.options === 'regions' ? D.regions(app.cat) : c.options, a = p.answers[c.id], on = v => Array.isArray(a) ? a.includes(v) : a === v, answered = Array.isArray(a) ? a.length : a;
  return html`<fieldset class="panel question" ${onlyStaging(c.stage)}><legend>${c.question}</legend>${c.type === 'marks' ? marksControl(c, kind, options, a) : c.type === 'amount' ? amountControl(c, kind, a) : html`<div class="picks">${pressed('pick', kind, c.id, options, on, 'pick')}</div>`}
      ${answered && weigh ? weightOf(c, kind, p) : ''}</fieldset>`;
}
/** Turn everything about, say, the commute up or down at once. Only the areas they have answered something in. */
export function emphasis(kind, criteria, p) {
  const used = DIMENSIONS.filter(d => criteria.some(c => c.dimension === d.id && !c.ruleOnly && p.weights[c.id] > 0 && p.answers[c.id]?.length)); if (!used.length) return '';
  return html`<section class="panel" data-staging><h2>Turn a whole area up or down</h2><p>This changes how much all your answers in that area count, without changing the answers.</p>${used.map(d => html`<div class="weights" role="group" aria-label="${d.label}"><span><b>${d.label}</b></span>${pressed('emphasis', kind, d.id, TURNED, v => emphasisOf(p, d.id) === v, 'e')}</div>`)}</section>`;
}
/** The kinds there is something to ask about, and the one being asked about now. */
const askable = app => kindsFor(app).filter(k => app.mod.CRITERIA[k].length);
export const asking = app => { const kinds = askable(app); return kinds.includes(app.query.get('kind')) ? app.query.get('kind') : kinds.includes(kindOf(app)) ? kindOf(app) : kinds[0]; };
/** The must-haves they have, each with a way to take it off, and the ones they could add. */
export const mustList = (app, kind, criteria, p) => html`<ul class="plain">${p.hard.map((r, i) => { const c = criteria.find(x => x.id === r.id); return (c || !app.mod.ALL_CRITERIA[kind].find(x => x.id === r.id)?.stage) && html`<li ${onlyStaging(c?.stage)}>${c?.mustLabel} <b>${c?.mustOptions.find(o => o[0] === r.value)?.[1] || r.value}</b> <button class="link" data-act="unhard" data-kind="${kind}" data-index="${i}">Remove</button></li>`; })}</ul>`;
export const mustOptions = criteria => html`<option value="">Choose…</option>${criteria.filter(c => c.must).map(c => html`<optgroup label="${c.mustLabel}" ${onlyStaging(c.stage)}>${c.mustOptions.map(([v, label]) => html`<option value="${c.id}|${v}">${label}</option>`)}</optgroup>`)}`;
/** Said once: these answers were given to older questions. Nobody should wonder where they came from, or why two of them share a weight. */
function readOver(app, kind, criteria, p) {
  const own = app.saved(kind).answers, read = criteria.filter(c => c.carry && !Object.hasOwn(own, c.id) && Object.hasOwn(p.answers, c.id)); if (!app.staging || !read.length) return '';
  const split = read.filter(c => p.shared?.[c.id]).map(c => c.label), list = split.length > 1 && `${split.slice(0, -1).join(', ')} and ${split.at(-1)}`;
  return html`<p class="notice" data-staging>Some answers here were read from your earlier ones, so check them.${list && ` ${list} came from the same earlier answers, so together they count for as much as those did, until you change one.`}</p>`;
}
export function preferences(app) {
  const kinds = askable(app), kind = asking(app), p = app.prefs(kind), criteria = criteriaFor(app, kind);
  const saved = app.state.scenarios.filter(s => s.kind === kind);
  return html`${h1('', 'What matters to you', 'Answer what you like and skip the rest. Anything you skip is left out.')}
  <nav class="segments" aria-label="Preferences for">${kinds.map(k => html`<a href="#/${app.profession}/preferences?kind=${k}" ${k === kind ? html`aria-current="true"` : ''}>${app.mod.KINDS[k].many}</a>`)}</nav>
  ${app.sample && html`<p class="notice">These are your own answers. Changes here stay when you leave the sample data.</p>`}
  ${app.staging && html`<p class="notice" data-staging>Would you rather have one question at a time? <a href="${app.setupLink(kind)}">${app.extras.get().setup[kind] ? 'Go through the guided set-up again' : 'Use the guided set-up'}</a></p>`}
  ${readOver(app, kind, criteria, p)}
  ${criteria.some(c => c.needsHome) && homeForm(app)}
  ${criteria.filter(c => !c.ruleOnly).map(c => question(c, kind, p, app))}
  ${app.staging && html`${areasPanel(app, kind, criteria, p, pressed)}${topPanel(app, kind, criteria, p)}`}
  ${criteria.some(c => c.must) && html`<section class="panel"><h2>Must-haves</h2><p>These rule options out. If a fact is not published, we keep the option and tell you.</p>${mustList(app, kind, criteria, p)}
    ${field('Add a must-have', html`<select data-change="hard" data-kind="${kind}" name="hard">${mustOptions(criteria)}</select>`)}</section>`}
  <section class="panel"><h2>Save this version</h2><p>Keep a few versions, such as “near family” and “best rotations”, and compare what each one puts first.</p>${saved.length > 0 && html`<ul class="plain">${saved.map(s => html`<li><b>${s.name}</b> <button class="link" data-act="usescenario" data-id="${s.id}">Use</button> <button class="link" data-act="dropscenario" data-id="${s.id}">Delete</button></li>`)}</ul>`}
    <div class="row">${field('Name', html`<input name="scenario" maxlength="60">`)}<button class="btn" data-act="savescenario" data-kind="${kind}">Save version</button>${saved.length > 0 && html`<a class="btn" href="#/${app.profession}/compare">Compare versions</a>`}</div></section>
  <section class="panel"><h2>How the match works</h2><p>We compare each option with your answers, and count the ones you said matter more for more. If something is not published, it counts as neither for nor against, and we show the range it could fall in. If more than half is missing, we do not score it.</p><p><b>It is about you.</b> It does not measure how good the training is, or how likely you are to get it.</p>
    <p><a class="btn primary" href="#/${app.profession}/explore?kind=${kind}">See ${app.mod.KINDS[kind].many.toLowerCase()}</a></p></section>`;
}

/* How places are decided ---------------------------------------------------------------------------------------- */
const OPTIONS = { A: 'Ashdale', B: 'Brookmere', C: 'Cliffside', D: 'Dunmoor' };
/** 80 made-up applicants whose first choices lean towards Ashdale, always the same so the example is repeatable. */
export function crowd() {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 79 }, (_, i) => { const w = { A: 4, B: 2.4, C: 1.6, D: 1 }; return { id: `p${i}`, preferences: Object.keys(w).map(k => [k, rnd() ** (1 / w[k])]).sort((a, b) => b[1] - a[1]).map(x => x[0]) }; });
}
export function trial(profession, rank, prefs) {
  const others = crowd().map((a, i) => ({ ...a, rank: i + 1 < rank ? i + 1 : i + 2 })), you = { id: 'you', rank, preferences: prefs }, capacity = { A: 20, B: 20, C: 20, D: 20 };
  return (profession === 'medicine' ? runPIA : runRankOrder)([...others, you], capacity);
}
export function allocation(app) {
  const med = app.profession === 'medicine', t = app.trial, r = trial(app.profession, t.rank, t.prefs), mine = r.placed.you, rules = app.cat.rules.filter(x => med || x.pathway === 'dft');
  const skipped = r.log.find(x => x.id === 'you' && x.option === null && x.skipped);
  return html`${h1('', med ? 'School, then group, then programme' : 'Scheme first, practice later', med ? 'Your rank is a random number, not a score. What you control is your order.' : 'Your SJT rank and your order decide the scheme. The region decides the practice.')}
  ${!med && dv.steps('')}
  <section class="panel"><h2>The rules</h2><ul class="ticks">${rules.map(x => html`<li ${onlyStaging(x.staging)}>${x.text}${stagingMark(x)} <span class="small">${out(app.cat.sources[x.src]?.url, 'Source')}</span></li>`)}</ul></section>
  <section class="panel"><h2>Try it with made-up people</h2><p>80 invented applicants, four invented places with 20 posts each. Ashdale is popular. Move your rank and your order to see what the rule does.</p>
    <div class="row">${field(`Your rank: ${t.rank} of 80`, html`<input type="range" min="1" max="80" value="${t.rank}" data-change="trial-rank" data-key="trial-rank" name="trialrank">`)}${[0, 1, 2, 3].map(i => field(`Choice ${i + 1}`, select(`trial${i}`, t.prefs[i], Object.entries(OPTIONS), 'trial-pref')))}</div>
    <p class="outcome" aria-live="polite"><b>${mine ? `You get ${OPTIONS[mine.option]}, your ${['first', 'second', 'third', 'fourth'][mine.choice - 1]} choice.` : 'You are not placed.'}</b> ${med ? (mine?.pass === 1 ? 'Your first choice still had room when your rank came up in the first pass.' : skipped ? `${OPTIONS[skipped.skipped]} was full when your rank came up. You waited for the second pass, after everyone else's first choices.` : '') : 'You were offered the highest choice that still had a post when your rank came up.'}</p>
    <p class="small">This shows how the rule works. It cannot tell you what will happen to you.</p></section>
  ${med ? html`<section class="panel"><h2>What this means for your order</h2><p>Put them in the order you want them. Under this rule, first choices are handled before anything else, so a very popular first choice can cost you a popular second one. Whether that is worth it is your call.</p><p>For programmes, a short list is a risk. If nothing on it has room, you are placed at random in a programme that is still empty.</p><p>In Northern Ireland there is no group step. You rank programmes straight after the school result.</p></section>`
    : html`<section class="panel"><h2>Before you mark one Not Wanted</h2><p>You will never be offered a scheme you marked Not Wanted, even if nothing else is left. Rank every scheme you would accept.</p><p>Going for Scotland? The rules are different. <a href="#/dentistry/scotland">See the Scottish steps</a>.</p></section>`}`;
}

/* Load a file --------------------------------------------------------------------------------------------------- */
export function importPage(app) {
  const p = app.pending;
  const cols = p?.header ? [['', 'Not in this file'], ...p.header.map((h, i) => [i, h?.trim() || `Column ${i + 1}`])] : [];
  return html`${h1('', 'Use the spreadsheet from Oriel', 'Once programme ranking opens, Oriel lets you download your list. Load it here to compare and rank it. The file stays on this device.')}
  <section class="panel"><h2>Choose your file</h2><p>Excel (.xlsx) or CSV. We never ask for your Oriel password, and you should never give it to anyone.</p><label class="btn primary file">Choose a file<input type="file" accept=".xlsx,.csv,.xls" data-change="file" name="file"></label>${p?.error && html`<p class="error" role="alert">${p.error}</p>`}</section>
  ${p?.sheets && html`<section class="panel"><h2>Check the columns</h2><p>${p.name}. We guessed these from the headings. Change any that are wrong.</p><div class="row">${p.sheets.length > 1 && field('Sheet', select('sheet', p.sheet, p.sheets.map((s, i) => [i, s.name]), 'sheet'))}
      ${[['code', 'Programme code'], ['title', 'Title'], ['group', 'Group'], ['school', 'Foundation school'], ['places', 'Places'], ['employer1', 'F1 employer'], ['employer2', 'F2 employer']].map(([k, label]) => field(label, select(k, p.columns.fields[k], cols, 'column')))}</div>
      <div class="row">${[1, 2].flatMap(y => [1, 2, 3].map(o => field(`F${y}, placement ${o}`, select(`post:${y}:${o}`, p.columns.posts.find(x => x.year === y && x.order === o && x.what === 'specialty')?.column, cols, 'postcolumn'))))}</div>
      ${p.columns.unused.length > 0 && html`<p class="small">Kept, but not used for matching: ${p.columns.unused.map(i => p.header[i]).join(', ')}.</p>`}</section>
    ${p.table && html`<section class="panel"><h2>${plural(p.table.programmes.length, 'programme')} found</h2>${p.table.issues.length > 0 && html`<details open><summary>${plural(p.table.issues.length, 'thing')} to check</summary><ul class="plain">${p.table.issues.slice(0, 30).map(i => html`<li>Row ${i.line}: ${i.text}</li>`)}${p.table.issues.length > 30 && html`<li>and ${p.table.issues.length - 30} more</li>`}</ul></details>`}
      <div class="scroll" tabindex="0" role="region" aria-label="First rows"><table class="preview"><thead><tr><th scope="col">Code</th><th scope="col">Group</th><th scope="col">Placements</th></tr></thead><tbody>${p.table.programmes.slice(0, 5).map(r => html`<tr><th scope="row">${r.code}</th><td>${r.group || 'Not given'}</td><td>${r.posts.map(x => x.title || 'Not given').join(' · ') || 'None found'}</td></tr>`)}</tbody></table></div>
      ${field('Which foundation school is this?', select('pendingschool', p.schoolId || '', [['', 'Use the file, or not sure'], ...app.cat.schools.filter(s => !s.fictional && Object.keys(s.firstPreferences || {}).length).map(s => [s.id, s.name])], 'pendingschool'))}
      <p class="row"><button class="btn primary" data-act="confirmimport">Load ${plural(p.table.programmes.length, 'programme')}</button><button class="btn" data-act="cancelimport">Cancel</button></p></section>`}`}
  ${app.imports.length > 0 && html`<section class="panel"><h2>Files on this device</h2><ul class="plain">${app.imports.map(i => html`<li><b>${i.name}</b> · ${plural(i.rows, 'programme')} · loaded ${show(i.loadedAt.slice(0, 10))} ${i.issues.length ? `· ${plural(i.issues.length, 'thing')} to check` : ''} <button class="link" data-act="dropimport" data-id="${i.id}">Remove</button>${i.changes && html`<br><span class="small">Since the copy before: ${[['new', i.changes.added], ['gone', i.changes.removed], ['changed', i.changes.changed]].filter(([, x]) => x.length).map(([w, x]) => `${x.length} ${w} (${x.slice(0, 5).join(', ')}${x.length > 5 ? '…' : ''})`).join('; ') || 'nothing changed'}. Your ranking has been kept.</span>`}</li>`)}</ul></section>`}`;
}

/* Dentistry only ------------------------------------------------------------------------------------------------ */
/** Someone may have planned a visit to a made-up practice before that was stopped. */
export const realVisits = app => Object.entries(app.state.visits).filter(([id]) => !app.cat.byId.get(id)?.fictional);
const visitRow = (app, id, v, place, extra) => html`<li class="panel visit"><div class="split">${app.page === 'visits' ? html`<h2>${place?.name || 'No longer listed'}</h2>` : html`<h3>${place?.name || 'No longer listed'}</h3>`}<button class="link" data-act="${id.startsWith('trainer:') ? 'trainer-drop' : 'visit-drop'}" data-id="${id}">Remove<span class="sr"> ${place?.name}</span></button></div><p class="small">${place?.postcode || place?.place || ''}${place?.rural ? ' · Rural' : ''}${miles(app.state.home, place) != null ? ` · ${roundMiles(miles(app.state.home, place))} miles in a straight line` : ''}</p>
  <div class="row">${field('When', html`<input type="datetime-local" name="when" max="2099-12-31T23:59" value="${v.when}" data-key="when-${id}" data-change="visit" data-owner="dentistry" data-id="${id}">`)}${field('Where are you up to?', html`<select name="state" data-key="state-${id}" data-change="visit" data-owner="dentistry" data-id="${id}">${[['', 'Not contacted'], ['asked', 'Asked'], ['booked', 'Booked'], ['done', 'Visited']].map(([k, l]) => html`<option value="${k}" ${v.state === k ? 'selected' : ''}>${l}</option>`)}</select>`)}</div>
  ${field('Notes', html`<textarea name="note" data-key="visit-note-${id}" data-change="visit" data-owner="dentistry" data-id="${id}" rows="3" maxlength="2000">${v.note}</textarea>`)}${extra}</li>`;
export function visits(app) {
  const rows = realVisits(app).map(([id, v]) => ({ id, v, place: app.cat.byId.get(id) || app.state.trainers.find(t => t.id === id) })), order = visitOrder(app.state.home || rows.find(r => r.place?.lat)?.place, rows.map(r => ({ ...r, lat: r.place?.lat, lng: r.place?.lng })));
  return html`${h1('', 'Practice visits', 'Keep dates, notes and questions together. For DFT, check first that your region is happy for you to contact practices.')}
  ${rows.length ? html`<div class="row"><button class="btn" data-act="visit-calendar">Add visits to my calendar</button></div>${rows.length > 2 && html`<p class="notice">A sensible order by distance${app.state.home ? ` from ${app.state.home.label}` : ''}: ${order.map(o => o.place?.name).filter(Boolean).join(', then ')}.</p>`}<ul class="visits">${rows.map(r => visitRow(app, r.id, r.v, r.place))}</ul>` : empty('No visits yet', 'Open a practice and choose Plan a visit. For Scotland, add trainers on the Scotland page.', html`<a class="btn primary" href="#/dentistry/explore?kind=practices">Explore practices</a>`)}`;
}
export function scotland(app) {
  const s = app.state, now = app.now(), l = app.list('trainers'), dates = app.cat.timeline.filter(i => i.pathway === 'dvt'), rules = app.cat.rules.filter(r => r.pathway === 'dvt');
  return html`${h1('Scotland', 'Dental Vocational Training', 'In Scotland you match with a trainer, not a scheme. You visit first, then both sides rank each other.')}
  <section class="panel"><div class="split"><h2>The steps</h2><span class="small">${out(app.cat.sources['scot-dvt']?.url, 'Official page')}</span></div>${datesDone(app, dates)}${timeline(dates, app.cat, { now, extra: dateRows(app) })}${dateSources(app, dates)}</section>
  <section class="panel"><h2>The rules</h2><ul class="ticks">${rules.map(x => html`<li ${onlyStaging(x.staging)}>${x.text}${stagingMark(x)}</li>`)}</ul><p class="small">${out(app.cat.sources['scot-dvt-handbook']?.url, 'Applicant handbook')}</p></section>
  <form class="panel" data-form="trainer"><h2>Your trainers</h2><p>The list of trainers is only open to applicants, so add the ones you are interested in as you find them.</p><div class="row">${field('Trainer or practice', html`<input name="trainer" maxlength="120" autocomplete="off">`)}${field('Town, or postcode for distance', html`<input name="place" maxlength="120" autocomplete="off">`)}<label class="check"><input type="checkbox" name="rural"> Rural practice</label><button class="btn primary">Add</button></div><p class="small">Rural practices open for visits on 21 May 2027, three days before the rest, and can appoint directly.</p></form>
  ${s.trainers.length > 0 && html`<div class="row"><button class="btn" data-act="visit-calendar">Add visits to my calendar</button></div>`}
  ${s.trainers.length > 0 && html`<ul class="visits">${s.trainers.map(t => visitRow(app, t.id, s.visits[t.id] || { when: '', state: '', note: '' }, t, html`<div><button class="btn ${l.order.includes(t.id) ? 'on' : ''}" data-act="trainer-rank" data-key="seven-${t.id}" data-id="${t.id}" aria-pressed="${l.order.includes(t.id)}">${l.order.includes(t.id) ? 'In my seven' : 'Add to my seven'}<span class="sr">: ${t.name}</span></button></div>`))}</ul>
    <section class="panel"><div class="split"><h2>My seven <span class="count">${l.order.length} of 7</span></h2><button class="btn" data-act="exportlist" data-kind="trainers" ${l.order.length ? '' : 'disabled'}>Download</button></div>
      ${l.order.length ? html`<ol class="ranked">${l.order.map((id, i) => { const t = s.trainers.find(x => x.id === id); return html`<li data-drag="${id}" data-kind="trainers" draggable="true"><span class="grip" aria-hidden="true">⠿</span><b class="posn">${i + 1}</b><div class="what"><b>${t?.name}</b><span class="small">${t?.place}</span></div><span class="arrows"><button data-act="up" data-kind="trainers" data-id="${id}" data-key="up-${id}" aria-label="Move ${t?.name} up" ${i ? '' : 'disabled'}>↑</button><button data-act="down" data-kind="trainers" data-id="${id}" data-key="down-${id}" aria-label="Move ${t?.name} down" ${i < l.order.length - 1 ? '' : 'disabled'}>↓</button></span></li>`; })}</ol>` : html`<p>Nothing ranked yet.</p>`}</section>`}`;
}

/* My data ------------------------------------------------------------------------------------------------------- */
export function data(app) {
  const cat = app.cat, s = Object.entries(cat.sources).filter(([k]) => !['sample', 'import'].includes(k));
  return html`${h1('', 'Your choices and our sources')}
  <section class="panel"><h2>Your choices</h2><p>Saved on this device only, and kept apart from pharmacy and ${app.profession === 'medicine' ? 'dentistry' : 'medicine'}. Clearing your browser deletes them, so keep a copy.</p><p class="row"><button class="btn primary" data-act="backup">Download a copy</button><label class="btn file">Restore a copy<input type="file" accept="application/json,.json" data-change="restore" name="restore"></label><button class="btn danger" data-act="wipe">Delete everything</button></p></section>
  <section class="panel"><h2>What we hold</h2><ul class="plain">${cat.releases.map(r => html`<li ${onlyStaging(r.staging)}><b>${r.title}</b> ${badge(r.dataStatus)}${stagingMark(r)}<br><span class="small">${r.scope}</span></li>`)}</ul></section>
  <section class="panel"><h2>Where it comes from</h2><div class="scroll" tabindex="0" role="region" aria-label="Sources"><table><thead><tr><th scope="col">Source</th><th scope="col">Publisher</th><th scope="col">Checked</th></tr></thead><tbody>${s.map(([, x]) => html`<tr ${onlyStaging(x.staging)}><th scope="row">${x.url ? out(x.url, x.title) : x.title} ${stagingMark(x)}</th><td>${x.publisher}</td><td>${show(x.retrieved)}</td></tr>`)}</tbody></table></div>
    <p class="small">Dental Hub material is used under the ${out('https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/', 'Open Government Licence v3.0')}. Place locations come from postcodes.io and contain OS data © Crown copyright and database right, Royal Mail data © Royal Mail copyright and database right, and National Statistics data © Crown copyright and database right.</p></section>`;
}
