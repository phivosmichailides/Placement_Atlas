/* Router, state and events. Views are pure functions that return escaped HTML; every change goes through the store. */
import { html } from '../core/html.js?v=20261225010022-1b400cf9bc';
import { createStore, PROFESSIONS } from '../core/store.js?v=20261225010022-1b400cf9bc';
import { flagsFor } from '../core/flags.js?v=20261225010022-1b400cf9bc';
import { join, load } from '../core/catalogue.js?v=20261225010022-1b400cf9bc';
import { scoreItem } from '../core/score.js?v=20261225010022-1b400cf9bc';
import * as rank from '../core/ranking.js?v=20261225010022-1b400cf9bc';
import { findPostcode } from '../core/geo.js?v=20261225010022-1b400cf9bc';
import { parseCSV, toCSV } from '../core/csv.js?v=20261225010022-1b400cf9bc';
import { readXLSX } from '../core/xlsx.js?v=20261225010022-1b400cf9bc';
import { compareImports, findHeader, guessColumns, readTable, toRelease } from '../core/import.js?v=20261225010022-1b400cf9bc';
import { calendar } from '../core/dates.js?v=20261225010022-1b400cf9bc';
import * as idb from '../core/idb.js?v=20261225010022-1b400cf9bc';
import * as M from '../professions/medicine.js?v=20261225010022-1b400cf9bc';
import * as D from '../professions/dentistry.js?v=20261225010022-1b400cf9bc';
import * as mv from './medicine.js?v=20261225010022-1b400cf9bc';
import * as dv from './dentistry.js?v=20261225010022-1b400cf9bc';
import * as pages from './pages.js?v=20261225010022-1b400cf9bc';
import { calendarFile } from './parts.js?v=20261225010022-1b400cf9bc';
import { drawMap } from './map.js?v=20261225010022-1b400cf9bc';

// If the browser blocks storage, saving fails and the page says so. A full store can still be read and cleared.
const storage = (() => { try { window.localStorage.getItem('x'); return window.localStorage; } catch { return { getItem: () => null, setItem() { throw new Error('storage is blocked'); }, removeItem() {} }; } })();
const flags = flagsFor(location.hostname, location.search, storage);
const root = document.getElementById('app'), live = document.getElementById('live');
const PRO = { medicine: { mod: M, views: mv }, dentistry: { mod: D, views: dv } };
const stores = Object.fromEntries(PROFESSIONS.map(p => [p, createStore(storage, p)]));
const cats = {}, imports = [];

export const app = {
  flags, profession: null, page: '', args: [], query: new URLSearchParams(), now: () => new Date(),
  sample: false, limit: 30, filters: {}, pending: null, undo: null, toast: null, waiting: null, mapOn: false, trial: { rank: 40, prefs: ['A', 'B', 'C', 'D'] },
  get mod() { return PRO[this.profession].mod; }, get views() { return PRO[this.profession].views; }, get store() { return stores[this.profession]; },
  get state() { return this.store.get(); }, get cat() { return cats[this.profession]; }, imports,
  /** What the lists should show. Sample mode swaps in the made-up school or scheme and touches nothing saved for real ones. */
  get view() { return this.sample ? { ...this.state, stage: 'exploring', schoolId: this.profession === 'medicine' ? 'med:sample:school' : 'den:sample:scheme', groupId: null } : this.state; },
  /** Items being compared. Sample ones are kept apart, and only until the page closes. */
  sampleCompare: [],
  get compared() { return this.sample ? this.sampleCompare : this.state.compare.filter(id => !this.cat.byId.get(id)?.fictional); },
  criteria(kind) { return pages.criteriaFor(this, kind); },
  prefs(kind) { return this.state.prefs[kind] || { weights: {}, answers: {}, hard: [] }; },
  ctx() { return { cat: this.cat, home: this.state.home }; },
  score(kind, item, prefs = this.prefs(kind)) { return scoreItem(item, this.criteria(kind), prefs, this.ctx()); },
  items(kind) {
    const all = this.mod.eligible(kind, this.view, this.cat);
    return kind === 'schools' || kind === 'schemes' ? all : all.filter(i => !!i.fictional === this.sample);
  },
  listKey(kind, state = this.view) { return this.mod.listKey(kind, state, this.cat) + (this.sample && !['schools', 'schemes', 'trainers'].includes(kind) ? ':sample' : ''); },
  list(kind) { return this.state.lists[this.listKey(kind)] || rank.emptyList(); },
  /** Oriel lists some programmes with no places left. They can be read about, not ranked. */
  canRank(kind, item) { if (item.fictional && (!this.sample || kind === 'schools' || kind === 'schemes')) return false; return kind === 'practices' ? D.canRankPractice(item, this.cat) : item.places !== 0; },
  actions(kind, item) {
    const ranked = this.list(kind).order.includes(item.id), compared = this.compared.includes(item.id), hidden = this.state.hidden[item.id];
    return html`<div class="actions">
      ${ranked || this.canRank(kind, item) ? html`<button class="btn ${ranked ? 'on' : 'primary'}" data-act="rank" data-kind="${kind}" data-key="rank-${item.id}" data-id="${item.id}" aria-pressed="${ranked}">${ranked ? 'In my ranking' : 'Add to ranking'}</button>` : ''}
      <button class="btn ${compared ? 'on' : ''}" data-act="compare" data-key="compare-${item.id}" data-id="${item.id}" aria-pressed="${compared}">${compared ? 'Comparing' : 'Compare'}</button>
      <button class="btn quiet" data-act="hide" data-key="hide-${item.id}" data-id="${item.id}" aria-pressed="${!!hidden}">${hidden ? 'Show again' : 'Hide'}</button></div>`;
  }
};

