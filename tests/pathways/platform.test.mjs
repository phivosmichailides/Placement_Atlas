import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../../pathways/app/core/platform.js';

const memory = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
/** A made-up window. `calls` lists everything it was asked to do. */
const make = ({ native, navigator = {} } = {}) => { const calls = [], note = (name, answer) => (...args) => { calls.push([name, ...args]); return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer); };
  const wrap = o => o && Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'version' || typeof v === 'function' ? v : k === 'storage' ? wrap(v) : note(k, v)]));
  return { calls, location: { origin: 'https://placementatlas.co.uk', pathname: '/pathways/', href: 'https://placementatlas.co.uk/pathways/?beta=on#/medicine/school/x' }, localStorage: memory(), PlacementAtlasNative: native && wrap({ version: 1, ...native }),
    navigator: { ...wrap(navigator.share !== undefined ? { share: navigator.share } : {}), ...(navigator.canShare && { canShare: navigator.canShare }), ...(navigator.clipboard !== undefined && { clipboard: { writeText: note('copy', navigator.clipboard) } }), ...(navigator.storage && { storage: navigator.storage }) } }; };
const err = (name, message = name) => Object.assign(new Error(message), { name }), ID = 'med:ukfp:2027:severn', link = P.pageLink({ profession: 'medicine', page: 'school', id: ID }, make()), file = { name: 'list.csv' };

