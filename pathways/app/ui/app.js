/* Router, state and events. Views are pure functions that return escaped HTML; every change goes through the store. */
import { html } from '../core/html.js?v=20261225165446-6390424edc';
import { createStore, PROFESSIONS } from '../core/store.js?v=20261225165446-6390424edc';
import { flagsFor } from '../core/flags.js?v=20261225165446-6390424edc';
import { join, load, loadStaging } from '../core/catalogue.js?v=20261225165446-6390424edc';
import { createExtras, restoreWords } from '../core/extras.js?v=20261225165446-6390424edc';
import { bringBack, canOpenMap, canRemind, canShareId, cancelDeadline, openMap, pendingDeadlines, scheduleDeadline, pageLink, persist, share, storageFor } from '../core/platform.js?v=20261225165446-6390424edc';
import { carryOver, recommend, scoreWith, settled } from '../core/recommend.js?v=20261225165446-6390424edc';
import { amountAnswer, setMark } from '../core/criteria.js?v=20261225165446-6390424edc';
import { scoreItem } from '../core/score.js?v=20261225165446-6390424edc';
import * as rank from '../core/ranking.js?v=20261225165446-6390424edc';
import { findPostcode } from '../core/geo.js?v=20261225165446-6390424edc';
import { parseCSV, toCSV } from '../core/csv.js?v=20261225165446-6390424edc';
import { readXLSX } from '../core/xlsx.js?v=20261225165446-6390424edc';
import { compareImports, findHeader, guessColumns, readTable, toRelease } from '../core/import.js?v=20261225165446-6390424edc';
import { calendar, noticesFor, show, staleNotices } from '../core/dates.js?v=20261225165446-6390424edc';
import { SAVED_LIMIT, byKind, save as keepItem, savedTable, setNote, unsave } from '../core/shortlist.js?v=20261225165446-6390424edc';
import { addSearch, anyIn, isSample, readQuery, removeSearch, renameSearch, sharedPairs, tidyQuery, toggle, writeQuery } from '../core/searches.js?v=20261225165446-6390424edc';
import { KEYS, askAgain, decide as decideOn, follow, keyFor, lastStep, progress, swipe, undone } from '../core/review.js?v=20261225165446-6390424edc';
import { addMust } from '../core/setup.js?v=20261225165446-6390424edc';
import * as idb from '../core/idb.js?v=20261225165446-6390424edc';
import * as M from '../professions/medicine.js?v=20261225165446-6390424edc';
import * as D from '../professions/dentistry.js?v=20261225165446-6390424edc';
import * as mv from './medicine.js?v=20261225165446-6390424edc';
import * as dv from './dentistry.js?v=20261225165446-6390424edc';
import * as pages from './pages.js?v=20261225165446-6390424edc';
import { savedPage } from './saved.js?v=20261225165446-6390424edc';
import { reviewPage } from './review.js?v=20261225165446-6390424edc';
import { setupPage } from './setup.js?v=20261225165446-6390424edc';
import { calendarFile } from './parts.js?v=20261225165446-6390424edc';
import { drawMap } from './map.js?v=20261225165446-6390424edc';

// If the browser blocks storage, saving fails and the page says so. A full store can still be read and cleared.
// `copy` is the phone app's own second copy, and null in every browser.
const { local: storage, copy } = storageFor(window);
const flags = flagsFor(location.hostname, location.search, storage);
const root = document.getElementById('app'), live = document.getElementById('live');
const PRO = { medicine: { mod: M, views: mv }, dentistry: { mod: D, views: dv } };
const stores = Object.fromEntries(PROFESSIONS.map(p => [p, createStore(storage, p)]));
/** What the newer features save, under a key of its own (core/extras.js). */
const extras = Object.fromEntries(PROFESSIONS.map(p => [p, createExtras(storage, p)]));
/** Pages that every profession has. Each has a tab `after` another, or belongs `under` one and is opened from there. Staging only, for now. */
const SHARED = [{ id: 'saved', label: 'Saved', after: 'ranking', page: savedPage }, { id: 'review', under: 'explore', page: reviewPage }, { id: 'setup', under: 'preferences', page: setupPage }];
/** The pages that keep made-up data in the address, so that a reload still shows it under its banner. */
const HOLDS_SAMPLE = ['explore', 'review', 'setup'];
const cats = {}, imports = [], stagingProblems = {};

