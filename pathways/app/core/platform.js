/* What the device can do: share, keep saved choices, remind, open a map.
 *
 * In the phone app, the app puts window.PlacementAtlasNative there (the contract is docs/expansion/11-native-preparation.md).
 * In a browser it is not there. Every function asks in the same order: the app, then the browser, then what a plain page
 * can do. It asks at each call and for each method, so half a bridge, or one with another version, ends at the browser.
 * `win` is the window, passed in so that tests can use a made-up one.
 *
 * What may be shared: the address of a page, one item, a list of ids, or a saved search the person chose to share. Never
 * answers, a postcode, notes, a trainer's name, or anything from a file the person loaded. pageLink and cleanLink are the only ways to make or pass on an address. */
const bridge = win => win?.PlacementAtlasNative?.version === 1 ? win.PlacementAtlasNative : null;
const method = (win, name) => typeof bridge(win)?.[name] === 'function' ? bridge(win)[name].bind(bridge(win)) : null;
/** Whether the phone app is there, whatever it can do. */
export const isNative = (win = globalThis) => !!bridge(win);

/* Links --------------------------------------------------------------------------------------------------------- */
/* Inside the phone app the page's own address is the phone. A link has to open for someone else, so it is the website's. */
const homeOf = win => isNative(win) ? 'https://placementatlas.co.uk/pathways/' : `${win.location.origin}${win.location.pathname}`;
const PROFESSION = /^(medicine|dentistry)$/, PAGE = /^[a-z][a-z-]{0,30}$/, KIND = /^[a-z]{1,20}$/;
export const LIST_LIMIT = 200;
/** Ids made from a loaded file hold its codes and names (core/import.js). A group in it gets ":g:" after the real school's id, so it does not start like the rest. */
const fromFile = id => /^med:import:|:g:/.test(id);
/** An id we published. A trainer is someone the person typed in. */
export const canShareId = id => typeof id === 'string' && /^(med|den):[\w:.()/&+ -]{1,200}$/.test(id) && !fromFile(id);
const TAKEN = ['kind', 'ids', 'beta', 'stage'], POSTCODE = /\b[a-z]{1,2}\d[a-z\d]?\s*\d[a-z]{2}\b/i;
/** One part of a saved search. The words are what the person typed, so they may be anything but a postcode. Every other value is one we published. */
const canSharePart = ([name, value]) => KIND.test(name) && !TAKEN.includes(name) && typeof value === 'string' && (name === 'q' ? value.length <= 100 && !POSTCODE.test(value) : /^[\w:.()/&+' -]{1,200}$/.test(value) && !value.startsWith('trainer:') && !fromFile(value));
/** The address of a page, of one item (`id`), of a list (`ids`) or of a search (`search`, pairs of name and value). null if any part of it may not be shared. */
export function pageLink({ profession, page = 'overview', id, ids, kind, search = [] }, win = globalThis) {
  if (!PROFESSION.test(profession) || !PAGE.test(page) || (kind !== undefined && !KIND.test(kind))) return null;
  if ((id !== undefined && !canShareId(id)) || (ids !== undefined && !(Array.isArray(ids) && ids.length && ids.length <= LIST_LIMIT && ids.every(canShareId))) || !search.every(canSharePart)) return null;
  const query = [kind && `kind=${kind}`, ...search.map(([k, v]) => `${k}=${encodeURIComponent(v)}`), ids && `ids=${ids.map(encodeURIComponent).join(',')}`].filter(Boolean).join('&');
  return `${homeOf(win)}#/${profession}/${page}${id ? `/${encodeURIComponent(id)}` : ''}${query ? `?${query}` : ''}`;
}
/** The same address with everything that is not needed taken off, such as a search someone typed. null if it is not one of our pages.
 * `keep` names the parts of a search to leave in, for when the search is the thing being shared. */
export function cleanLink(url, win = globalThis, keep = []) {
  try {
    const u = new URL(url, homeOf(win)); if (![homeOf(win), `${win.location.origin}${win.location.pathname}`].includes(u.origin + u.pathname)) return null;
    const [path, query] = u.hash.replace(/^#\//, '').split('?'), [profession, page, id, ...more] = path.split('/').map(decodeURIComponent), q = new URLSearchParams(query || '');
    return more.length ? null : pageLink({ profession, page, ...(id && { id }), ...(q.get('ids') && { ids: q.get('ids').split(',') }), ...(KIND.test(q.get('kind') || '') && { kind: q.get('kind') }), search: [...q].filter(([k]) => keep.includes(k)) }, win);
  } catch { return null; }
}

/* Sharing ------------------------------------------------------------------------------------------------------- */
const closed = error => error?.name === 'AbortError' || /cancel/i.test(error?.message || '');
/** Share a link, or a file the person asked for. Call it only from a tap or a click. `keep` is for cleanLink. Says which way was used:
 *   'app'     the phone app's share sheet
 *   'browser' the browser's own
 *   'copied'  the link is on the clipboard
 *   'closed'  a sheet opened and the person closed it. Nothing was shared, so nothing more is tried
 *   'none'    nothing worked, or the link may not be shared. The page keeps its own buttons, such as Download */
export async function share({ title = '', text = '', url, file, keep } = {}, win = globalThis) {
  const link = url ? cleanLink(url, win, keep) : null; if ((url && !link) || (!link && !file)) return 'none';
  const what = { title: String(title).slice(0, 120), ...(text && { text: String(text).slice(0, 300) }), ...(link && { url: link }), ...(file && { files: [file] }) };
  const app = method(win, 'share'), nav = win.navigator;
  if (app) try { return (await app(what))?.shared ? 'app' : 'closed'; } catch { /* the app could not: use the browser's way */ }
  if (typeof nav?.share === 'function') {
    let can = !file; if (file) try { can = nav.canShare?.({ files: [file] }) === true; } catch { can = false; }
    if (can) try { await nav.share(what); return 'browser'; } catch (error) { if (closed(error)) return 'closed'; }
  }
  // A link beside a file is not the file, so copying it would not be what was asked for.
  if (link && !file) try { await nav.clipboard.writeText(link); return 'copied'; } catch { /* no clipboard, or not allowed */ }
  return 'none';
}

/* Keeping what is saved ----------------------------------------------------------------------------------------- */
/** Ask the browser not to clear what is saved when space is short. A refusal changes nothing, so nobody needs to be told. */
export async function persist(win = globalThis) {
  const s = win.navigator?.storage; if (typeof s?.persist !== 'function') return false;
  try { return (typeof s.persisted === 'function' && await s.persisted()) || await s.persist() === true; } catch { return false; }
}
/** Where saved choices go. `local` is the working copy, or one that says it is blocked. `copy` is the phone app's second copy, or null.
 * The working copy is read in one step and the app's answers later, so the second can never stand in for the first. */
export function storageFor(win = globalThis) {
  let local; try { win.localStorage.getItem('x'); local = win.localStorage; } catch { local = { getItem: () => null, setItem() { throw new Error('storage is blocked'); }, removeItem() {} }; }
  const s = bridge(win)?.storage, whole = s && ['get', 'set', 'remove'].every(k => typeof s[k] === 'function'), ours = key => { if (!/^atlas-pathways-/.test(key)) throw new Error(`${key} is not ours`); return key; };
  return { local, copy: whole ? { get: async key => s.get(ours(key)), set: async (key, value) => s.set(ours(key), value), remove: async key => s.remove(ours(key)) } : null };
}
/** In the phone app, bring back anything its own copy still has and the web view has lost. Run it before the records are read. */
export async function bringBack({ local, copy }, keys) {
  if (!copy) return;
  for (const key of keys) try { if (local.getItem(key) === null) { const kept = await copy.get(key); if (typeof kept === 'string') local.setItem(key, kept); } } catch { /* nothing kept there, or no room */ }
}

/* Reminders ------------------------------------------------------------------------------------------------------ */
/* A web page cannot show a notice after it is closed. So outside the phone app the answer is always the calendar file,
 * and this never asks for permission to send notifications. */
const CALENDAR = { scheduled: false, use: 'calendar' };
/** Whether the phone app is there and can set one. A page must not offer a reminder of its own without this. */
export const canRemind = (win = globalThis) => !!method(win, 'scheduleDeadline');
/** One notice. `at` is the exact moment it should appear, not the deadline. `scheduled` is true only if the phone says so. */
export async function scheduleDeadline({ key, title, body, at } = {}, win = globalThis, now = new Date()) {
  const app = method(win, 'scheduleDeadline'), when = new Date(at ?? NaN);
  if (!app || !/^[a-z0-9:._-]{1,120}$/.test(key) || !title || title.length > 80 || !body || body.length > 160 || !(when > now)) return CALENDAR;
  try { return (await app({ key, title, body, at: when.toISOString() }))?.scheduled === true ? { scheduled: true } : CALENDAR; } catch { return CALENDAR; }
}
/** True if the notice is gone. In a browser there never was one. */
export async function cancelDeadline(key, win = globalThis) {
  const app = method(win, 'cancelDeadline'); if (!app) return !isNative(win);
  try { await app(key); return true; } catch { return false; }
}
/** The keys still waiting, from the phone itself. An empty list in a browser. */
export async function pendingDeadlines(win = globalThis) {
  const app = method(win, 'pendingDeadlines'); if (!app) return [];
  try { const keys = await app(); return Array.isArray(keys) ? keys.filter(k => typeof k === 'string') : []; } catch { return []; }
}

/* Maps ----------------------------------------------------------------------------------------------------------- */
const place = ({ lat, lng } = {}) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
/** An ordinary link to a published place, for every browser. Never pass a home or a made-up place. */
export const mapLink = at => place(at) ? `https://www.openstreetmap.org/?mlat=${at.lat}&mlon=${at.lng}#map=15/${at.lat}/${at.lng}` : null;
/** Whether the phone app can open a place. Asked before the click is taken from the ordinary link. */
export const canOpenMap = (win = globalThis) => !!method(win, 'openMap');
/** True if the phone app opened it. If not, let the ordinary link do its work. */
export async function openMap({ lat, lng, label = '' } = {}, win = globalThis) {
  const app = method(win, 'openMap'); if (!app || !place({ lat, lng })) return false;
  try { await app({ lat, lng, label: String(label).slice(0, 80) }); return true; } catch { return false; }
}