const say = text => { live.textContent = ''; requestAnimationFrame(() => { live.textContent = text; }); };
const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
const today = () => new Date().toISOString().slice(0, 10);

function route() {
  const [path, query] = (location.hash.replace(/^#\/?/, '') || '').split('?'), parts = path.split('/').filter(Boolean).map(p => { try { return decodeURIComponent(p); } catch { return p; } });
  app.profession = PROFESSIONS.includes(parts[0]) ? parts[0] : null; app.page = parts[1] || 'overview'; app.args = parts.slice(2); app.query = new URLSearchParams(query || '');
}

async function ensure(profession) {
  if (cats[profession]) return;
  const releases = await load(profession, { held: flags.held });
  let own = [];
  try { own = profession === 'medicine' ? await idb.allImports() : []; } catch { /* no IndexedDB: loading a file still works until the page closes */ }
  imports.splice(0, imports.length, ...own);
  cats[profession] = join([...releases, ...own.map(o => structuredClone(o.release))], profession);
  cats[profession].base = releases;
}
const rebuild = () => { cats.medicine = Object.assign(join([...cats.medicine.base, ...imports.map(o => structuredClone(o.release))], 'medicine'), { base: cats.medicine.base }); };

const DRAFTS = ['trainer', 'place', 'rural', 'postcode', 'scenario'];
const emptied = (...names) => { for (const n of names) { const el = root.querySelector(`main [name=${n}]`); if (el) { el.value = ''; el.checked = false; } } };
let lastPath = null, filtersFor = null, drawn = null, drawing = false, opener = null, back = null;
/** A name for a button that is the same after the page is drawn again. */
const NAMED = ['act', 'id', 'kind', 'value', 'index'], signature = el => NAMED.map(k => el.dataset[k] ?? '').join('|');
const keyOf = el => el?.dataset?.key || (el?.dataset?.act ? `act:${signature(el)}` : null);
const byKey = key => key.startsWith('act:') ? [...root.querySelectorAll('[data-act]:not(:disabled)')].find(el => `act:${signature(el)}` === key) : root.querySelector(`[data-key="${CSS.escape(key)}"]:not(:disabled)`);
/** Where the keyboard goes when the button that was used has gone, or can no longer be used. Never to a button that would change something if Enter is pressed again. */
function nearby(key, within, at) {
  const moved = /^(?:up|down)-(.*)$/.exec(key)?.[1], rows = within ? root.querySelectorAll(`main .${within} > li`) : [];
  return (moved && byKey(`pos-${moved}`)) || (rows.length && rows[Math.min(at, rows.length - 1)].querySelector('input, select, a')) || root.querySelector('h1');
}
async function render({ focus = false } = {}) {
  route();
  const path = location.hash.split('?')[0], fresh = path !== lastPath, active = document.activeElement, key = keyOf(active) || (active?.name && active.closest('main') ? `name:${active.name}` : null), caret = active?.selectionStart;
  if (app.profession) document.documentElement.dataset.profession = app.profession; else delete document.documentElement.dataset.profession;
  let body;
  if (!app.profession) body = pages.chooser(app, stores);
  else if (!flags[app.profession]) body = pages.closed(app, stores[app.profession].saved());
  else {
    try { await ensure(app.profession); } catch (error) { console.error(error); root.innerHTML = String(pages.shell(app, pages.failed())); return; }
    if (app.sample && pages.showsRealData(app)) { app.sample = false; app.filters = {}; }
    // A made-up item opened from a bookmark, a reload or the Back button brings the sample banner with it.
    else if (!app.sample && app.cat.byId.get(app.args[0])?.fictional) { app.sample = true; app.filters = {}; }
    // Filters belong to one list. Coming back to the same list keeps them.
    if (app.page === 'explore') { const place = `${app.profession}:${pages.kindOf(app)}:${app.sample}`; if (place !== filtersFor) { app.filters = {}; app.mapOn = false; filtersFor = place; } }
    try { body = !app.state.stage && app.page !== 'data' ? pages.start(app) : page(); }
    catch (error) { console.error(error); body = pages.broken(); }
  }
  // Text typed into a form but not sent yet stays when the same page is drawn again.
  const typed = drawn === location.hash ? DRAFTS.flatMap(n => { const el = root.querySelector(`main [name=${n}]`); return el ? [[n, el.value, el.checked]] : []; }) : [];
  const li = active?.closest?.('main li'), at = li ? [...li.parentElement.children].indexOf(li) : -1, within = li?.parentElement.classList[0];
  drawing = true; try { root.innerHTML = String(pages.shell(app, body)); } finally { drawing = false; } // a box that is removed while in use reports a change; it is saved already
  for (const [n, value, checked] of typed) { const el = root.querySelector(`main [name=${n}]`); if (el) { el.value = value; el.checked = checked; } }
  document.title = `${root.querySelector('h1')?.textContent || 'Preview'} · Placement Atlas`;
  const tab = root.querySelector('.tabs [aria-current]'); if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - tab.parentElement.offsetLeft - (tab.parentElement.clientWidth - tab.offsetWidth) / 2;
  const mapNode = root.querySelector('[data-map]');
  if (mapNode) drawMap(mapNode, pages.points(app), { home: app.state.home, label: `Map: ${root.querySelector('h1')?.textContent}` });
  if (fresh || focus) { if (lastPath !== null) { scrollTo(0, 0); root.querySelector('h1')?.focus({ preventScroll: true }); } }
  else if (key) { const el = key.startsWith('name:') ? root.querySelector(`main [name="${CSS.escape(key.slice(5))}"]`) : byKey(key) || nearby(key, within, at); el?.focus({ preventScroll: true }); if (el && caret != null && el.setSelectionRange) try { el.setSelectionRange(caret, caret); } catch { /* not a text field */ } }
  if (back) { (byKey(back) || root.querySelector('h1'))?.focus({ preventScroll: true }); back = null; }
  lastPath = path; drawn = location.hash;
}

function page() {
  const { page: p, args, profession } = app;
  if (profession === 'medicine' && (p === 'programme' || p === 'school')) {
    const item = app.cat.byId.get(args[0]);
    return item ? mv[p](item, app) : pages.missing(app);
  }
  if (profession === 'dentistry' && (p === 'scheme' || p === 'practice')) { const item = app.cat.byId.get(args[0]); return item ? dv[p](item, app) : pages.missing(app); }
  const view = { overview: pages.overview, explore: pages.explore, compare: pages.compare, ranking: pages.ranking, preferences: pages.preferences, allocation: pages.allocation, data: pages.data,
    ...(profession === 'medicine' ? { import: pages.importPage } : { visits: pages.visits, scotland: pages.scotland }) }[p];
  return view ? view(app) : pages.missing(app);
}

const setList = (kind, change, note) => { const key = app.listKey(kind), before = app.list(kind); app.undo = { key, before }; app.store.update(s => ({ lists: { ...s.lists, [key]: change(before) } })); if (note) say(note); };
const nameOf = id => { const i = app.cat.byId.get(id) || app.state.trainers.find(t => t.id === id); return i?.name || i?.code || 'Item'; };

const ACTS = {
  theme() { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; try { storage.setItem('atlas-pathways-theme', t); } catch { /* not saved */ } },
  stage(el) { app.sample = false; const needs = app.mod.STAGES.find(s => s.id === el.dataset.id)?.needs; app.store.update(s => ({ stage: el.dataset.id, ...(!needs && { schoolId: null, groupId: null }) })); location.hash = `#/${app.profession}/overview`; },
  restage() { app.store.update({ stage: null }); },
  sample() { app.sample = true; app.filters = {}; say('Showing sample data. None of it is real.'); const kind = app.profession === 'medicine' ? 'programmes' : 'practices'; location.hash = `#/${app.profession}/explore?kind=${kind}`; },
  real() { app.sample = false; app.filters = {}; say('Back to real data.'); if (app.cat.byId.get(app.args[0])?.fictional) location.hash = `#/${app.profession}/explore?kind=${app.profession === 'medicine' ? 'programmes' : 'practices'}`; },
  rank(el) { const { kind, id } = el.dataset; const has = app.list(kind).order.includes(id), item = app.cat.byId.get(id); if (!has && item?.fictional && !app.canRank(kind, item)) return; setList(kind, l => has ? rank.remove(l, id) : rank.add(l, id), has ? `${nameOf(id)} removed from your ranking.` : `${nameOf(id)} added to your ranking.`); },
  compare(el) {
    const id = el.dataset.id, has = app.compared.includes(id), keep = list => { if (app.sample) app.sampleCompare = list; else app.store.update({ compare: list }); }, table = i => ['schools', 'groups', 'programmes', 'schemes', 'practices'].find(t => app.cat[t].includes(app.cat.byId.get(i)));
    if (has) { keep(app.compared.filter(x => x !== id)); return; }
    const same = app.compared.filter(x => table(x) === table(id));
    if (same.length >= 4) { say('You can compare four at a time. Remove one first.'); app.toast = 'You can compare four at a time. Remove one first.'; return; }
    if (app.compared.length && !same.length) app.toast = 'This starts a new comparison, because you can only compare the same kind of thing.';
    keep([...same, id]); say(`${nameOf(id)} added to compare.`);
  },
  hide(el) { app.store.update(s => { const hidden = { ...s.hidden }; if (hidden[el.dataset.id]) delete hidden[el.dataset.id]; else hidden[el.dataset.id] = true; return { hidden }; }); say('Updated.'); },
  /** Drawing the page again removes the message. Focus goes back to the button that led to it. */
  shut() { back = opener || 'none'; },
  async more() { const next = root.querySelectorAll('.cards > li').length; app.limit += 30; await render(); root.querySelectorAll('.cards > li')[next]?.querySelector('a')?.focus({ preventScroll: true }); return true; },
  map() { app.mapOn = !app.mapOn; },
  clear() { app.filters = {}; app.limit = 30; },
  up(el) { setList(el.dataset.kind, l => rank.step(l, el.dataset.id, -1), `${nameOf(el.dataset.id)} moved up.`); },
  down(el) { setList(el.dataset.kind, l => rank.step(l, el.dataset.id, 1), `${nameOf(el.dataset.id)} moved down.`); },
  unfix(el) { setList(el.dataset.kind, l => rank.release(l, el.dataset.id), 'This one can move when you ask for a suggested order.'); },
  suggest(el) {
    const kind = el.dataset.kind, results = app.list(kind).order.map(id => app.cat.byId.get(id)).filter(Boolean).map(i => ({ id: i.id, r: app.score(kind, i) })).filter(x => x.r.state === 'scored').sort((a, b) => b.r.mid - a.r.mid || a.id.localeCompare(b.id));
    setList(kind, l => rank.applySuggestion(l, results.map(x => x.id)), 'Order updated from your preferences. Anything you placed by hand stayed put.');
  },
  addall(el) { const kind = el.dataset.kind, ids = app.items(kind).filter(i => !app.state.hidden[i.id] && app.canRank(kind, i)).map(i => i.id); setList(kind, l => ids.reduce((x, id) => x.order.includes(id) ? x : { ...x, order: [...x.order, id] }, l), `${ids.length} in your ranking.`); },
  bring(el) { const from = app.state.lists[el.dataset.from], ok = new Set(app.items(el.dataset.kind).map(i => i.id)); setList(el.dataset.kind, l => rank.bring(l, from, from.order.filter(id => ok.has(id))), 'Brought over.'); },
  undo() { const u = app.undo; if (!u) return; app.store.update(s => ({ lists: { ...s.lists, [u.key]: rank.undo(u.before, s.lists[u.key] || rank.emptyList()) } })); app.undo = null; say('Undone.'); },
  exportlist(el) {
    const kind = el.dataset.kind, l = app.list(kind), rows = l.order.map((id, i) => { const item = app.cat.byId.get(id) || app.state.trainers.find(t => t.id === id); return { Rank: i + 1, ...(item ? app.views.exportRow(kind, item, app) : { Name: `No longer listed: ${id}` }), Notes: l.notes[id] || '' }; });
    if (!rows.length) return;
    const heads = [...new Set(rows.flatMap(Object.keys))].filter(h => h !== 'Notes').concat('Notes');
    download(`${app.sample ? 'SAMPLE-not-real-' : ''}my-${kind}-ranking-${today()}.csv`, toCSV([heads, ...rows.map(r => heads.map(h => r[h] ?? ''))]), 'text/csv;charset=utf-8'); say('Your ranking has been downloaded.');
  },
  print() { window.print(); },
  calendar() { download(`placement-dates-${today()}.ics`, calendarFile(pages.myDates(app)), 'text/calendar;charset=utf-8'); },
  weight(el) { const { kind, id, value } = el.dataset; setPrefs(kind, p => ({ ...p, weights: { ...p.weights, [id]: Number(value) } })); },
  pick(el) {
    const { kind, id, value } = el.dataset, many = app.mod.CRITERIA[kind].find(c => c.id === id).type === 'many';
    setPrefs(kind, p => { const old = p.answers[id], next = many ? (old || []).includes(value) ? old.filter(v => v !== value) : [...(old || []), value] : old === value ? '' : value; return { ...p, answers: { ...p.answers, [id]: next }, weights: { ...p.weights, [id]: p.weights[id] ?? 3 } }; });
  },
  unhard(el) { setPrefs(el.dataset.kind, p => ({ ...p, hard: p.hard.filter((_, i) => i !== Number(el.dataset.index)) })); },
  homeclear() { lookup++; /* ignore a lookup that is still running */ app.store.update({ home: null }); },
  savescenario(el) { const kind = el.dataset.kind, input = root.querySelector('[name=scenario]'), name = input.value.trim(); if (!name) { input.focus(); say('Give it a name first.'); return; } if (app.state.scenarios.filter(s => s.kind === kind).length >= 12) { app.toast = 'You can keep 12 versions. Delete one first.'; return; } input.value = ''; app.store.update(s => ({ scenarios: [...s.scenarios, { id: `s${Date.now()}`, kind, name, prefs: structuredClone(app.prefs(kind)) }] })); say(`Saved as ${name}.`); },
  usescenario(el) { const s = app.state.scenarios.find(x => x.id === el.dataset.id); setPrefs(s.kind, () => structuredClone(s.prefs)); say(`Using ${s.name}.`); },
  dropscenario(el) { app.store.update(s => ({ scenarios: s.scenarios.filter(x => x.id !== el.dataset.id) })); },
  confirmimport() {
    const p = app.pending, now = new Date().toISOString(), release = toRelease(p.table, { fileName: p.name, cycle: '2027', loadedAt: now, schoolId: p.schoolId || null, knownSites: app.cat.sites.filter(s => !s.fictional && s.release !== undefined && s.src !== 'import') }), id = release.release.id;
    // A newer copy of the same list replaces the old one. Ids stay the same, so the ranking does too.
    const at = imports.findIndex(i => i.id === id), changes = at >= 0 ? compareImports(imports[at].release, release) : null, short = list => list.slice(0, 200).map(x => x.code);
    const record = { id, name: p.name, rows: p.table.programmes.length, issues: p.table.issues.slice(0, 500), loadedAt: now, release, ...(changes && { changes: { added: short(changes.added), removed: short(changes.removed), changed: short(changes.changed) } }) };
    if (at >= 0) imports[at] = record; else imports.push(record); app.sample = false; rebuild(); app.pending = null;
    // The page is changing at the same time. If it has not been drawn yet, the message waits for it.
    idb.saveImport(record).catch(() => setTimeout(() => { record.unkept = true; const text = 'The file is loaded, but this browser would not keep it. You will need to load it again next time.'; if (drawn !== location.hash) app.waiting = text; else { app.toast = text; render(); } }));
    say(`${record.rows} programmes loaded.`); app.filters = {}; location.hash = changes ? '#/medicine/import' : '#/medicine/explore?kind=programmes'; if (changes) scrollTo(0, 0);
  },
  cancelimport() { app.pending = null; },
  async dropimport(el) { const id = el.dataset.id; if (!confirm('Remove this file from this device? Your ranking keeps its order, but the programme details will go.')) return; await idb.deleteImport(id).catch(() => {}); imports.splice(imports.findIndex(i => i.id === id), 1); rebuild(); say('File removed.'); },
  'visit-add'(el) { app.store.update(s => ({ visits: { ...s.visits, [el.dataset.id]: s.visits[el.dataset.id] || { when: '', state: '', note: '' } } })); say('Added to your visits.'); location.hash = '#/dentistry/visits'; },
  'visit-drop'(el) { app.store.update(s => { const visits = { ...s.visits }; delete visits[el.dataset.id]; return { visits }; }); },
  'visit-calendar'() { const events = pages.realVisits(app).filter(([, v]) => v.when).map(([id, v]) => ({ id: `visit-${id}`, title: `Visit ${nameOf(id)}`, when: v.when, minutes: 60, note: v.note })); if (!events.length) { app.toast = 'Add a date to a visit first.'; return; } download(`practice-visits-${today()}.ics`, calendar(events), 'text/calendar;charset=utf-8'); },
  'trainer-drop'(el) { const id = el.dataset.id; app.store.update(s => { const visits = { ...s.visits }; delete visits[id]; const lists = { ...s.lists }, k = 'dvt:2027:trainers'; if (lists[k]) lists[k] = rank.remove(lists[k], id); return { trainers: s.trainers.filter(t => t.id !== id), visits, lists }; }); },
  'trainer-rank'(el) { const id = el.dataset.id, l = app.list('trainers'); if (!l.order.includes(id) && l.order.length >= D.TRAINER_LIMIT) { app.toast = 'Oriel takes up to seven trainers. Remove one first.'; say(app.toast); return; } setList('trainers', x => x.order.includes(id) ? rank.remove(x, id) : rank.add(x, id)); },
  backup() { download(`placement-atlas-${app.profession}-${today()}.json`, JSON.stringify(app.store.backup(), null, 1), 'application/json'); say('Backup downloaded.'); },
  async wipe() {
    if (!confirm(`Delete everything you have saved for ${app.mod.name} on this device${app.profession === 'medicine' ? ', including files you loaded' : ''}? Pharmacy and the other profession are not affected.`)) return;
    app.sample = false; app.pending = null; let kept = false;
    // Only medicine loads files. They go first, so that another open tab finds them gone when it hears about the rest.
    if (app.profession === 'medicine') { try { await idb.clearImports(); imports.splice(0); if (cats.medicine) rebuild(); } catch { kept = 'indexedDB' in window; } }
    app.store.clear(); forgetPostcode();
    if (kept) { app.toast = 'Your choices are deleted, but this browser would not remove loaded files. If you loaded any, clear this site\u2019s data in your browser settings to remove them.'; return; }
    say('Deleted.'); location.hash = `#/${app.profession}/overview`;
  }
};
/** A postcode that was typed but not found is kept so it can be corrected. It goes when everything is deleted, and any lookup still running is ignored. */
const forgetPostcode = () => { app.homeTried = ''; app.homeError = null; lookup++; };
const setPrefs = (kind, change) => app.store.update(s => ({ prefs: { ...s.prefs, [kind]: change({ weights: {}, answers: {}, hard: [], ...s.prefs[kind] }) } }));

// Holding Enter must not press a button again and again, and a double click must not also remove the item that moves up into the gap.
document.addEventListener('keydown', event => { if (event.repeat && event.key === 'Enter' && event.target.closest?.('[data-act], main a')) event.preventDefault(); });
const REMOVES = ['trainer-drop', 'visit-drop', 'dropscenario', 'dropimport', 'unhard', 'hide'];
let removed = -Infinity;
document.addEventListener('click', async event => {
  const el = event.target.closest('[data-act]'); if (!el || !ACTS[el.dataset.act]) return;
  if (REMOVES.includes(el.dataset.act) || el.dataset.key?.startsWith('drop-')) { if (event.timeStamp - removed < 400) return; removed = event.timeStamp; }
  if (app.profession && app.store.sync()) { await changedElsewhere(app.profession); return; }
  if (el.dataset.act !== 'shut') opener = keyOf(el);
  const before = location.hash; const done = await ACTS[el.dataset.act](el); if (location.hash === before && !done) render();
});
document.addEventListener('click', event => { const a = event.target.closest('a[href="#prefs"]'); if (a) { event.preventDefault(); location.hash = `#/${app.profession}/preferences`; } });

/** Save a note, or a visit, without drawing the page again: that would move the cursor. It goes to the list or visit it was typed under, whatever page is opening next. */
function keep(el) {
  const store = stores[el.dataset.owner], { id, list } = el.dataset;
  const kept = store.update(s => {
    if (list) return s.lists[list] ? { lists: { ...s.lists, [list]: rank.note(s.lists[list], id, el.value) } } : {};
    return s.visits[id] || s.trainers.some(t => t.id === id) ? { visits: { ...s.visits, [id]: { when: '', state: '', note: '', ...s.visits[id], [el.name]: el.value } } } : {};
  });
  // Undoing "add all" would take the item, and its new note, away.
  if (list && app.undo && !app.undo.before.order.includes(id)) { app.undo = null; const button = root.querySelector('[data-act=undo]'); if (button) button.disabled = true; }
  // If it could not be saved, the page says so once they leave the box.
  if (!kept && !root.querySelector('[data-problem]') && !el.dataset.warn) { el.dataset.warn = '1'; el.addEventListener('blur', () => setTimeout(render), { once: true }); }
  return kept;
}
let typing = 0;
document.addEventListener('input', event => {
  const el = event.target; if (drawing) return;
  if (el.dataset.change === 'note' || el.dataset.change === 'visit') keep(el);
  if (el.dataset.change === 'filter' && el.type === 'search') { clearTimeout(typing); typing = setTimeout(() => { app.filters[el.name] = el.value; app.limit = 30; render(); }, 140); }
  if (el.dataset.change === 'trial-rank') { app.trial.rank = Number(el.value); render(); }
});
document.addEventListener('change', async event => {
  const el = event.target, what = el.dataset.change;
  if (drawing || !what || (what === 'filter' && el.type === 'search') || what === 'trial-rank') return;
  if (what === 'filter') { app.filters[el.name] = el.type === 'checkbox' ? el.checked : el.value; app.limit = 30; }
  else if (what === 'match') app.store.update({ [el.name]: el.value || null, ...(el.name === 'schoolId' && { groupId: null }) });
  else if (what === 'position') { if (Number(el.value) >= 1) setList(el.dataset.kind, l => rank.moveTo(l, el.dataset.id, el.value), `${nameOf(el.dataset.id)} moved to ${el.value}.`); }
  else if (what === 'note') { if (keep(el)) say('Note saved.'); return; }
  else if (what === 'hard') { const [id, value] = el.value.split('|'); if (id) setPrefs(el.dataset.kind, p => ({ ...p, hard: [...p.hard.filter(h => !(h.id === id && h.value === value)), { id, value }] })); }
  else if (what === 'trial-pref') { const i = Number(el.name.slice(5)), p = [...app.trial.prefs], j = p.indexOf(el.value); [p[i], p[j]] = [p[j], p[i]]; app.trial.prefs = p; }
  else if (what === 'visit') { keep(el); return; }
  else if (what === 'file') { await openFile(el.files[0]); }
  else if (what === 'sheet') { app.pending.sheet = Number(el.value); reread(); }
  else if (what === 'column') { const { fields } = app.pending.columns; if (el.value === '') delete fields[el.name]; else fields[el.name] = Number(el.value); reread(true); }
  else if (what === 'postcolumn') { const cols = app.pending.columns, [y, o] = el.name.split(':').slice(1).map(Number); cols.posts = cols.posts.filter(p => !(p.year === y && p.order === o && p.what === 'specialty')); if (el.value !== '') cols.posts.push({ year: y, order: o, what: 'specialty', column: Number(el.value) }); reread(true); }
  else if (what === 'pendingschool') { app.pending.schoolId = el.value; }
  else if (what === 'restore') {
    try { if (el.files[0].size > 5e6) throw new Error('That file is too large to be a backup.'); const data = JSON.parse(await el.files[0].text()); if (confirm(`Replace what you have saved for ${app.mod.name} with this backup?`)) { app.store.restore(data); app.toast = 'Backup restored.'; } }
    catch (error) { app.toast = error instanceof SyntaxError ? 'That file is not a backup we can read.' : error.message; }
    say(app.toast || '');
  }
  render();
});
let lookup = 0;
document.addEventListener('submit', async event => {
  event.preventDefault(); const form = event.target;
  if (form.dataset.form === 'home') {
    const button = form.querySelector('button.primary'); button.disabled = true; button.textContent = 'Looking up…';
    const store = app.store, deletions = store.deletions(), text = form.postcode.value, mine = ++lookup, stale = () => mine !== lookup || (store.sync(), deletions !== store.deletions());
    try { const home = await findPostcode(text); if (stale()) return; app.homeError = null; app.homeTried = ''; emptied('postcode'); store.update({ home }); say(`Home set to ${home.label}.`); }
    catch (error) { if (stale()) return; app.homeError = error.message; app.homeTried = text; say(error.message); }
    await render(); if (document.activeElement === document.body) root.querySelector('[data-key=home-save]')?.focus({ preventScroll: true });
  }
  if (form.dataset.form === 'trainer') {
    const name = form.trainer.value.trim(); if (!name) { form.trainer.focus(); return; }
    const place = form.place.value.trim(), rural = form.rural.checked, store = app.store, id = `trainer:${Date.now()}`;
    store.update(s => ({ trainers: [...s.trainers, { id, name, place, rural }], visits: { ...s.visits, [id]: { when: '', state: '', note: '' } } })); say(`${name} added.`); emptied('trainer', 'place', 'rural'); await render(); root.querySelector('[name=trainer]')?.focus();
    // The trainer is saved already. The distance follows if the postcode is found, and shows without disturbing anything being typed.
    let at; try { at = await findPostcode(place); } catch { return; /* a town name is fine, it just has no distance */ }
    store.sync(); if (!store.get().trainers.some(t => t.id === id)) return;
    store.update(s => ({ trainers: s.trainers.map(t => t.id === id ? { ...t, lat: at.lat, lng: at.lng } : t) })); if (!document.activeElement?.closest('main input, main textarea, main select') || document.activeElement.name === 'trainer') render();
  }
});

async function openFile(file) {
  if (!file) return;
  try {
    const sheets = /\.csv$/i.test(file.name) ? [{ name: 'CSV', rows: parseCSV(file.size > 20e6 ? (() => { throw new Error('This file is larger than 20 MB.'); })() : await file.text()) }] : /\.xls$/i.test(file.name)
      ? (() => { throw new Error('This is an older .xls file. Open it in Excel, save it as .xlsx or CSV, and load that.'); })() : await readXLSX(await file.arrayBuffer());
    const best = Math.max(0, sheets.findIndex(s => findHeader(s.rows) >= 0));
    app.pending = { name: file.name.slice(0, 120), sheets, sheet: best, schoolId: app.state.schoolId || '' }; reread();
  } catch (error) { app.pending = { name: file.name, error: error.message }; }
  say(app.pending.error || 'File read. Check the columns before you load it.');
}
function reread(keep = false) {
  const p = app.pending, rows = p.sheets[p.sheet].rows; p.error = null; p.table = null;
  try { p.headerRow = findHeader(rows); if (p.headerRow < 0) p.headerRow = 0; if (!keep) p.columns = guessColumns(rows[p.headerRow] || []); p.header = rows[p.headerRow] || []; const used = new Set([...Object.values(p.columns.fields), ...p.columns.posts.map(x => x.column)]); p.columns.unused = p.header.map((_, i) => i).filter(i => !used.has(i) && String(p.header[i] || '').trim()); p.table = readTable(rows, { headerRow: p.headerRow, columns: p.columns }); }
  catch (error) { p.error = error.message; }
}

/* Drag to reorder with a mouse. The arrows and the number box do the same job for touch and keyboard. */
let dragged = null;
document.addEventListener('dragstart', e => { const li = e.target.closest?.('[data-drag]'); if (li) { dragged = li.dataset.drag; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragged); li.classList.add('dragging'); } });
document.addEventListener('dragover', e => { if (dragged && e.target.closest('[data-drag]')) e.preventDefault(); });
document.addEventListener('dragend', () => { dragged = null; root.querySelector('.dragging')?.classList.remove('dragging'); });
document.addEventListener('drop', e => { const li = e.target.closest('[data-drag]'); if (!dragged || !li) return; e.preventDefault(); const id = dragged; dragged = null; setList(li.dataset.kind, l => rank.moveTo(l, id, l.order.indexOf(li.dataset.drag) + 1), `${nameOf(id)} moved.`); render(); });

addEventListener('hashchange', () => { app.limit = 30; app.toast = app.waiting; app.waiting = null; app.undo = null; render(); });
async function changedElsewhere(profession) {
  if (!stores[profession].saved()) forgetPostcode();
  if (profession === 'medicine' && cats.medicine) { try { const own = await idb.allImports(), mine = stores.medicine.saved() ? imports.filter(i => i.unkept && !own.some(o => o.id === i.id)) : []; imports.splice(0, imports.length, ...own, ...mine); } catch { /* keep what is on the page */ } rebuild(); }
  if (profession === app.profession) { app.undo = null; app.toast = 'Your choices changed in another tab. This page now shows them.'; render(); }
}
addEventListener('storage', () => { for (const p of PROFESSIONS) if (stores[p].sync()) changedElsewhere(p); });
// Our own worker, for this folder only. Without it the pharmacy worker answers for these pages when offline.
if ('serviceWorker' in navigator && location.protocol !== 'file:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
// Leaflet is loaded with "defer", as modules are, so it is ready before this runs.
render();