export const app = {
  flags, profession: null, page: '', args: [], query: new URLSearchParams(), now: () => new Date(),
  sample: false, limit: 30, filters: {}, pending: null, undo: null, toast: null, waiting: null, mapOn: false, trial: { rank: 40, prefs: ['A', 'B', 'C', 'D'] },
  get mod() { return PRO[this.profession].mod; }, get views() { return PRO[this.profession].views; }, get store() { return stores[this.profession]; },
  get extras() { return extras[this.profession]; }, staging: flags.staging,
  /** This same page without staging. */
  get stagingOff() { const q = new URLSearchParams(location.search); q.set('stage', 'off'); return `${location.pathname}?${q}${location.hash}`; },
  get stagingNote() { if (!stagingProblems[this.profession]?.length) return null; const none = !this.cat?.releases.some(r => r.staging);
    return none ? 'The staging data could not be loaded, so all of it has been left out. The published data is still here.' : 'Some staging data could not be used and has been left out.'; },
  get state() { return this.store.get(); }, get cat() { return cats[this.profession]; }, imports,
  /** What the lists should show. Sample mode swaps in the made-up school or scheme and touches nothing saved for real ones. */
  get view() { return this.sample ? { ...this.state, stage: 'exploring', schoolId: this.profession === 'medicine' ? 'med:sample:school' : 'den:sample:scheme', groupId: null } : this.state; },
  /** Items being compared. Sample ones are kept apart, and only until the page closes. */
  sampleCompare: [],
  get compared() { return this.sample ? this.sampleCompare : this.state.compare.filter(id => !this.cat.byId.get(id)?.fictional); },
  shared: SHARED,
  /** One date's reminder box, the reminders this phone holds (none in a browser), and the list that was asked to be tried out in full. */
  remind: null, reminding: new Set(), tried: null, toTry: null,
  /** What this kind of thing can be filtered by. */
  filterSpecs(kind) { return Object.hasOwn(this.mod.FILTERS, kind) ? this.mod.FILTERS[kind] : []; },
  /** The words for a kind that may come from a saved file, so it may be anything at all. */
  wordsFor(kind) { return Object.hasOwn(this.mod.KINDS, kind) ? this.mod.KINDS[kind] : undefined; },
  /** The search on the page, as it would be saved. */
  searchQuery(kind) { return tidyQuery(this.filterSpecs(kind), kind, writeQuery(this.filterSpecs(kind), kind, this.filters, { sample: this.sample })); },
  /** The list on the page, as an address with its filters and order. */
  listQuery(kind) { return writeQuery(this.filterSpecs(kind), kind, this.filters, { sample: this.sample }); },
  /** One at a time: the list being walked through, the decisions that can be undone, and what decides whether one stands. */
  walk: [], trail: [], marks() { const { decisions, saved } = this.extras.get(); return { decisions, saved, hidden: this.state.hidden }; },
  naming: false, renaming: null, searchError: null,
  criteria(kind) { return pages.criteriaFor(this, kind); },
  /** The answers as they are saved, and as these pages read them. At staging an older answer may be read by a newer question, and whole areas can be turned up or down. */
  saved(kind) { return this.state.prefs[kind] || { weights: {}, answers: {}, hard: [] }; },
  level(kind, prefs) { return this.staging ? { ...carryOver(this.criteria(kind), prefs), emphasis: this.extras.get().emphasis[kind] || {} } : prefs; },
  prefs(kind) { return this.level(kind, this.saved(kind)); },
  settled(kind, prefs) { return this.staging ? settled(this.criteria(kind), this.level(kind, prefs), this.ctx()) : prefs; },
  /** Where the questions about this kind of thing are. There is nothing to ask about groups. */
  prefsLink(kind) { return `#/${this.profession}/preferences?kind=${kind === 'groups' ? 'programmes' : kind}`; },
  setupLink(kind, step) { return `${this.prefsLink(kind).replace('/preferences', '/setup')}${this.sample ? '&sample=1' : ''}${step ? `&step=${encodeURIComponent(step)}` : ''}`; },
  ctx() { return { cat: this.cat, home: this.state.home, ...(this.staging && { notPublished: this.mod.DIMENSIONS_NOT_PUBLISHED }) }; },
  score(kind, item, prefs = this.prefs(kind)) { return (this.staging ? scoreWith : scoreItem)(item, this.criteria(kind), prefs, this.ctx()); },
  /** The same match, with everything that went into it. */
  explain(kind, item) { return recommend(item, this.criteria(kind), this.prefs(kind), this.ctx()); },
  items(kind) {
    const all = this.mod.eligible(kind, this.view, this.cat);
    return kind === 'schools' || kind === 'schemes' ? all : all.filter(i => !!i.fictional === this.sample);
  },
  listKey(kind, state = this.view) { return this.mod.listKey(kind, state, this.cat) + (this.sample && !['schools', 'schemes', 'trainers'].includes(kind) ? ':sample' : ''); },
  list(kind) { return this.state.lists[this.listKey(kind)] || rank.emptyList(); },
  /** Oriel lists some programmes with no places left. They can be read about, not ranked. */
  canRank(kind, item) { if (item.fictional && (!this.sample || kind === 'schools' || kind === 'schemes')) return false; return kind === 'practices' ? D.canRankPractice(item, this.cat) : item.places !== 0; },
  /** Whether it is one of those being chosen from now. Something saved may belong to another school, group or scheme. */
  inList(kind, item) { return this.items(kind).some(i => i.id === item.id); },
  /** The way back for something hidden that cannot be ranked, and so has no other buttons. One at a time can hide it, and turning staging off must not leave it hidden for good. */
  showAgain(item) { return this.state.hidden[item.id] ? html`<button class="btn quiet" data-act="hide" data-key="hide-${item.id}" data-id="${item.id}" aria-pressed="true">Show again</button>` : ''; },
  /** Save and Share. At staging only, so each button is marked. A link to something from the person's own file would open nothing for anyone else. */
  keepButtons(kind, item, { share: link = false, drop = false } = {}) {
    if (!this.staging) return '';
    const kept = !!this.extras.get().saved[item.id];
    return html`${drop ? this.dropButton(item.id, this.mod.title(item)) : html`<button class="btn ${kept ? 'on' : ''}" data-staging data-act="save" data-kind="${kind}" data-key="save-${item.id}" data-id="${item.id}" aria-pressed="${kept}">${kept ? 'Saved' : 'Save'}<span class="sr"> ${this.mod.title(item)}</span></button>`}
      ${link && canShareId(item.id) && html`<button class="btn" data-staging data-act="share" data-key="share-${item.id}" data-id="${item.id}">Share<span class="sr"> ${this.mod.title(item)}</span></button>`}`;
  },
  /** On the Saved page everything is saved, so there the button says what it does. */
  dropButton(id, name) { return html`<button class="btn quiet" data-act="save" data-key="save-${id}" data-id="${id}">Remove<span class="sr"> ${name} from Saved</span></button>`; },
  actions(kind, item, { share: link = false, saved = false } = {}) {
    const ranked = this.list(kind).order.includes(item.id), compared = this.compared.includes(item.id), hidden = this.state.hidden[item.id];
    return html`<div class="actions">
      ${ranked || (this.canRank(kind, item) && (!this.staging || this.inList(kind, item))) ? html`<button class="btn ${ranked ? 'on' : 'primary'}" data-act="rank" data-kind="${kind}" data-key="rank-${item.id}" data-id="${item.id}" aria-pressed="${ranked}">${ranked ? 'In my ranking' : 'Add to ranking'}</button>` : ''}
      <button class="btn ${compared ? 'on' : ''}" data-act="compare" data-key="compare-${item.id}" data-id="${item.id}" aria-pressed="${compared}">${compared ? 'Comparing' : 'Compare'}</button>
      ${this.keepButtons(kind, item, { share: link, drop: saved })}
      ${!saved && html`<button class="btn quiet" data-act="hide" data-key="hide-${item.id}" data-id="${item.id}" aria-pressed="${!!hidden}">${hidden ? 'Show again' : 'Hide'}</button>`}</div>`;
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
  if (cats[profession]) return; const signs = told;
  const [releases, staged] = await Promise.all([load(profession, { held: flags.held }), flags.staging ? loadStaging(profession) : { releases: [], problems: [] }]);
  if (staged.problems.length && (told !== signs || await refused())) throw new Error(staged.problems[0]); // stopped, not damaged: answered() asks again if the page stays
  stagingProblems[profession] = staged.problems; staged.problems.forEach(p => console.warn(`Staging data left out. ${p}`));
  // Only medicine loads files. Opening dentistry must leave its list alone.
  if (profession === 'medicine') { let own = []; try { own = await idb.allImports(); } catch { /* no IndexedDB: loading a file still works until the page closes */ } imports.splice(0, imports.length, ...own); }
  build(profession, [...releases, ...staged.releases]);
}
/* A page that is being left. The browser stops its open requests, so its data seems to have failed when nothing did. What the page can see of it, as tried in each browser:
 * Chrome stops the request once the page has gone (pagehide). Firefox says that the page is going (beforeunload), stops the request, and answers new ones.
 * Safari's engine, tried on Linux only, stops the request and refuses everything until the next page answers, however long that is. An email link stops the request too, but the page stays and nothing more is refused.
 * An iPhone is documented not to send beforeunload, so the refusing is what the page goes by there. No iPhone was tried. */
/** The wait before asking again. A connection that drops for a moment is often back by then, and someone who is offline is still told soon. */
const MOMENT = 1000;
const pause = wait => new Promise(done => setTimeout(done, wait));
/** Whether the browser loads a picture that is part of this file. It needs no connection, so it loads offline too. The number makes it a new one each time, because one seen before is not asked for again. */
let pictures = 0;
const picture = () => new Promise(done => { const image = new Image(); image.onload = () => done(true); image.onerror = () => done(false); image.src = `data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==#${++pictures}`; });
/** Whether the browser refuses everything, which means that the page is being left. Believed only if a picture did load earlier: someone may have turned pictures off. */
let loads = false; picture().then(ok => { loads = ok; });
const refused = async () => loads && await Promise.race([picture(), pause(MOMENT).then(() => true)]) === false;
let told = 0, away = 0, dropped = false; // `told` counts the times the page heard that it is going. `away` counts too, so that a page put away and still running can ask again and be believed
addEventListener('beforeunload', () => { told++; });
addEventListener('pagehide', () => { away++; });
/** The page is here, or here again. What was dropped while it was away is drawn now. A precaution, for the phone app and for pages kept for the Back button: no browser tried has needed it. */
const here = () => { away = 0; if (dropped) { dropped = false; render(); } };
addEventListener('pageshow', here); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') here(); });
/** Ask for something over the connection. A failure is believed the second time. One that came from leaving the page does not count, and nothing is asked for while the browser refuses everything.
 * Nothing comes back if the page has gone, or if `wanted` says that the answer is no longer needed. `doubt` picks the failures that can come from leaving: a wrong postcode is explained at once. */
async function answered(work, wanted, doubt = () => true) {
  const before = away, gone = () => away > before;
  for (let failures = 0; ;) {
    const signs = told;
    try { return await work(); }
    catch (error) {
      if (!doubt(error)) throw error;
      if (!gone() && told === signs && !await refused() && !gone() && ++failures > 1) throw error;
      do { if (!gone()) await pause(MOMENT); } while (!gone() && wanted() && await refused());
      if (gone()) { dropped = true; return; }
      if (!wanted()) return;
    }
  }
}
let builds = 0;
/** `made` is a new number for each copy, so that nothing worked out from an older one is used again. */
const build = (profession, base) => { cats[profession] = Object.assign(join([...base, ...(profession === 'medicine' ? imports.map(o => structuredClone(o.release)) : [])], profession), { base, made: ++builds }); };
const rebuild = () => build('medicine', cats.medicine.base);
/** If unpublished data breaks a page, the page is drawn again without it. True if there was any. */
function dropStaging(profession, error) {
  const base = cats[profession].base, rest = base.filter(r => !r.release.staging); if (rest.length === base.length) return false;
  console.warn(`Staging data left out. ${error.message}`); stagingProblems[profession].push(error.message); build(profession, rest); return true;
}
/** The page breaks without the unpublished data too, so that was not the fault. Put it back, and do not blame it. */
function putBack(profession, base) { console.warn('That was not the staging data, so it is back.'); stagingProblems[profession].pop(); build(profession, base); }

/** At staging the filters are in the address. Changing one puts the new address in place of the old, so Back leaves the list instead of undoing one filter at a time. */
function address(filters, kind = pages.kindOf(app)) {
  clearTimeout(typing);
  const to = `#/${app.profession}/${app.page === 'review' ? 'review' : 'explore'}?${writeQuery(app.filterSpecs(kind), kind, filters, { sample: app.sample })}`;
  // Safari refuses after a hundred changes in half a minute. The page still has to follow.
  if (to !== location.hash) try { history.replaceState(history.state, '', to); } catch { location.replace(to); }
  app.query = new URLSearchParams(to.split('?')[1]); app.filters = filters; app.limit = 30; drawn = location.hash;
}
/** Read the filters from the address. Coming back to the same list by its tab, which names no filters, keeps the ones that were on. */
function fromAddress(back) {
  const kind = pages.kindOf(app), specs = app.filterSpecs(kind), asked = readQuery(specs, app.query);
  if (back && !anyIn(asked) && anyIn(app.filters)) { address(app.filters, kind); return; }
  app.filters = asked;
  // Without this, reloading a list of made-up programmes would show the real one.
  if (app.sample && !isSample(app.query)) { const { limit } = app; address(asked, kind); app.limit = limit; }
}
const DRAFTS = ['trainer', 'place', 'rural', 'postcode', 'scenario', 'searchname', 'rename'];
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
  // Each step of the set-up is a page: the keyboard and a screen reader start at its heading.
  const path = app.page === 'setup' ? location.hash : location.hash.split('?')[0], fresh = path !== lastPath, active = document.activeElement, key = keyOf(active) || (active?.name && active.closest('main') ? `name:${active.name}` : null), caret = active?.selectionStart;
  if (app.profession) document.documentElement.dataset.profession = app.profession; else delete document.documentElement.dataset.profession;
  let body;
  if (!app.profession) body = pages.chooser(app, stores);
  else if (!flags[app.profession]) body = pages.closed(app, stores[app.profession].saved() || extras[app.profession].saved());
  else {
    const wanted = app.profession; let error = null; try { if (!await answered(async () => { await ensure(wanted); return true; }, () => app.profession === wanted)) return; } catch (e) { error = e; }
    if (app.profession !== wanted) return; // they have moved on while it loaded, and that page is drawing itself
    if (error) { console.error(error); root.innerHTML = String(pages.shell(app, pages.failed())); return; }
    if (app.staging && HOLDS_SAMPLE.includes(app.page) && isSample(app.query)) app.sample = true;
    if (app.sample && pages.showsRealData(app)) { app.sample = false; app.filters = {}; }
    // A made-up item opened from a bookmark, a reload or the Back button brings the sample banner with it.
    else if (!app.sample && app.cat.byId.get(app.args[0])?.fictional) { app.sample = true; app.filters = {}; }
    // Filters belong to one list. Coming back to the same list keeps them.
    if (app.page === 'explore' || (app.staging && app.page === 'review')) { const place = `${app.profession}:${pages.kindOf(app)}:${app.sample}`; const same = place === filtersFor; if (!same) { app.filters = {}; app.mapOn = false; filtersFor = place; } if (app.staging) fromAddress(same && fresh && lastPath !== null); }
    // A stage we do not know, from another version or a damaged backup, is asked for again. Nothing else that was saved is lost.
    const draw = () => app.mod.STAGES.some(s => s.id === app.state.stage) || app.page === 'data' ? page() : pages.start(app);
    try { try { body = draw(); } catch (error) { const { base } = app.cat; if (!dropStaging(app.profession, error)) throw error; try { body = draw(); } catch (again) { putBack(app.profession, base); throw again; } } }
    catch (error) { console.error(error); body = pages.broken(); }
  }
  // Text typed into a form but not sent yet stays when the same page is drawn again.
  const typed = drawn === location.hash ? DRAFTS.flatMap(n => { const el = root.querySelector(`main [name=${n}]`); return el ? [[n, el.value, el.checked]] : []; }) : [];
  const li = active?.closest?.('main li'), within = li?.parentElement.classList[0], at = within ? [...root.querySelectorAll(`main .${within} > li`)].indexOf(li) : -1; // counted as nearby() counts, because one list can be in parts
  // What was open, and how far down it was, is the same after the page is drawn again.
  const held = fresh ? [] : [...root.querySelectorAll('[data-hold]')].map(e => [e.dataset.hold, e.open, e.scrollTop]);
  drawing = true; try { root.innerHTML = String(pages.shell(app, body)); } finally { drawing = false; } // a box that is removed while in use reports a change; it is saved already
  for (const [n, value, checked] of typed) { const el = root.querySelector(`main [name=${n}]`); if (el) { el.value = value; el.checked = checked; } }
  for (const [name, open, top] of held) { const el = root.querySelector(`[data-hold="${CSS.escape(name)}"]`); if (el) { if (open !== undefined) el.open = open; el.scrollTop = top; } }
  document.title = `${root.querySelector('h1')?.textContent || 'Preview'} · Placement Atlas`;
  const tab = root.querySelector('.tabs [aria-current]'); if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - tab.parentElement.offsetLeft - (tab.parentElement.clientWidth - tab.offsetWidth) / 2;
  const mapNode = root.querySelector('[data-map]');
  if (mapNode) try { drawMap(mapNode, pages.points(app), { home: app.state.home, label: `Map: ${root.querySelector('h1')?.textContent}` }); } catch (error) { console.error(error); /* the places are in the text too, and the rest of the page still has to be set up */ }
  if (fresh || focus) { if (lastPath !== null) { scrollTo(0, 0); root.querySelector('h1')?.focus({ preventScroll: true }); } }
  else if (key) { const el = key.startsWith('name:') ? root.querySelector(`main [name="${CSS.escape(key.slice(5))}"]`) : byKey(key) || nearby(key, within, at); el?.focus({ preventScroll: true }); if (el && caret != null && el.setSelectionRange) try { el.setSelectionRange(caret, caret); } catch { /* not a text field */ } }
  if (back) { (byKey(back) || root.querySelector('h1'))?.focus({ preventScroll: true }); back = null; }
  lastPath = path; drawn = location.hash; checkReminders();
}