test('the phone app is there only if its bridge has the version we know', () => {
  assert.equal(P.isNative(make()), false); assert.equal(P.isNative(make({ native: {} })), true); for (const version of [0, 2, '1', undefined]) assert.equal(P.isNative({ PlacementAtlasNative: { version } }), false); assert.equal(P.isNative({}), false); assert.equal(P.isNative(undefined), false);
});
test('a link holds a page, one item or a list of published ids, and nothing else', () => {
  const w = make(); assert.equal(link, 'https://placementatlas.co.uk/pathways/#/medicine/school/med%3Aukfp%3A2027%3Asevern');
  assert.equal(P.pageLink({ profession: 'dentistry', page: 'shared', ids: ['den:a', 'den:b'], kind: 'schemes' }, w), 'https://placementatlas.co.uk/pathways/#/dentistry/shared?kind=schemes&ids=den%3Aa,den%3Ab'); assert.equal(P.pageLink({ profession: 'medicine' }, w), 'https://placementatlas.co.uk/pathways/#/medicine/overview');
  for (const bad of ['med:import:2027:severn:FIC/001', 'med:ukfp:2027:severn:g:name-in-my-file', 'trainer:123', '', 'BS2 8AE', null, 5, `med:${'x'.repeat(300)}`]) { assert.equal(P.canShareId(bad), false, String(bad)); assert.equal(P.pageLink({ profession: 'medicine', page: 'programme', id: bad }, w), null); assert.equal(P.pageLink({ profession: 'medicine', page: 'shared', ids: [ID, bad] }, w), null); }
  for (const bad of [{ profession: 'pharmacy' }, { profession: 'medicine', page: '../x' }, { profession: 'medicine', ids: [] }, { profession: 'medicine', ids: Array(P.LIST_LIMIT + 1).fill(ID) }, { profession: 'medicine', kind: 'a&b=c' }]) assert.equal(P.pageLink(bad, w), null);
});
test('an address that is passed on loses everything that is not needed', () => {
  const w = make(); assert.equal(P.cleanLink('https://placementatlas.co.uk/pathways/?beta=on&stage=on#/medicine/explore?kind=schools&q=near+my+mum&postcode=BS2', w), 'https://placementatlas.co.uk/pathways/#/medicine/explore?kind=schools'); assert.equal(P.cleanLink(link, w), link);
  const list = P.pageLink({ profession: 'medicine', page: 'shared', ids: [ID, 'med:sample:school:SAMPLE/A/001'] }, w); assert.equal(P.cleanLink(list, w), list);
  for (const bad of ['https://example.com/pathways/#/medicine/overview', 'https://placementatlas.co.uk/#/medicine/overview', 'javascript:alert(1)', 'https://placementatlas.co.uk/pathways/#/medicine/programme/med%3Aimport%3A2027%3Ax', 'https://placementatlas.co.uk/pathways/#/medicine/school/a/b', 'https://placementatlas.co.uk/pathways/#/%E0%A4%A', 'https://placementatlas.co.uk/pathways/']) assert.equal(P.cleanLink(bad, w), null, bad);
});
test('inside the phone app a link is to the website, not to the phone', () => {
  const w = { ...make({ native: { share: { shared: true } } }), location: { origin: 'https://localhost', pathname: '/pathways/index.html', href: 'https://localhost/pathways/index.html#/medicine/overview' } };
  assert.equal(P.pageLink({ profession: 'medicine', page: 'school', id: ID }, w), link); assert.equal(P.cleanLink(link, w), link); assert.equal(P.cleanLink(`https://localhost/pathways/index.html#/medicine/school/${encodeURIComponent(ID)}`, w), link);
});
test('sharing uses the app, then the browser, then copies the link, and says which', async () => {
  const go = async (options, what = { title: 'Severn', url: link }) => { const w = make(options); return [await P.share(what, w), w.calls.map(c => c[0]).join()]; };
  assert.deepEqual(await go({ native: { share: { shared: true } }, navigator: { share: true } }), ['app', 'share']); assert.deepEqual(await go({ native: { share: { shared: false } }, navigator: { share: true, clipboard: true } }), ['closed', 'share'], 'no second sheet opens after one is closed');
  assert.deepEqual(await go({ native: { share: err('Error', 'no plugin') }, navigator: { share: true } }), ['browser', 'share,share']); assert.deepEqual(await go({ native: {}, navigator: { share: true } }), ['browser', 'share'], 'a bridge without this method');
  assert.deepEqual(await go({ navigator: { share: err('AbortError'), clipboard: true } }), ['closed', 'share']); assert.deepEqual(await go({ navigator: { share: err('NotAllowedError'), clipboard: true } }), ['copied', 'share,copy']); assert.deepEqual(await go({ navigator: { clipboard: true } }), ['copied', 'copy']);
  assert.deepEqual(await go({ navigator: { clipboard: err('NotAllowedError') } }), ['none', 'copy']); assert.deepEqual(await go({}), ['none', '']); assert.deepEqual(await go({ navigator: { share: true } }, {}), ['none', ''], 'nothing to share');
  const w = make({ navigator: { clipboard: true } }); await P.share({ url: `${link}?q=secret` }, w); assert.deepEqual(w.calls, [['copy', link]]);
});
test('a file is shared only where the browser says it can be, and a link is never copied in its place', async () => {
  const go = async (options, what = { title: 'My list', file }) => { const w = make(options); return [await P.share(what, w), w.calls]; };
  let [path, calls] = await go({ native: { share: { shared: true } } }); assert.equal(path, 'app'); assert.deepEqual(calls[0][1], { title: 'My list', files: [file] });
  [path, calls] = await go({ navigator: { share: true, canShare: d => d.files.length === 1 } }); assert.equal(path, 'browser'); assert.deepEqual(calls[0][1].files, [file]);
  for (const canShare of [undefined, () => false, () => { throw new Error('no'); }]) { [path, calls] = await go({ navigator: { share: true, canShare, clipboard: true } }, { file, url: link }); assert.equal(path, 'none'); assert.deepEqual(calls, []); }
});
test('an address that may not be shared is not shared at all', async () => { for (const url of ['https://example.com/', 'https://placementatlas.co.uk/pathways/#/medicine/programme/med%3Aimport%3Ax']) { const w = make({ native: { share: { shared: true } }, navigator: { share: true, clipboard: true } }); assert.equal(await P.share({ url, file }, w), 'none'); assert.deepEqual(w.calls, []); } });
test('asking the browser to keep what is saved never fails out loud', async () => {
  const at = storage => P.persist(make({ navigator: { storage } })); assert.equal(await P.persist(make()), false); assert.equal(await P.persist({}), false); assert.equal(await at({}), false); assert.equal(await at({ persist: async () => true }), true); assert.equal(await at({ persist: async () => false, persisted: async () => false }), false); assert.equal(await at({ persist: async () => { throw new Error('no'); } }), false);
  assert.equal(await at({ persist: async () => { throw new Error('asked twice'); }, persisted: async () => true }), true, 'not asked again once it has been given');
});
test('reminders come from the phone app, and everywhere else the calendar file is the way', async () => {
  const now = new Date('2026-12-25T12:00:00Z'), notice = { key: 'med:ukfp:2027:school-preferences:day:2027-02-10', title: 'Foundation school preferences', body: 'Due 10 February. Dates can change, so check Oriel.', at: '2027-02-09T09:00:00Z' }, calendar = { scheduled: false, use: 'calendar' }, go = (w, more = {}) => P.scheduleDeadline({ ...notice, ...more }, w, now);
  const w = make({ native: { scheduleDeadline: { scheduled: true } } }); assert.deepEqual(await go(w), { scheduled: true }); assert.deepEqual(w.calls[0][1], { ...notice, at: '2027-02-09T09:00:00.000Z' });
  assert.deepEqual(await go(make()), calendar); assert.deepEqual(await go(make({ native: {} })), calendar); for (const answer of [{ scheduled: false }, undefined, { scheduled: 'yes' }, new Error('refused')]) assert.deepEqual(await go(make({ native: { scheduleDeadline: answer } })), calendar);
  for (const more of [{ at: '2026-01-01T00:00:00Z' }, { at: 'soon' }, { at: undefined }, { key: 'Has Spaces' }, { key: 'x'.repeat(121) }, { title: '' }, { title: 'x'.repeat(81) }, { body: '' }, { body: 'x'.repeat(161) }]) { const x = make({ native: { scheduleDeadline: { scheduled: true } } }); assert.deepEqual(await go(x, more), calendar); assert.deepEqual(x.calls, [], JSON.stringify(more)); }
  assert.equal(await P.cancelDeadline('k', make()), true); assert.equal(await P.cancelDeadline('k', make({ native: { cancelDeadline: undefined } })), true); assert.equal(await P.cancelDeadline('k', make({ native: { cancelDeadline: new Error('no') } })), false); assert.equal(await P.cancelDeadline('k', make({ native: {} })), false, 'an app that cannot cancel has not cancelled');
  assert.deepEqual(await P.pendingDeadlines(make()), []); assert.deepEqual(await P.pendingDeadlines(make({ native: { pendingDeadlines: ['a', 5, 'b'] } })), ['a', 'b']); for (const answer of ['x', undefined, new Error('no')]) assert.deepEqual(await P.pendingDeadlines(make({ native: { pendingDeadlines: answer } })), []);
});
test('this page never uses browser notifications', () => { const code = readFileSync(new URL('../../pathways/app/core/platform.js', import.meta.url), 'utf8'); assert.ok(!/\bNotification\b|requestPermission|PushManager/.test(code)); });
test('saved choices stay in the browser, with a second copy only in the phone app', async () => {
  const w = make(), plain = P.storageFor(w); assert.equal(plain.local, w.localStorage); assert.equal(plain.copy, null); assert.equal(P.storageFor(make({ native: { storage: { get: 'x' } } })).copy, null, 'half a store is no store');
  const blocked = P.storageFor({ get localStorage() { throw new Error('blocked'); } }); assert.equal(blocked.local.getItem('x'), null); assert.throws(() => blocked.local.setItem('x', 'y'), /blocked/);
  const app = make({ native: { storage: { get: 'kept', set: undefined, remove: undefined } } }), { copy } = P.storageFor(app); await copy.set('atlas-pathways-v1:medicine', '{}'); await copy.remove('atlas-pathways-v1:medicine'); assert.deepEqual(app.calls.map(c => c[0]), ['set', 'remove']);
  for (const f of ['get', 'set', 'remove']) await assert.rejects(copy[f]('phivos-desk-v2', '{}'), /not ours/); assert.equal(app.calls.length, 2, 'pharmacy keys never cross');
});
test('the phone copy fills a gap, and never replaces what is there', async () => {
  const w = make({ native: { storage: { get: 'kept', set: undefined, remove: undefined } } }), { local, copy } = P.storageFor(w); local.setItem('atlas-pathways-a', 'mine'); await P.bringBack({ local, copy }, ['atlas-pathways-a', 'atlas-pathways-b', 'other']); assert.deepEqual(Object.fromEntries(local.m), { 'atlas-pathways-a': 'mine', 'atlas-pathways-b': 'kept' });
  for (const get of [null, new Error('no')]) { const x = make({ native: { storage: { get, set: undefined, remove: undefined } } }), s = P.storageFor(x); await P.bringBack(s, ['atlas-pathways-a']); assert.equal(s.local.m.size, 0); } await P.bringBack(P.storageFor(make()), ['atlas-pathways-a']);
});
test('a map opens in the app, or an ordinary link does', async () => {
  const at = { lat: 51.45, lng: -2.59, label: 'A hospital' }, w = make({ native: { openMap: undefined } }); assert.equal(await P.openMap(at, w), true); assert.deepEqual(w.calls, [['openMap', at]]); assert.equal(await P.openMap(at, make()), false); assert.equal(await P.openMap(at, make({ native: { openMap: new Error('no') } })), false);
  for (const bad of [{ lat: 100, lng: 0 }, { lat: 'x', lng: 0 }, {}]) { assert.equal(await P.openMap(bad, w), false); assert.equal(P.mapLink(bad), null); } assert.equal(P.mapLink(at), 'https://www.openstreetmap.org/?mlat=51.45&mlon=-2.59#map=15/51.45/-2.59');
});
test('a saved search is shared with its words and filters only when asked to, and never with a postcode or a loaded file', async () => {
  const w = make({ navigator: { clipboard: true } }), url = P.pageLink({ profession: 'medicine', page: 'explore', kind: 'schools', search: [['q', 'cardiff'], ['nation', 'Wales'], ['nation', 'Northern Ireland']] }, w); assert.equal(url, 'https://placementatlas.co.uk/pathways/#/medicine/explore?kind=schools&q=cardiff&nation=Wales&nation=Northern%20Ireland');
  assert.equal(P.cleanLink(url, w), 'https://placementatlas.co.uk/pathways/#/medicine/explore?kind=schools'); assert.equal(P.cleanLink(url, w, ['q', 'nation']), url); assert.equal(await P.share({ url, keep: ['q', 'nation'] }, w), 'copied'); assert.deepEqual(w.calls, [['copy', url]]);
  for (const bad of [['q', 'BS2 8AE'], ['q', 'x'.repeat(101)], ['site', 'med:import:2027:x'], ['site', 'trainer:1'], ['group', 'med:ukfp:2027:severn:g:name-in-my-file'], ['kind', 'schools'], ['stage', 'on'], ['Bad&', 'x'], ['nation', '<b>']]) assert.equal(P.pageLink({ profession: 'medicine', page: 'explore', search: [bad] }, w), null, bad.join());
});
