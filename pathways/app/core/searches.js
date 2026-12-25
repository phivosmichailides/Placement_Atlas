/* Filters, and the address that holds them, so that a reload, Back and a shared link all bring the same list back.
 *
 * A profession says what each kind of thing can be filtered by, as data (FILTERS in professions/*.js):
 *   { id, label,
 *     param?            its name in the address, if the id is already taken there
 *     read(item, cat)   the item's value, or a list of them. Nothing at all if it is not published
 *     options?          [[value, label]], or a function (items, cat) that gives them. Left out: whatever the items have
 *     name?(value, cat) the words for a value, when there are no options to take them from
 *     single?           only one value makes sense at a time
 *     every?            an item has to have all the chosen values. Otherwise any one of them will do
 *     flag?             a yes or no question. `read` answers it }
 * Here a filter's values are always a list: { q, hidden, sort, region: ['wales'] }. The older pages keep one word instead of
 * a list, and `passes` takes both.
 *
 * A saved search is a name and an address query. Its results are worked out each time and never stored. */
import { LIMITS } from './extras.js?v=20261225143515-81b1cda715';

export const SORTS = ['name', 'distance', 'filled'];
/** Names in the address that mean something else already. */
export const RESERVED = ['kind', 'q', 'hidden', 'sort', 'sample', 'ids', 'beta', 'stage', 'postcode'];
const VALUES = 30, WORDS = 100;
export const paramOf = spec => spec.param || spec.id;
const listOf = v => [v].flat().filter(x => x !== null && x !== undefined && x !== '' && x !== false);

/* Filtering ------------------------------------------------------------------------------------------------------ */
export function passes(spec, item, wanted, cat) {
  const want = listOf(wanted); if (!want.length) return true;
  if (spec.flag) return !!spec.read(item, cat);
  const has = new Set(listOf(spec.read(item, cat)).map(String));
  return spec.every ? want.every(v => has.has(String(v))) : want.some(v => has.has(String(v)));
}
/** What can be chosen: what the profession says, or what these items have, from A to Z. */
export function optionsOf(spec, items, cat) {
  if (spec.options) return typeof spec.options === 'function' ? spec.options(items, cat) : spec.options;
  const values = [...new Set(items.flatMap(i => listOf(spec.read(i, cat))))];
  return values.map(v => [v, spec.name?.(v, cat) ?? v]).sort((a, b) => String(a[1]).localeCompare(String(b[1])));
}
/** One entry for each filter in use, in the order they are on the page. A value we do not know is not repeated: anyone can write an address. */
export function activeOf(specs, filters, items, cat) {
  const out = filters.q?.trim() ? [{ id: 'q', value: '', label: `Words: ${filters.q.trim()}` }] : [];
  for (const spec of specs) {
    const chosen = listOf(filters[spec.id]); if (!chosen.length) continue;
    if (spec.flag) { out.push({ id: spec.id, value: '1', label: spec.label }); continue; }
    const words = new Map(optionsOf(spec, items, cat).map(([v, l]) => [String(v), l]));
    for (const v of chosen) out.push({ id: spec.id, value: v, label: `${spec.label}: ${words.get(String(v)) ?? spec.name?.(v, cat) ?? 'no longer listed'}` });
  }
  if (filters.hidden) out.push({ id: 'hidden', value: '1', label: 'Showing hidden ones' });
  return out;
}
/** The same filters with one value added or taken away. */
export function toggle(filters, spec, value, on) {
  const rest = listOf(filters[spec.id]).filter(v => v !== value);
  return { ...filters, [spec.id]: !on ? rest : spec.single ? listOf(value) : [...rest, value] };
}

/* The address ----------------------------------------------------------------------------------------------------- */
/** Read the filters out of an address. Whatever is not a filter of this kind is ignored. */
export function readQuery(specs, query) {
  const get = query instanceof URLSearchParams ? query : new URLSearchParams(query || ''), out = {}, q = (get.get('q') || '').slice(0, WORDS);
  if (q) out.q = q; // not trimmed: the space at the end is where the next word starts
  if (get.get('hidden') === '1') out.hidden = true;
  if (SORTS.includes(get.get('sort'))) out.sort = get.get('sort');
  for (const spec of specs) {
    const values = [...new Set(get.getAll(paramOf(spec)))].filter(v => v && v.length <= 200).slice(0, spec.single || spec.flag ? 1 : VALUES);
    if (values.length) out[spec.id] = values;
  }
  return out;
}
/** The other way round. Always in the same order, so that two searches for the same thing are the same text. */
export function writeQuery(specs, kind, filters, { sample = false } = {}) {
  const out = new URLSearchParams({ kind }); if (sample) out.set('sample', '1');
  if (filters.q?.trim()) out.set('q', filters.q);
  for (const spec of specs) { const values = listOf(filters[spec.id]); for (const v of spec.flag && values.length ? ['1'] : values) out.append(paramOf(spec), v); }
  if (filters.hidden) out.set('hidden', '1');
  if (SORTS.includes(filters.sort)) out.set('sort', filters.sort);
  return out.toString();
}
/** The query as it is kept: tidied, and with each filter's values in order. */
export const tidyQuery = (specs, kind, query) => { const get = new URLSearchParams(query), f = readQuery(specs, get); for (const s of specs) if (f[s.id]) f[s.id] = [...f[s.id]].sort(); return writeQuery(specs, kind, { ...f, q: f.q?.trim() }, { sample: get.get('sample') === '1' }); };
export const isSample = query => new URLSearchParams(query).get('sample') === '1';
export const anyIn = filters => Object.values(filters).some(v => Array.isArray(v) ? v.length : v);

/* Saved searches -------------------------------------------------------------------------------------------------- */
export const SEARCH_LIMIT = LIMITS.searches;
const tidyName = name => String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, LIMITS.name), plain = name => name.toLocaleLowerCase('en-GB');
const nameProblem = (list, name, id) => !name ? 'Give it a name first.' : list.some(s => s.id !== id && plain(s.name) === plain(name)) ? 'You already have a search with that name.' : null;
/** Each of these answers { list, search } or { problem } in words for the page. The list passed in is never changed. */
export function addSearch(list, { name, kind, query }, now = new Date()) {
  const wanted = tidyName(name), problem = nameProblem(list, wanted);
  if (problem) return { problem };
  if (list.length >= SEARCH_LIMIT) return { problem: `You can keep ${SEARCH_LIMIT} searches. Delete one first.` };
  if (query.length > LIMITS.query) return { problem: 'There are too many filters to save. Take some off first.' };
  let id = `q${now.getTime().toString(36)}`; while (list.some(s => s.id === id)) id += 'x';
  const search = { id, name: wanted, kind, query, created: now.toISOString() };
  return { list: [...list, search], search };
}
export function renameSearch(list, id, name) {
  const wanted = tidyName(name), old = list.find(s => s.id === id); if (!old) return { problem: 'That search is no longer there.' };
  const problem = nameProblem(list, wanted, id); if (problem) return { problem };
  const search = { ...old, name: wanted }; return { list: list.map(s => s.id === id ? search : s), search };
}
export const removeSearch = (list, id) => list.filter(s => s.id !== id);
export const findSearch = (list, query) => list.find(s => s.query === query) || null;

/** What a shared link to this search holds: pairs for pageLink (core/platform.js), which has the last word on each value.
 * Things they have hidden are their own business, and would mean nothing to someone else. */
export function sharedPairs(specs, query) {
  const get = new URLSearchParams(query), names = ['sample', 'q', ...specs.map(paramOf), 'sort'];
  return [...get].filter(([k]) => names.includes(k));
}