/** The page of that name at this level, or nothing. Item pages are not here: they need an item. */
function viewFor(p, profession = app.profession) {
  const views = { overview: pages.overview, explore: pages.explore, compare: pages.compare, ranking: pages.ranking, preferences: pages.preferences, allocation: pages.allocation, data: pages.data,
    ...(profession === 'medicine' ? { import: pages.importPage } : { visits: pages.visits, scotland: pages.scotland }) };
  return Object.hasOwn(views, p) ? views[p] : app.staging ? SHARED.find(s => s.id === p)?.page : undefined;
}
function page() {
  const { page: p, args, profession } = app;
  if (profession === 'medicine' && (p === 'programme' || p === 'school')) {
    const item = app.cat.byId.get(args[0]);
    return item ? mv[p](item, app) : pages.missing(app);
  }
  if (profession === 'dentistry' && (p === 'scheme' || p === 'practice')) { const item = app.cat.byId.get(args[0]); return item ? dv[p](item, app) : pages.missing(app); }
  return (viewFor(p) || pages.missing)(app);
}

const setList = (kind, change, note) => { const key = app.listKey(kind), before = app.list(kind); app.undo = { key, before }; app.store.update(s => ({ lists: { ...s.lists, [key]: change(before) } })); if (note) say(note); };
const nameOf = id => { const i = app.cat.byId.get(id) || app.state.trainers.find(t => t.id === id); return i?.name || i?.code || 'Item'; };

