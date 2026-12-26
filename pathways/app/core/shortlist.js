/* Things saved for later. This is not the ranking: it has no order that means anything, and saving or removing something
 * here never touches a ranked list.
 *
 *   saved: { id: { at, kind, name, note } }
 * The kind and the name are kept so that something that later leaves the catalogue can still be shown for what it was. The
 * name of something from a loaded file is not kept: the contents of that file stay out of this store (core/idb.js). */
import { LIMITS } from './extras.js?v=20261225165446-6390424edc';
import { canShareId } from './platform.js?v=20261225165446-6390424edc';

export const SAVED_LIMIT = LIMITS.saved, NOTE_LIMIT = LIMITS.note;

const indexes = new WeakMap();
/** Which kind of thing an id is, from the tables the profession names. Worked out once for each catalogue. */
export function kindIn(kinds, cat, id) {
  if (!indexes.has(cat)) indexes.set(cat, new Map(Object.entries(kinds).flatMap(([kind, { table }]) => cat[table].map(i => [i.id, kind]))));
  return indexes.get(cat).get(id) ?? null;
}
/** The new list, or null if it is full. Saving something twice changes nothing. */
export function save(saved, { id, kind, name }, now = new Date()) {
  if (saved[id]) return saved;
  if (Object.keys(saved).length >= SAVED_LIMIT) return null;
  return { ...saved, [id]: { at: now.toISOString(), kind, ...(name && canShareId(id) && { name: String(name).slice(0, LIMITS.itemName) }) } };
}
export const unsave = (saved, id) => { const next = { ...saved }; delete next[id]; return next; };
export function setNote(saved, id, text) {
  if (!saved[id]) return saved;
  const { note, ...rest } = saved[id], kept = String(text ?? '').slice(0, NOTE_LIMIT); return { ...saved, [id]: kept ? { ...rest, note: kept } : rest };
}

/** The list by kind, in the profession's own order, newest first. `sample` picks the made-up things or the real ones, never both.
 * Something that has left the catalogue has `item: null` and is still here. */
export function byKind(saved, { kinds, cat, sample = false }) {
  const rows = Object.entries(saved).map(([id, s], at) => { const item = cat.byId.get(id) || null; return { id, item, kind: kindIn(kinds, cat, id) || (Object.hasOwn(kinds, s.kind) ? s.kind : null), name: s.name || '', note: s.note || '', at: s.at || '', place: at }; })
    .filter(r => (r.item ? !!r.item.fictional : /^(med|den):(practice:)?sample/.test(r.id)) === sample)
    .sort((a, b) => b.at.localeCompare(a.at) || b.place - a.place);
  return [...Object.keys(kinds), null].map(kind => ({ kind, rows: rows.filter(r => r.kind === kind) })).filter(g => g.rows.length);
}
/** The rows of a spreadsheet, headings first. `describe` gives an item's own columns. Pass it to toCSV, which makes typed text safe. */
export function savedTable(rows, describe) {
  const list = rows.map(r => ({ ...(r.item ? describe(r.item) : { Name: `No longer listed: ${r.name || r.id}` }), 'Saved on': r.at.slice(0, 10), Notes: r.note })), last = ['Saved on', 'Notes'];
  const heads = [...new Set(list.flatMap(Object.keys))].filter(h => !last.includes(h)).concat(last);
  return [heads, ...list.map(r => heads.map(h => r[h] ?? ''))];
}
