/* What the person has chosen, kept on this device. One record per profession, so nothing crosses over.
 *
 * The keys are not in the pharmacy app's cloud-sync list on purpose: that sync removes tracked keys it does not
 * recognise, and it must never touch these. Signing in from here is a later step (docs/expansion/03-database.md). */
import { emptyList } from './ranking.js?v=20261225143515-81b1cda715';

const BASE = 'atlas-pathways-v1';
export const keyFor = profession => `${BASE}:${profession}`;
export const PROFESSIONS = ['medicine', 'dentistry'];

export const blank = () => ({
  version: 1, stage: null, schoolId: null, groupId: null, pathway: null, home: null,
  prefs: {}, scenarios: [], lists: {}, hidden: {}, compare: [], visits: {}, trainers: [], updated: null
});
const isObject = v => v && typeof v === 'object' && !Array.isArray(v);

/** Accept only the fields we know, with the right shapes. Used for storage and for restored backups alike. */
export function clean(input) {
  const out = blank();
  if (!isObject(input)) return out;
  for (const key of ['stage', 'schoolId', 'groupId', 'pathway', 'updated']) if (typeof input[key] === 'string') out[key] = input[key].slice(0, 200);
  if (isObject(input.home) && Number.isFinite(input.home.lat) && Number.isFinite(input.home.lng)) out.home = { label: String(input.home.label || 'Home').slice(0, 40), lat: input.home.lat, lng: input.home.lng };
  for (const [kind, p] of Object.entries(isObject(input.prefs) ? input.prefs : {}).slice(0, 10)) if (isObject(p)) out.prefs[kind] = cleanPrefs(p);
  if (Array.isArray(input.scenarios)) out.scenarios = input.scenarios.filter(isObject).slice(0, 60).map(s => ({ id: String(s.id).slice(0, 60), kind: String(s.kind).slice(0, 40), name: String(s.name).slice(0, 60), prefs: cleanPrefs(s.prefs || {}) }));
  for (const [key, l] of Object.entries(isObject(input.lists) ? input.lists : {}).slice(0, 60)) {
    if (!isObject(l) || !Array.isArray(l.order)) continue;
    const order = [...new Set(l.order.filter(x => typeof x === 'string'))].slice(0, 5000), known = new Set(order);
    out.lists[key] = { ...emptyList(), order, manual: Object.fromEntries(Object.keys(l.manual || {}).filter(id => known.has(id)).map(id => [id, true])),
      notes: Object.fromEntries(Object.entries(l.notes || {}).filter(([id, t]) => known.has(id) && typeof t === 'string').map(([id, t]) => [id, t.slice(0, 2000)])) };
  }
  out.hidden = Object.fromEntries(Object.keys(isObject(input.hidden) ? input.hidden : {}).slice(0, 5000).map(id => [id, true]));
  if (Array.isArray(input.compare)) out.compare = input.compare.filter(x => typeof x === 'string').slice(0, 4);
  for (const [id, v] of Object.entries(isObject(input.visits) ? input.visits : {}).slice(0, 200)) if (isObject(v)) out.visits[id] = visit(v);
  if (Array.isArray(input.trainers)) out.trainers = input.trainers.filter(isObject).slice(0, 60).map(t => ({ id: String(t.id).slice(0, 60), name: String(t.name || '').slice(0, 120), place: String(t.place || '').slice(0, 120), rural: t.rural === true, ...(Number.isFinite(t.lat) && Number.isFinite(t.lng) ? { lat: t.lat, lng: t.lng } : {}) }));
  return out;
}
const cleanPrefs = p => ({
  weights: Object.fromEntries(Object.entries(isObject(p.weights) ? p.weights : {}).filter(([, w]) => Number.isFinite(Number(w))).map(([k, w]) => [k, Math.max(0, Math.min(5, Number(w)))])),
  answers: Object.fromEntries(Object.entries(isObject(p.answers) ? p.answers : {}).filter(([, a]) => typeof a === 'string' || typeof a === 'number' || (Array.isArray(a) && a.every(x => typeof x === 'string'))).map(([k, a]) => [k, a])),
  hard: (Array.isArray(p.hard) ? p.hard : []).filter(h => isObject(h) && typeof h.id === 'string').slice(0, 20).map(h => ({ id: h.id, value: h.value }))
});
const visit = v => ({ when: /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(v.when) ? v.when.slice(0, 16) : '', state: ['', 'asked', 'booked', 'done'].includes(v.state) ? v.state : '', note: String(v.note || '').slice(0, 2000) });

/** One saved record: read once, checked, and written whole on every change. Used for the main record here and the newer one in extras.js. */
export function createRecord(storage, key, clean, stamp = () => ({})) {
  const listeners = new Set();
  let state, problem = null, saved = null, deletions = 0;
  try { saved = storage.getItem(key); state = clean(JSON.parse(saved || 'null')); }
  catch { state = clean(null); problem = 'Your saved choices could not be read, so this page started empty. The unreadable copy has been kept on this device.'; try { storage.setItem(`${key}:unreadable`, storage.getItem(key)); } catch { /* storage unavailable */ } }
  const record = {
    key,
    get: () => state,
    problem: () => problem,
    /** Whether anything is saved on this device. */
    saved: () => saved !== null,
    /** How often the record has been deleted. A lookup that started before a deletion must not write its result afterwards. */
    deletions: () => deletions,
    /** Take over what another tab saved or deleted. Without this, an old tab would write its own copy back. True if anything changed. */
    sync() {
      let now; try { now = storage.getItem(key); } catch { return false; }
      if (now === saved) return false;
      saved = now; if (now === null) deletions++;
      try { state = clean(JSON.parse(now || 'null')); } catch { return false; }
      return true;
    },
    update(change) {
      record.sync();
      state = { ...state, ...(typeof change === 'function' ? change(state) : change), ...stamp() };
      try { const text = JSON.stringify(state); storage.setItem(key, text); saved = text; problem = null; }
      catch { problem = 'This browser is not letting the page save. Your changes will be lost when you close it, so download a copy from My data.'; }
      listeners.forEach(fn => fn(state));
      return !problem;
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    clear() { storage.removeItem(key); storage.removeItem(`${key}:unreadable`); saved = null; deletions++; state = clean(null); listeners.forEach(fn => fn(state)); }
  };
  return record;
}

export function createStore(storage, profession, now = () => new Date()) {
  if (!PROFESSIONS.includes(profession)) throw new Error(`Unknown profession ${profession}`);
  const record = createRecord(storage, keyFor(profession), clean, () => ({ updated: now().toISOString() }));
  return {
    ...record,
    backup: () => ({ app: 'placement-atlas-pathways', version: 1, profession, savedAt: now().toISOString(), state: record.get() }),
    restore(file) {
      if (file?.app !== 'placement-atlas-pathways') throw new Error('That is not a Placement Atlas Pathways backup.');
      if (file.profession !== profession) throw new Error(`That backup is for ${file.profession}, and you are in ${profession}. Switch profession first.`);
      return record.update(clean(file.state));
    }
  };
}