const ACTS = {
  theme() { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); try { storage.setItem('atlas-pathways-theme', t); } catch { /* not saved */ } },
  async stage(el) { app.sample = false; const needs = app.mod.STAGES.find(s => s.id === el.dataset.id)?.needs; app.store.update(s => ({ stage: el.dataset.id, ...(!needs && { schoolId: null, groupId: null }) }));
    // Someone who followed a link to one thing gets that thing. Everyone else, and anyone who asked to change their stage, starts at the overview.
    // A link shared from staging may be to a page that is not there without it: that would only say that it cannot be found.
    const linked = (app.args.length > 0 || (app.query.size > 0 && viewFor(app.page))) && !app.restaging; app.restaging = false;
    if (linked) { await render({ focus: true }); return true; }
    location.hash = `#/${app.profession}/overview`; },
  restage() { app.restaging = true; app.store.update({ stage: null }); },
  sample() { app.sample = true; app.filters = {}; say('Showing sample data. None of it is real.'); const kind = app.profession === 'medicine' ? 'programmes' : 'practices'; location.hash = `#/${app.profession}/explore?kind=${kind}`; },
  real() { app.sample = false; app.filters = {}; say('Back to real data.'); if (app.cat.byId.get(app.args[0])?.fictional) location.hash = `#/${app.profession}/explore?kind=${app.profession === 'medicine' ? 'programmes' : 'practices'}`; else if (app.staging && ['explore', 'review'].includes(app.page)) { address({}); return again(); } else if (app.staging && app.page === 'setup') location.hash = app.setupLink(pages.kindOf(app)); },
  rank(el) { const { kind, id } = el.dataset; const has = app.list(kind).order.includes(id), item = app.cat.byId.get(id); if (!has && item?.fictional && !app.canRank(kind, item)) return; if (!has && app.staging && !(item && app.inList(kind, item))) { app.toast = `${nameOf(id)} is outside your current list, so it was not added.`; say(app.toast); return; } setList(kind, l => has ? rank.remove(l, id) : rank.add(l, id), has ? `${nameOf(id)} removed from your ranking.` : `${nameOf(id)} added to your ranking.`); },
  compare(el) {
    const id = el.dataset.id, has = app.compared.includes(id), keep = list => { if (app.sample) app.sampleCompare = list; else app.store.update({ compare: list }); }, table = i => ['schools', 'groups', 'programmes', 'schemes', 'practices'].find(t => app.cat[t].includes(app.cat.byId.get(i)));
    if (has) { keep(app.compared.filter(x => x !== id)); return; }
    const same = app.compared.filter(x => table(x) === table(id));
    if (same.length >= 4) { say('You can compare four at a time. Remove one first.'); app.toast = 'You can compare four at a time. Remove one first.'; return; }
    if (app.compared.length && !same.length) app.toast = 'This starts a new comparison, because you can only compare the same kind of thing.';
    keep([...same, id]); say(`${nameOf(id)} added to compare.`);
  },
  hide(el) { app.store.update(s => { const hidden = { ...s.hidden }; if (hidden[el.dataset.id]) delete hidden[el.dataset.id]; else hidden[el.dataset.id] = true; return { hidden }; }); say(`${nameOf(el.dataset.id)} ${app.state.hidden[el.dataset.id] ? 'hidden' : 'shown again'}.`); },
  /** Save, Later or Hide, in One at a time. Saving and hiding are the same ones as everywhere else. */
  decide(el) {
    const { id, kind, value } = el.dataset, item = app.cat.byId.get(id); if (!item) { gone('That'); return; }
    const name = app.mod.title(item), marks = app.marks(), step = { id, value, before: marks.decisions[id], saved: value === 'yes' && !marks.saved[id], hid: value === 'no' && !marks.hidden[id] };
    if (step.saved && !keepItem(marks.saved, { id, kind, name })) { app.toast = `You can save ${SAVED_LIMIT.toLocaleString('en-GB')} things. Remove one first.`; say(app.toast); return; }
    if (step.hid) ACTS.hide(el);
    app.extras.update(s => ({ ...(step.saved && { saved: keepItem(s.saved, { id, kind, name }) }), decisions: decideOn(s.decisions, id, value) })); app.trail = follow(app.trail, step);
    return walked(`${name} ${{ yes: 'saved', maybe: 'left for later', no: 'hidden' }[value]}.`);
  },
  undecide() {
    const step = lastStep(app.trail, app.walk, app.marks()); if (!step) return; const back = undone(step, app.marks());
    app.extras.update(s => ({ decisions: back.decisions, ...(back.unsave && { saved: unsave(s.saved, step.id) }) })); if (back.unhide) app.store.update(s => { const { [step.id]: _, ...hidden } = s.hidden; return { hidden }; });
    app.trail = app.trail.slice(0, app.trail.indexOf(step)); return walked('Undone.');
  },
  'review-again'() { app.extras.update(s => ({ decisions: askAgain(s.decisions, app.walk) })); app.trail = []; return walked('Going through the ones you left.'); },
  keys() { const { keysOff } = app.extras.get(); app.extras.update({ keysOff: !keysOff }); say(keysOff ? 'Keys are on.' : 'Keys are off.'); },
  /** Its link goes to the list. This only remembers that they got to the end. */
  'setup-done'(el) { app.extras.update(s => ({ setup: { ...s.setup, [el.dataset.kind]: true } })); return true; },
  /** Drawing the page again removes the message. Focus goes back to the button that led to it. */
  shut() { back = opener || 'none'; },
  async more() { const next = root.querySelectorAll('.cards > li').length; app.limit += 30; await render(); root.querySelectorAll('.cards > li')[next]?.querySelector('a')?.focus({ preventScroll: true }); return true; },
  map() { app.mapOn = !app.mapOn; },
  clear(el) { if (app.staging) { if (el.matches('a')) return true; /* its link says the same, and Back undoes it */ address({}); return again('main input[type=search]'); } app.filters = {}; app.limit = 30; },
  unfilter(el) {
    const { id, value } = el.dataset, spec = app.filterSpecs(pages.kindOf(app)).find(s => s.id === id), { [id]: off, ...rest } = app.filters;
    address(spec ? toggle(app.filters, spec, value, false) : rest); return again('[data-key=in-use]').then(done => { sayCount(); return done; });
  },
  save(el) {
    const { id, kind } = el.dataset, item = app.cat.byId.get(id), { saved } = app.extras.get(), name = item ? app.mod.title(item) : saved[id]?.name || 'Item';
    if (saved[id]) {
      if (saved[id].note && !confirm(`Remove ${name} from Saved? Your note about it will be deleted too.`)) return;
      if (app.extras.update(s => ({ saved: unsave(s.saved, id) }))) say(`${name} removed from Saved.`); return;
    }
    if (!item) { gone('That'); return; }
    let full = false; const kept = app.extras.update(s => { const next = keepItem(s.saved, { id, kind, name }); full = !next; return next ? { saved: next } : {}; });
    if (full) { app.toast = `You can save ${SAVED_LIMIT.toLocaleString('en-GB')} things. Remove one first.`; say(app.toast); } else if (kept) say(`${name} saved. This is not your ranking.`);
  },
  exportsaved(el) {
    const kind = el.dataset.kind || null, rows = byKind(app.extras.get().saved, { kinds: app.mod.KINDS, cat: app.cat, sample: app.sample }).find(g => g.kind === kind)?.rows; if (!rows) return;
    download(`${app.sample ? 'SAMPLE-not-real-' : ''}my-saved-${kind || 'other'}-${today()}.csv`, toCSV(savedTable(rows, i => app.views.exportRow(kind, i, app))), 'text/csv;charset=utf-8'); say('Your saved list has been downloaded.');
  },
  'saved-sample'() { app.sample = true; app.filters = {}; say('Showing sample data. None of it is real.'); return again('h1'); },
  /** One item, or one saved search. Only the address of the page is ever passed on. */
  async share(el) {
    const { id, search } = el.dataset, p = app.profession; let what;
    if (search) {
      const s = app.extras.get().searches.find(x => x.id === search); if (!s) { gone('That search'); return; }
      const pairs = sharedPairs(app.filterSpecs(s.kind), s.query);
      // The name they gave it is their own, so it is not sent.
      what = { title: `${app.wordsFor(s.kind)?.many || 'A list'}, Placement Atlas${isSample(s.query) ? ' (sample, not real)' : ''}`, url: pageLink({ profession: p, page: 'explore', kind: s.kind, search: pairs }), keep: pairs.map(x => x[0]) };
    } else { const item = app.cat.byId.get(id); if (!item) { gone('That'); return; } what = { title: `${app.mod.title(item)}, Placement Atlas${item.fictional ? ' (sample, not real)' : ''}`, url: pageLink({ profession: p, page: app.page, id }) }; }
    const how = await share(what, window), invited = `${app.flags.testing[p] ? ' Only people with an invite to the test can open it.' : ''}${search ? ' Only someone with staging on sees this list as you do.' : ''}`; // without staging, the filters in an address are not read
    if (how === 'closed') { say('Nothing was shared.'); return; }
    if (how === 'app' || how === 'browser') { say(`Link passed on.${invited}`); return; }
    app.toast = how === 'copied' ? `Link copied.${invited}` : 'The link could not be shared or copied here. Open the page and copy its address instead.'; say(app.toast);
  },
  'search-name'() { app.naming = true; app.searchError = null; return again('[name=searchname]'); },
  'search-cancel'() { app.naming = false; app.searchError = null; emptied('searchname'); return again('[data-key=search-name]'); },
  'search-rename'(el) { app.renaming = el.dataset.id; app.searchError = null; emptied('rename'); return again('[name=rename]'); },
  'rename-cancel'(el) { app.renaming = null; app.searchError = null; return again(`[data-key="rename-${CSS.escape(el.dataset.id)}"]`); },
  'search-drop'(el) { const s = app.extras.get().searches.find(x => x.id === el.dataset.id); if (!s) { gone('That search'); return; } app.extras.update(x => ({ searches: removeSearch(x.searches, s.id) })); say(`${s.name} deleted.`); },
  up(el) { setList(el.dataset.kind, l => rank.step(l, el.dataset.id, -1), `${nameOf(el.dataset.id)} moved up.`); },
  down(el) { setList(el.dataset.kind, l => rank.step(l, el.dataset.id, 1), `${nameOf(el.dataset.id)} moved down.`); },
  unfix(el) { setList(el.dataset.kind, l => rank.release(l, el.dataset.id), 'This one can move when you ask for a suggested order.'); },
  suggest(el) {
    const kind = el.dataset.kind, results = app.list(kind).order.map(id => app.cat.byId.get(id)).filter(Boolean).map(i => ({ id: i.id, r: app.score(kind, i) })).filter(x => x.r.state === 'scored').sort((a, b) => b.r.mid - a.r.mid || a.id.localeCompare(b.id));
    setList(kind, l => rank.applySuggestion(l, results.map(x => x.id)), 'Order updated from your preferences. Anything you placed by hand stayed put.');
  },
  addall(el) { const kind = el.dataset.kind, ids = app.items(kind).filter(i => !app.state.hidden[i.id] && app.canRank(kind, i)).map(i => i.id); setList(kind, l => ids.reduce((x, id) => x.order.includes(id) ? x : { ...x, order: [...x.order, id] }, l), `${ids.length} in your ranking.`); },
  bring(el) { const from = app.state.lists[el.dataset.from]; if (!from) { gone('That list'); return; } const ok = new Set(app.items(el.dataset.kind).map(i => i.id)); setList(el.dataset.kind, l => rank.bring(l, from, from.order.filter(id => ok.has(id))), 'Brought over.'); },
  undo() { const u = app.undo; if (!u) return; app.store.update(s => ({ lists: { ...s.lists, [u.key]: rank.undo(u.before, s.lists[u.key] || rank.emptyList()) } })); app.undo = null; say('Undone.'); },
  exportlist(el) {
    const kind = el.dataset.kind, l = app.list(kind), rows = l.order.map((id, i) => { const item = app.cat.byId.get(id) || app.state.trainers.find(t => t.id === id); return { Rank: i + 1, ...(item ? app.views.exportRow(kind, item, app) : { Name: `No longer listed: ${id}` }), Notes: l.notes[id] || '' }; });
    if (!rows.length) return;
    const heads = [...new Set(rows.flatMap(Object.keys))].filter(h => h !== 'Notes').concat('Notes');
    download(`${app.sample ? 'SAMPLE-not-real-' : ''}my-${kind}-ranking-${today()}.csv`, toCSV([heads, ...rows.map(r => heads.map(h => r[h] ?? ''))]), 'text/csv;charset=utf-8'); say('Your ranking has been downloaded.');
  },
  print() { window.print(); },
  calendar() { download(`placement-dates-${today()}.ics`, calendarFile(pages.myDates(app), undefined, withReminders()), 'text/calendar;charset=utf-8'); },
  /** Set a reminder where the phone app can. Anywhere else, say plainly that this page cannot, and offer the calendar file. */
  async remind(el) {
    const { id } = el.dataset, item = app.cat.timeline.find(i => i.id === id), due = item ? noticesFor(item, app.now()) : []; if (!due.length) { gone('That date'); return; }
    if (!canRemind(window)) { app.remind = { id, file: true, text: 'This page cannot send you a reminder. Your calendar can. The file has this date, with reminders one week and one day before if there is still time.' }; say(app.remind.text); return again(`[data-key="remindfile-${CSS.escape(id)}"]`); }
    const set = [], title = `${item.staging ? 'STAGING, not checked: ' : ''}${item.title}`.slice(0, 80), body = `Closes ${show(item.end)}${item.end.includes('T') ? ' UK time' : ''}. Dates can change, so check the official page first.`;
    for (const n of due) if ((await scheduleDeadline({ key: n.key, title, body, at: n.at }, window, app.now())).scheduled) { set.push(n); app.reminding.add(n.key); }
    const words = set.map(n => n.words).join(' and '), all = set.length === due.length;
    app.remind = { id, file: !all, text: `${set.length ? `This phone will remind you ${words} before.` : 'No reminder was set.'}${all ? '' : ` ${set.length ? 'The other reminder was not set.' : 'The phone did not allow it.'} You can use your calendar instead.`} Dates can change, so check the official page.` };
    say(app.remind.text); return again(`[data-key="${all ? 'remind' : 'remindfile'}-${CSS.escape(id)}"]`);
  },
  remindfile(el) { const item = app.cat.timeline.find(i => i.id === el.dataset.id); if (!item) { gone('That date'); return; } download(`placement-date-${today()}.ics`, calendarFile([item], undefined, withReminders()), 'text/calendar;charset=utf-8'); say('Calendar file downloaded. Open it to add the date. Until you do, nothing will remind you.'); app.remind = { ...app.remind, text: 'The calendar file is downloaded. Open it to add the date. Until you do, nothing will remind you.' }; },
  async unremind(el) {
    const item = app.cat.timeline.find(i => i.id === el.dataset.id); let left = 0; app.remind = null;
    for (const n of item ? noticesFor(item, app.now()) : []) if (app.reminding.has(n.key)) { if (await cancelDeadline(n.key, window)) app.reminding.delete(n.key); else left++; }
    say(left ? 'The phone would not cancel that reminder. Try again.' : 'Reminder cancelled.'); if (left) app.toast = 'The phone would not cancel that reminder. Try again.'; return again(`[data-key="remind-${CSS.escape(el.dataset.id)}"]`);
  },
  /** In a browser the link does its own work. In the phone app, the app opens the place, and the link is what is left if it cannot. */
  async maps(el, event) {
    if (!canOpenMap(window)) return true; event.preventDefault(); const { lat, lng, name } = el.dataset;
    if (!await openMap({ lat: Number(lat), lng: Number(lng), label: name }, window)) window.open(el.href, '_blank', 'noopener'); return true;
  },
  try() { app.tried = app.toTry; say('Worked out.'); return again('[data-key=top-choice]'); },
  weight(el) { const { kind, id, value } = el.dataset; setPrefs(kind, p => ({ ...p, weights: { ...p.weights, [id]: Number(value) } })); },
  pick(el) {
    const { kind, id, value } = el.dataset, c = app.criteria(kind).find(c => c.id === id); if (!c) { gone('That question'); return; }
    answer(kind, id, old => c.type === 'many' ? (old || []).includes(value) ? old.filter(v => v !== value) : [...(old || []), value] : old === value ? '' : value);
  },
  emphasis(el) { const { kind, id, value } = el.dataset; app.extras.update(s => ({ emphasis: { ...s.emphasis, [kind]: { ...s.emphasis[kind], [id]: Number(value) } } })); },
  unhard(el) {
    const { kind } = el.dataset, at = Number(el.dataset.index), rule = app.prefs(kind).hard[at], c = rule && app.criteria(kind).find(x => x.id === rule.id), name = c ? `${c.mustLabel} ${c.mustOptions.find(o => o[0] === rule.value)?.[1] || rule.value}` : 'Must-have';
    setPrefs(kind, p => ({ ...p, hard: p.hard.filter((_, i) => i !== at) })); say(`${name} removed.`); return again('main [name=must], main [name=hard]');
  },
  homeclear() { lookup++; /* ignore a lookup that is still running */ app.store.update({ home: null }); },
  savescenario(el) { const kind = el.dataset.kind, input = root.querySelector('[name=scenario]'), name = input.value.trim(); if (!name) { input.focus(); say('Give it a name first.'); return; } if (app.state.scenarios.filter(s => s.kind === kind).length >= 12) { app.toast = 'You can keep 12 versions. Delete one first.'; return; } input.value = ''; app.store.update(s => ({ scenarios: [...s.scenarios, { id: `s${Date.now()}`, kind, name, prefs: structuredClone(app.saved(kind)) }] })); say(`Saved as ${name}.`); },
  usescenario(el) { const s = app.state.scenarios.find(x => x.id === el.dataset.id); if (!s) { gone('That version'); return; } setPrefs(s.kind, () => structuredClone(s.prefs)); say(`Using ${s.name}.`); },
  dropscenario(el) { app.store.update(s => ({ scenarios: s.scenarios.filter(x => x.id !== el.dataset.id) })); },
  confirmimport() {
    const p = app.pending; if (!p?.table) { gone('That file'); return; }
    const now = new Date().toISOString(), release = toRelease(p.table, { fileName: p.name, cycle: '2027', loadedAt: now, schoolId: p.schoolId || null, knownSites: app.cat.sites.filter(s => !s.fictional && s.release !== undefined && s.src !== 'import') }), id = release.release.id;
    // A newer copy of the same list replaces the old one. Ids stay the same, so the ranking does too.
    const at = imports.findIndex(i => i.id === id), changes = at >= 0 ? compareImports(imports[at].release, release) : null, short = list => list.slice(0, 200).map(x => x.code);
    const record = { id, name: p.name, rows: p.table.programmes.length, issues: p.table.issues.slice(0, 500), loadedAt: now, release, ...(changes && { changes: { added: short(changes.added), removed: short(changes.removed), changed: short(changes.changed) } }) };
    if (at >= 0) imports[at] = record; else imports.push(record); app.sample = false; rebuild(); app.pending = null;
    // The page is changing at the same time. If it has not been drawn yet, the message waits for it.
    idb.saveImport(record).catch(() => setTimeout(() => { record.unkept = true; const text = 'The file is loaded, but this browser would not keep it. You will need to load it again next time.'; if (drawn !== location.hash) app.waiting = text; else { app.toast = text; render(); } }));
    say(`${record.rows} programmes loaded.`); app.filters = {}; location.hash = changes ? '#/medicine/import' : '#/medicine/explore?kind=programmes'; if (changes) scrollTo(0, 0);
  },
  cancelimport() { app.pending = null; },
  async dropimport(el) { const id = el.dataset.id, at = () => imports.findIndex(i => i.id === id); if (at() < 0) { gone('That file'); return; } if (!confirm('Remove this file from this device? Your ranking keeps its order, but the programme details will go.')) return; await idb.deleteImport(id).catch(() => {}); if (at() >= 0) imports.splice(at(), 1); rebuild(); say('File removed.'); },
  'visit-add'(el) { app.store.update(s => ({ visits: { ...s.visits, [el.dataset.id]: s.visits[el.dataset.id] || { when: '', state: '', note: '' } } })); say('Added to your visits.'); location.hash = '#/dentistry/visits'; },
  'visit-drop'(el) { app.store.update(s => { const visits = { ...s.visits }; delete visits[el.dataset.id]; return { visits }; }); },
  'visit-calendar'() { const events = pages.realVisits(app).filter(([, v]) => v.when).map(([id, v]) => ({ id: `visit-${id}`, title: `Visit ${nameOf(id)}`, when: v.when, minutes: 60, note: v.note })); if (!events.length) { app.toast = 'Add a date to a visit first.'; return; } download(`practice-visits-${today()}.ics`, calendar(events), 'text/calendar;charset=utf-8'); },
  'trainer-drop'(el) { const id = el.dataset.id; app.store.update(s => { const visits = { ...s.visits }; delete visits[id]; const lists = { ...s.lists }, k = 'dvt:2027:trainers'; if (lists[k]) lists[k] = rank.remove(lists[k], id); return { trainers: s.trainers.filter(t => t.id !== id), visits, lists }; }); },
  'trainer-rank'(el) { const id = el.dataset.id, l = app.list('trainers'); if (!l.order.includes(id) && l.order.length >= D.TRAINER_LIMIT) { app.toast = 'Oriel takes up to seven trainers. Remove one first.'; say(app.toast); return; } setList('trainers', x => x.order.includes(id) ? rank.remove(x, id) : rank.add(x, id)); },
  backup() { download(`placement-atlas-${app.profession}-${today()}.json`, JSON.stringify({ ...app.store.backup(), ...app.extras.backup() }, null, 1), 'application/json'); say('Backup downloaded.'); },
  async wipe() {
    if (!confirm(`Delete everything you have saved for ${app.mod.name} on this device${app.profession === 'medicine' ? ', including files you loaded' : ''}? Pharmacy and the other profession are not affected.`)) return;
    app.sample = false; app.pending = null; app.trail = []; let kept = false;
    // Only medicine loads files. They go first, so that another open tab finds them gone when it hears about the rest.
    if (app.profession === 'medicine') { try { await idb.clearImports(); imports.splice(0); if (cats.medicine) rebuild(); } catch { kept = 'indexedDB' in window; } }
    // Reminders are on the phone, not in the page. They are named after our dates, so any others are left alone.
    let reminders = 0; if (canRemind(window)) { for (const key of staleNotices(await pendingDeadlines(window), [], `${app.profession.slice(0, 3)}:`)) if (await cancelDeadline(key, window)) app.reminding.delete(key); else reminders++; app.remind = null; }
    const keys = [app.store.key, app.extras.key]; app.store.clear(); app.extras.clear(); forgetPostcode();
    // In the phone app the second copy has to go too, or it would bring everything back.
    if (copy) try { await Promise.all(keys.map(copy.remove)); } catch { app.toast = 'Your choices are deleted from this page, but the app would not delete its own copy. Try again.'; return; }
    if (kept) { app.toast = 'Your choices are deleted, but this browser would not remove loaded files. If you loaded any, clear this site\u2019s data in your browser settings to remove them.'; return; }
    if (reminders) { app.toast = 'Your choices are deleted, but the phone would not cancel every reminder. Turn them off in the phone\u2019s settings.'; return; }
    say('Deleted.'); location.hash = `#/${app.profession}/overview`;
  }
};
/** What the calendar file needs to carry reminders. Nothing for an invited tester, whose file stays as it was. */
const withReminders = () => app.staging ? { done: app.extras.get().checklist, cat: app.cat } : null;
/** The phone may hold reminders for dates that have changed since. Once a visit for each profession, on a page with dates: take those off, and say so. */
const remindersSeen = new Set();
async function checkReminders() {
  const p = app.profession; if (!app.staging || !canRemind(window) || !cats[p] || !['overview', 'scotland'].includes(app.page) || !app.state.stage || remindersSeen.has(p)) return; remindersSeen.add(p);
  const keys = await pendingDeadlines(window), stale = staleNotices(keys, cats[p].timeline, `${p.slice(0, 3)}:`, !stagingProblems[p]?.length); keys.filter(k => !stale.includes(k)).forEach(k => app.reminding.add(k));
  let off = 0; for (const k of stale) if (await cancelDeadline(k, window)) off++;
  if (app.profession !== p) return; if (off) { app.toast = 'A date you had a reminder for has changed, so the old reminder is off. Set it again if you still want it.'; say(app.toast); } if (keys.length) render();
}
/** A postcode that was typed but not found is kept so it can be corrected. It goes when everything is deleted, and any lookup still running is ignored. */
const forgetPostcode = () => { app.homeTried = ''; app.homeError = null; lookup++; };
/** Draw the page again and put the keyboard somewhere that is there now. True, so that the page is not drawn twice. */
const again = async sel => { await render(); const el = sel && (root.querySelector(sel) || root.querySelector('h1')); el?.focus({ preventScroll: true }); return true; };
/** After a decision: say what was done and what is next, and bring the top of the next one into view. The keyboard stays on the same button. */
const walked = async done => {
  const now = progress(app.walk, app.marks()), next = now.id && app.cat.byId.get(now.id); say(`${done} ${next ? `Next: ${app.mod.title(next)}, ${now.at + 1} of ${now.total}.` : 'That was the last one.'}`);
  await render(); // On a phone the next card starts at the top of the screen, because little of it would show under the headings.
  (root.querySelector('.walk-top') || root.querySelector('.review h1'))?.scrollIntoView({ block: matchMedia('(max-width: 620px)').matches ? 'start' : 'nearest' }); return true;
};
/** How many are left, once a filter has changed. The count is on the page too, but a part of the page that is replaced is not reliably read out. */
const sayCount = () => { const text = root.querySelector('.found p')?.textContent; if (text) say(text); };
/** Something else, such as another tab, has already removed what a button was for. */
const gone = what => { app.toast = `${what} is no longer there.`; say(app.toast); };
/** Give one question a new answer, worked out from the one on the page. The first answer to a question starts by mattering quite a bit. */
const answer = (kind, id, change) => { const shown = app.prefs(kind); setPrefs(kind, p => ({ ...p, answers: { ...p.answers, [id]: change(shown.answers[id]) }, weights: { ...p.weights, [id]: shown.weights[id] ?? 3 } })); };
const setPrefs = (kind, change) => app.store.update(s => ({ prefs: { ...s.prefs, [kind]: change({ weights: {}, answers: {}, hard: [], ...s.prefs[kind] }) } }));

