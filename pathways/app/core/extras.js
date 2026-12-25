/* What the newer features remember: things saved for later, saved searches, quick decisions, how much each area counts,
 * a checklist, and whether the guided set-up is done.
 *
 * It has a key of its own. A copy of the page from before this existed keeps only the fields it knows, so if this were in
 * the main record, an old tab that is still open would delete it. An old copy never reads or writes this key.
 *
 *   { version: 1, saved: { id: { at, kind?, name?, note? } }, searches: [{ id, name, kind, query, created }],
 *     decisions: { id: 'yes' | 'maybe' | 'no' },
 *     emphasis: { kind: { dimension: 0 | 0.5 | 1 | 1.5 | 2 } }, checklist: { eventId: true }, setup: { kind: true },
 *     keysOff?: true } */
import { PROFESSIONS, createRecord } from './store.js?v=20261225143515-81b1cda715';
import { EMPHASIS } from './recommend.js?v=20261225143515-81b1cda715';

export const extrasKeyFor = profession => `atlas-pathways-x1:${profession}`;
export const LIMITS = { saved: 5000, searches: 30, decisions: 5000, emphasis: 10, checklist: 500, setup: 10, id: 300, name: 60, query: 1000, itemName: 200, note: 2000 };
export const blank = () => ({ version: 1, saved: {}, searches: [], decisions: {}, emphasis: {}, checklist: {}, setup: {} });

const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v), text = v => typeof v === 'string' ? v : '';
/** The entries of one part that have a usable id and a usable value, up to its limit. `read` gives undefined for one to leave out.
 * Things saved and decided have ids from the lists, and a loaded file can make a long one. Nothing refuses such an id when it is
 * saved, so it must not be dropped here either (`longest`): that would lose the note with it. */
const entries = (part, limit, read, longest = LIMITS.id) => Object.fromEntries(Object.entries(isObject(part) ? part : {}).filter(([id]) => id && id.length <= longest).map(([id, v]) => [id, read(v)]).filter(([, v]) => v !== undefined).slice(0, limit));
const yes = v => v === true ? true : undefined;

/** Accept only the fields we know, with the right shapes. Used for storage and for restored backups alike. */
export function clean(input) {
  if (!isObject(input)) return blank();
  const ids = new Set();
  return {
    version: 1,
    saved: entries(input.saved, LIMITS.saved, v => isObject(v) ? { at: text(v.at).slice(0, 40), ...(text(v.kind) && { kind: v.kind.slice(0, 40) }), ...(text(v.name) && { name: v.name.slice(0, LIMITS.itemName) }), ...(text(v.note) && { note: v.note.slice(0, LIMITS.note) }) } : undefined, Infinity),
    searches: (Array.isArray(input.searches) ? input.searches : []).filter(s => isObject(s) && text(s.id) && text(s.name) && text(s.kind) && !ids.has(s.id) && ids.add(s.id)).slice(0, LIMITS.searches)
      .map(s => ({ id: s.id.slice(0, 60), name: s.name.slice(0, LIMITS.name), kind: s.kind.slice(0, 40), query: text(s.query).slice(0, LIMITS.query), created: text(s.created).slice(0, 40) })),
    decisions: entries(input.decisions, LIMITS.decisions, v => ['yes', 'maybe', 'no'].includes(v) ? v : undefined, Infinity),
    emphasis: entries(input.emphasis, LIMITS.emphasis, v => isObject(v) ? entries(v, 10, e => EMPHASIS.includes(e) ? e : undefined) : undefined),
    checklist: entries(input.checklist, LIMITS.checklist, yes),
    setup: entries(input.setup, LIMITS.setup, yes),
    ...(input.keysOff === true && { keysOff: true }) // the letter keys of One at a time. On unless turned off
  };
}

export function createExtras(storage, profession) {
  if (!PROFESSIONS.includes(profession)) throw new Error(`Unknown profession ${profession}`);
  const record = createRecord(storage, extrasKeyFor(profession), clean);
  return {
    ...record,
    /** What to put in a backup. Nothing at all if nothing is saved, so the file is the same as before for someone who has not used these features. */
    backup: () => record.saved() ? { extras: record.get() } : {},
    /** A backup from before these features has nothing to say about them, so what is here stays. */
    restore: file => isObject(file?.extras) ? record.update(clean(file.extras)) : true
  };
}

/** What restoring a copy would replace. A copy with nothing from the newer features leaves those as they are, and has to say so. */
export const restoreWords = (mod, data) => isObject(data?.extras) ? `Replace what you have saved for ${mod.name} with this backup? That includes Saved, saved searches, decisions, ticked dates and how much each area counts.`
  : `This copy has nothing in it from Saved, saved searches, decisions, ticked dates or how much each area counts, so those stay as they are now.\n\nIt replaces the rest of what you have for ${mod.name}: your stage, home area, answers, versions, rankings, hidden options and comparisons${mod.id === 'dentistry' ? ', visits and trainers' : ''}.\n\nGo on?`;