// Holding Enter must not press a button again and again, and a double click must not also remove the item that moves up into the gap.
document.addEventListener('keydown', event => { if (event.repeat && event.key === 'Enter' && event.target.closest?.('[data-act], main a')) event.preventDefault(); });
const REMOVES = ['trainer-drop', 'visit-drop', 'dropscenario', 'dropimport', 'unhard', 'hide', 'unfilter', 'search-drop'];
let removed = -Infinity;
document.addEventListener('click', async event => {
  const el = event.target.closest('[data-act]'); if (!el || !ACTS[el.dataset.act]) return;
  if (REMOVES.includes(el.dataset.act) || (el.dataset.act === 'save' && app.page === 'saved') || el.dataset.key?.startsWith('drop-')) { if (event.timeStamp - removed < 400) return; removed = event.timeStamp; }
  // A double click must not also decide on the next one. Keys and swipes press the button too, but are one press each.
  if (el.dataset.act === 'decide' && event.detail) { if (event.timeStamp - removed < 400) return; removed = event.timeStamp; }
  if (app.profession && syncBoth(app.profession)) { await changedElsewhere(app.profession); return; }
  if (el.dataset.act !== 'shut') opener = keyOf(el);
  const before = location.hash; let done; try { done = await ACTS[el.dataset.act](el, event); } catch (error) { oops(error); } if (location.hash === before && !done) render();
});
/* One at a time: keys, and a swipe on a touch screen. Each only presses the button that is on the page, so it can do nothing the buttons cannot. */
const reviewing = () => app.staging && app.page === 'review', press = value => root.querySelector(value === 'undo' ? '.review [data-act=undecide]' : `.review [data-act=decide][data-value=${value}]`)?.click();
document.addEventListener('keydown', event => {
  if (!reviewing() || app.extras.get().keysOff) return;
  const { key, ctrlKey, altKey, metaKey, repeat, isComposing, target } = event, value = keyFor({ key, ctrlKey, altKey, metaKey, repeat, isComposing, typing: !!target.closest?.('input, select, textarea') || target.isContentEditable });
  if (value) { event.preventDefault(); press(value); }
});
let drag = null;
/** Someone who has zoomed in needs a sideways drag to look around, so then the card is left alone. The edges belong to the phone's own Back gesture. */
const EDGE = 24, zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01, still = matchMedia('(prefers-reduced-motion: reduce)');
window.visualViewport?.addEventListener('resize', () => root.classList.toggle('zoomed', zoomed()));
const letGo = () => { if (!drag) return; drag.card.style.translate = ''; drag.card.classList.remove('dragged'); drag.hint.textContent = ''; drag = null; };
document.addEventListener('pointerdown', e => {
  if (drag) { letGo(); return; } // a second finger is not a swipe
  const card = reviewing() && e.pointerType === 'touch' && e.isPrimary && e.target.closest?.('[data-swipe]'); if (!card || zoomed() || e.clientX < EDGE || e.clientX > innerWidth - EDGE) return;
  drag = { card, hint: card.querySelector('.swipe-hint'), pointer: e.pointerId, x: e.clientX, y: e.clientY };
});
document.addEventListener('pointermove', e => {
  if (e.pointerId !== drag?.pointer) return; const dx = e.clientX - drag.x, would = swipe(dx, e.clientY - drag.y, drag.card.offsetWidth);
  if (!still.matches) { drag.card.style.translate = `${dx}px`; drag.card.classList.add('dragged'); }
  drag.hint.textContent = would ? `Let go for ${KEYS.find(k => k[1] === would)[2]}` : '';
});
document.addEventListener('pointerup', e => {
  if (e.pointerId !== drag?.pointer) return; const { card } = drag, value = swipe(e.clientX - drag.x, e.clientY - drag.y, card.offsetWidth); letGo();
  if (value && card.isConnected) press(value); // if the page was drawn again meanwhile, this may no longer be the card on it
});
document.addEventListener('pointercancel', e => { if (e.pointerId === drag?.pointer) letGo(); }); // the browser has taken it for a scroll
/** Nothing a person presses may fail without a word. */
function oops(error) { console.error(error); app.toast = 'That did not work. What you saved before is safe on this device. Reload the page and try again.'; say(app.toast); }
// The address after the # names a page here, so following this link as it is would leave the page.
document.addEventListener('click', event => { if (!event.target.closest('a.skip')) return; event.preventDefault(); const main = document.getElementById('main'); main.tabIndex = -1; main.focus(); main.scrollIntoView(); });

/** Save a note, or a visit, without drawing the page again: that would move the cursor. It goes to the list or visit it was typed under, whatever page is opening next. */
function keep(el) {
  const { id, list } = el.dataset;
  // Everything was deleted in another tab, and this one has not heard yet. There is nothing left for the note to belong to.
  if (el.dataset.change === 'savednote' && stores[el.dataset.owner].saved() && storage.getItem(stores[el.dataset.owner].key) === null) { syncBoth(el.dataset.owner); changedElsewhere(el.dataset.owner); return false; }
  const kept = el.dataset.change === 'savednote' ? extras[el.dataset.owner].update(s => ({ saved: setNote(s.saved, id, el.value) })) : stores[el.dataset.owner].update(s => {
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
  if (el.dataset.change === 'note' || el.dataset.change === 'visit' || el.dataset.change === 'savednote') keep(el);
  if (el.dataset.change === 'filter' && el.type === 'search') { clearTimeout(typing); const on = location.hash.split('?')[0]; typing = setTimeout(async () => { if (app.staging) { if (location.hash.split('?')[0] !== on) return; /* they have left the list */ address({ ...app.filters, q: el.value }); await render(); sayCount(); return; } app.filters[el.name] = el.value; app.limit = 30; render(); }, 140); }
  if (el.dataset.change === 'trial-rank') { app.trial.rank = Number(el.value); render(); }
});
document.addEventListener('change', event => changed(event).catch(error => { oops(error); render(); }));
async function changed(event) {
  const el = event.target, what = el.dataset.change;
  if (drawing || !what || (what === 'filter' && el.type === 'search') || what === 'trial-rank') return;
  if (app.staging && (what === 'facet' || what === 'filter')) {
    const { id } = el.dataset, on = el.type === 'checkbox' ? el.checked : !!el.value;
    address(what === 'facet' ? toggle(app.filters, app.filterSpecs(pages.kindOf(app)).find(s => s.id === id), el.value, on) : { ...app.filters, [el.name]: el.type === 'checkbox' ? el.checked : el.value }); await render(); sayCount(); return;
  }
  if (what === 'filter') { app.filters[el.name] = el.type === 'checkbox' ? el.checked : el.value; app.limit = 30; }
  else if (what === 'match') app.store.update({ [el.name]: el.value || null, ...(el.name === 'schoolId' && { groupId: null }) });
  else if (what === 'position') { if (Number(el.value) >= 1) setList(el.dataset.kind, l => rank.moveTo(l, el.dataset.id, el.value), `${nameOf(el.dataset.id)} moved to ${el.value}.`); }
  else if (what === 'note' || what === 'savednote') { if (keep(el)) say('Note saved.'); return; }
  else if (what === 'hard') { const [id, value] = el.value.split('|'), shown = app.prefs(el.dataset.kind).hard; if (id) setPrefs(el.dataset.kind, p => ({ ...p, hard: [...p.hard.filter((_, i) => !(shown[i]?.id === id && shown[i].value === value)), { id, value }] })); }
  else if (what === 'mark') { const { kind, id, option } = el.dataset; answer(kind, id, old => setMark(old, option, el.value)); }
  else if (what === 'amount') { const { kind, id } = el.dataset, box = name => root.querySelector(`main [name="${name}-${CSS.escape(id)}"]`); answer(kind, id, () => amountAnswer(box('amount').value, box('more')?.checked)); setTimeout(render); /* once the Tab key has moved on, or it would be brought back */ return; }
  else if (what === 'trial-pref') { const i = Number(el.name.slice(5)), p = [...app.trial.prefs], j = p.indexOf(el.value); [p[i], p[j]] = [p[j], p[i]]; app.trial.prefs = p; }
  else if (what === 'visit') { keep(el); return; }
  else if (what === 'tick') {
    const { id } = el.dataset, on = el.checked, title = app.cat.timeline.find(i => i.id === id)?.title || 'That date'; app.remind = null;
    app.extras.update(s => { const { [id]: _, ...rest } = s.checklist; return { checklist: on ? { ...rest, [id]: true } : rest }; }); say(`${title}: ${on ? 'ticked as done' : 'no longer ticked'}.`);
  }
  else if (what === 'file') { await openFile(el.files[0]); }
  else if (what === 'sheet') { app.pending.sheet = Number(el.value); reread(); }
  else if (what === 'column') { const { fields } = app.pending.columns; if (el.value === '') delete fields[el.name]; else fields[el.name] = Number(el.value); reread(true); }
  else if (what === 'postcolumn') { const cols = app.pending.columns, [y, o] = el.name.split(':').slice(1).map(Number); cols.posts = cols.posts.filter(p => !(p.year === y && p.order === o && p.what === 'specialty')); if (el.value !== '') cols.posts.push({ year: y, order: o, what: 'specialty', column: Number(el.value) }); reread(true); }
  else if (what === 'pendingschool') { app.pending.schoolId = el.value; }
  else if (what === 'restore') {
    try { if (el.files[0].size > 5e6) throw new Error('That file is too large to be a backup.'); const data = JSON.parse(await el.files[0].text()); if (confirm(app.staging ? restoreWords(app.mod, data) : `Replace what you have saved for ${app.mod.name} with this backup?`)) { app.store.restore(data); app.extras.restore(data); app.trail = []; app.toast = 'Backup restored.'; } }
    catch (error) { app.toast = error instanceof SyntaxError ? 'That file is not a backup we can read.' : error.message; }
    say(app.toast || '');
  }
  render();
}
let lookup = 0;
document.addEventListener('submit', event => { event.preventDefault(); submitted(event.target).catch(error => { oops(error); render(); }); });
async function submitted(form) {
  if (form.dataset.form === 'home') {
    const button = form.querySelector('button.primary'); button.disabled = true; button.textContent = 'Looking up…';
    const store = app.store, deletions = store.deletions(), text = form.postcode.value, mine = ++lookup, stale = () => mine !== lookup || (store.sync(), deletions !== store.deletions());
    try { const home = await answered(() => findPostcode(text), () => !stale(), e => e.unreached); if (!home || stale()) return; app.homeError = null; app.homeTried = ''; emptied('postcode'); store.update({ home }); say(`Home set to ${home.label}.`); }
    catch (error) { if (stale()) return; app.homeError = error.message; app.homeTried = text; say(error.message); }
    await render(); if (document.activeElement === document.body) root.querySelector('[data-key=home-save]')?.focus({ preventScroll: true });
  }
  if (form.dataset.form === 'savesearch') {
    const kind = pages.kindOf(app), query = app.searchQuery(kind); let answer; const kept = app.extras.update(s => { answer = addSearch(s.searches, { name: form.searchname.value, kind, query }); return answer.problem ? {} : { searches: answer.list }; });
    app.searchError = answer.problem ? { at: 'new', text: answer.problem } : null; if (!answer.problem) { app.naming = false; emptied('searchname'); }
    if (answer.problem || kept) say(answer.problem || `Saved as ${answer.search.name}.`); await again(answer.problem ? '[name=searchname]' : '[data-key=search-kept]');
  }
  if (form.dataset.form === 'rename') {
    const { id } = form.dataset; let answer; const kept = app.extras.update(s => { answer = renameSearch(s.searches, id, form.rename.value); return answer.problem ? {} : { searches: answer.list }; });
    app.searchError = answer.problem ? { at: id, text: answer.problem } : null; if (!answer.problem) app.renaming = null;
    if (answer.problem || kept) say(answer.problem || `Renamed to ${answer.search.name}.`); await again(answer.problem ? '[name=rename]' : `[data-key="rename-${CSS.escape(id)}"]`);
  }
  if (form.dataset.form === 'must') {
    const { kind } = form.dataset, [id, value] = form.must.value.split('|'), chosen = form.must.selectedOptions[0]; if (!id) { form.must.focus(); say('Choose one first.'); return; }
    // The older must-haves are read as the newer ones here, so compare with what is on the page.
    if (!app.prefs(kind).hard.some(r => r.id === id && r.value === value)) setPrefs(kind, p => ({ ...p, hard: addMust(p.hard, { id, value }) }));
    say(`${chosen.parentElement.label} ${chosen.textContent} added.`); await again('[name=must]');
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
}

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

addEventListener('hashchange', () => { app.limit = 30; app.naming = false; app.renaming = null; app.searchError = null; app.remind = null; app.toast = app.waiting; app.waiting = null; app.undo = null; render(); });
/* A copy of the page from before the second record knows only the first. When someone chooses Delete everything there, in an open
 * tab or in an old copy kept for use offline, only the first goes. They meant all of it, notes included, so the second goes too. */
const heard = Object.fromEntries(PROFESSIONS.map(p => [p, 0]));
function followDeletion(p) {
  if (stores[p].deletions() === heard[p]) return; heard[p] = stores[p].deletions(); clearSecond(p);
}
function clearSecond(p) { extras[p].clear(); copy?.remove(extras[p].key).catch(() => { /* asked again at the next visit */ }); }
function syncBoth(p) { const changed = [stores[p].sync(), extras[p].sync()].some(Boolean); followDeletion(p); return changed; }
/** The same, for a deletion made while no copy of this page was open. The second record is only ever written after the first, so
 * alone it is what a deletion left. In the phone app the first may only be out of reach: then nothing is deleted. */
async function leftOver(p) {
  if (stores[p].saved() || !extras[p].saved()) return;
  if (copy) try { if (await copy.get(stores[p].key) != null) return; } catch { return; }
  clearSecond(p);
}
async function changedElsewhere(profession) {
  if (!stores[profession].saved()) forgetPostcode();
  if (profession === 'medicine' && cats.medicine) { try { const own = await idb.allImports(), mine = stores.medicine.saved() ? imports.filter(i => i.unkept && !own.some(o => o.id === i.id)) : []; imports.splice(0, imports.length, ...own, ...mine); } catch { /* keep what is on the page */ } rebuild(); }
  if (profession === app.profession) { app.undo = null; app.toast = 'Your choices changed in another tab. This page now shows them.'; render(); }
}
addEventListener('storage', () => { for (const p of PROFESSIONS) if (syncBoth(p)) changedElsewhere(p); });
// Our own worker, for this folder only. Without it the pharmacy worker answers for these pages when offline.
if ('serviceWorker' in navigator && location.protocol !== 'file:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
/** Something worth keeping has been saved: more than the stage alone. */
const worthKeeping = s => Object.values(s.lists).some(l => l.order.length) || Object.keys(s.prefs).length + s.trainers.length + Object.keys(s.visits).length + s.scenarios.length > 0;
let asked = false;
for (const p of PROFESSIONS) for (const record of [stores[p], extras[p]]) record.subscribe(s => {
  followDeletion(p); // saving looks at what other tabs did first, and may be what finds the deletion
  // Some browsers ask the person, so this waits until there is something to keep, and asks once a visit.
  if (flags.staging && !asked && record.saved() && (record === extras[p] || worthKeeping(s))) { asked = true; persist(window); }
  if (copy && record.saved()) copy.set(record.key, JSON.stringify(s)).catch(() => { /* the page still works from its own copy */ });
});
// Leaflet is loaded with "defer", as modules are, so it is ready before this runs.
if (copy) bringBack({ local: storage, copy }, PROFESSIONS.flatMap(p => [stores[p].key, extras[p].key])).then(() => { for (const p of PROFESSIONS) { stores[p].sync(); extras[p].sync(); } return Promise.all(PROFESSIONS.map(leftOver)); }).then(() => render());
else { PROFESSIONS.forEach(leftOver); render(); }
