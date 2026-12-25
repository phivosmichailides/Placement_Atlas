import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreItem, scoreAll, fact, unknown, explain, compareScenarios, display } from '../../pathways/app/core/score.js';
import * as rank from '../../pathways/app/core/ranking.js';
import { runPIA, runRankOrder } from '../../pathways/app/core/allocation.js';
import { parseCSV, toCSV, safeCell } from '../../pathways/app/core/csv.js';
import { html } from '../../pathways/app/core/html.js';
import { flagsFor, PRODUCTION } from '../../pathways/app/core/flags.js';
import { ukTime, status, next, daysUntil, calendar } from '../../pathways/app/core/dates.js';
import { calendarFile } from '../../pathways/app/ui/parts.js';
import { lastYear } from '../../pathways/app/ui/medicine.js';
import { createStore, clean, keyFor } from '../../pathways/app/core/store.js';
import { miles, visitOrder } from '../../pathways/app/core/geo.js';

const memory = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const value = (id, label = id) => ({ id, label, evaluate: item => item[id] === undefined ? unknown(`${label} not published`) : fact(item[id], `${label} is ${item[id]}`), must: (item, v) => item[id] === undefined ? { status: 'unknown', text: 'not published' } : item[id] >= v ? { status: 'pass', text: 'ok' } : { status: 'fail', text: `${label} too low` } });
const C = [value('a'), value('b')], prefs = (a = 3, b = 3, hard = []) => ({ weights: { a, b }, answers: { a: 'x', b: 'x' }, hard });

test('an unknown counts as neither for nor against, and widens the range', () => {
  const part = scoreItem({ a: 0.8 }, C, prefs()), middling = scoreItem({ a: 0.8, b: 0.5 }, C, prefs()), poor = scoreItem({ a: 0.8, b: 0.1 }, C, prefs());
  assert.ok(Math.abs(part.mid - middling.mid) < 1e-9); assert.ok(part.mid > poor.mid); assert.ok(part.low < part.mid && part.high > part.mid);
  assert.ok(scoreItem({ a: 0.95, b: 0.95 }, C, prefs()).mid > scoreItem({ a: 1 }, C, prefs()).mid, 'half-known does not beat well-known');
  assert.equal(part.reasons.find(r => r.id === 'b').direction, 'unknown');
});
test('no answers means no score, not a zero', () => assert.equal(scoreItem({ a: 1 }, C, { weights: {}, answers: {} }).state, 'not-personalised'));
test('mostly unknown options are not scored', () => { const r = scoreItem({ a: 1 }, C, prefs(1, 5)); assert.equal(r.state, 'insufficient'); assert.equal(r.band, null); assert.match(explain(r), /Too little is published/); });
test('must-haves exclude on a known failure and never on a gap', () => {
  assert.equal(scoreItem({ a: 0.1, b: 1 }, C, prefs(3, 3, [{ id: 'a', value: 0.5 }])).state, 'excluded');
  assert.notEqual(scoreItem({ b: 1 }, C, prefs(3, 3, [{ id: 'a', value: 0.5 }])).state, 'excluded');
});
test('ranking is stable, and unscored options come after scored ones but before excluded ones', () => {
  const items = [{ id: 'z', a: 0.1, b: 1 }, { id: 'c', a: 0.7, b: 0.7 }, { id: 'b', a: 0.7, b: 0.7 }, { id: 'u' }, { id: 'w', a: 0.5, b: 0 }], p = prefs(3, 3, [{ id: 'a', value: 0.4 }]);
  const once = scoreAll(items, C, p).map(x => x.item.id), again = scoreAll([...items].reverse(), C, p).map(x => x.item.id);
  assert.deepEqual(once, ['b', 'c', 'w', 'u', 'z']); assert.deepEqual(again, once);
});
test('shown scores are rounded to 5, so nothing looks exact', () => assert.deepEqual([0.873, 0.5, 1.4, -1, NaN].map(display), [85, 50, 100, 0, 0]));
test('every active preference is explained', () => { const r = scoreItem({ a: 1, b: 0 }, C, prefs()); assert.equal(r.reasons.length, 2); assert.match(explain(r), /For you: a is 1\. Against: b is 0\./); });
test('scenarios show how the same options move', () => {
  const items = [{ id: 'p', a: 1, b: 0 }, { id: 'q', a: 0, b: 1 }], rows = compareScenarios(items, C, [{ id: '1', name: 'A', prefs: prefs(5, 1) }, { id: '2', name: 'B', prefs: prefs(1, 5) }]);
  assert.deepEqual(rows.map(r => [r.id, r.positions]), [['p', [1, 2]], ['q', [2, 1]]]);
});

test('manual ranking: hand-placed items survive a suggested order', () => {
  let l = ['a', 'b', 'c', 'd'].reduce(rank.add, rank.emptyList()); l = rank.moveTo(l, 'd', 1); assert.deepEqual(l.order, ['d', 'a', 'b', 'c']);
  l = rank.applySuggestion(l, ['c', 'b', 'a', 'd']); assert.deepEqual(l.order, ['d', 'c', 'b', 'a']);
  l = rank.applySuggestion(rank.release(l, 'd'), ['a', 'b', 'c', 'd']); assert.deepEqual(l.order, ['a', 'b', 'c', 'd']);
});
test('manual ranking: limits, duplicates, unscored items, missing items', () => {
  let l = ['a', 'b', 'c'].reduce(rank.add, rank.emptyList()); assert.equal(rank.add(l, 'a'), l);
  assert.deepEqual(rank.moveTo(l, 'a', 99).order, ['b', 'c', 'a']); assert.deepEqual(rank.moveTo(l, 'c', -4).order, ['c', 'a', 'b']); assert.deepEqual(rank.moveTo(l, 'b', 'x').order, ['a', 'b', 'c']);
  assert.deepEqual(rank.applySuggestion(l, ['c']).order, ['c', 'a', 'b']);
  assert.deepEqual(rank.reconcile(l, ['a', 'c']), { present: ['a', 'c'], missing: ['b'] });
  l = rank.note(l, 'a', 'x'); assert.deepEqual(rank.remove(l, 'a'), { order: ['b', 'c'], manual: {}, notes: {} });
});

test('preference informed allocation gives first choices before anyone gets a second', () => {
  const people = [['p1', 1, 'AB'], ['p2', 2, 'AB'], ['p3', 3, 'BA']].map(([id, r, p]) => ({ id, rank: r, preferences: [...p] })), cap = { A: 1, B: 1, C: 1 };
  const pia = runPIA(people, cap); assert.equal(pia.placed.p3.option, 'B'); assert.equal(pia.placed.p2, undefined);
  const order = runRankOrder(people, cap); assert.equal(order.placed.p2.option, 'B'); assert.equal(order.placed.p3, undefined);
  assert.deepEqual(cap, { A: 1, B: 1, C: 1 });
});
test('dental ranking never offers a scheme that was not wanted', () => assert.equal(runRankOrder([{ id: 'x', rank: 1, preferences: ['A'] }], { A: 0, B: 5 }).placed.x, undefined));

test('CSV round trip and formula protection', () => {
  const rows = [['a,b', 'say "hi"', 'two\nlines'], ['=1+1', '-2.5', '@x']]; const back = parseCSV(toCSV(rows));
  assert.deepEqual(back, [rows[0], ["'=1+1", '-2.5', "'@x"]]);
  assert.equal(safeCell('+44'), "'+44"); assert.throws(() => parseCSV('a,"b'), /cut short/);
});
test('templates escape text from files', () => assert.equal(String(html`<b title="${'"><img onerror=x>'}">${'<script>'}</b>`), '<b title="&quot;&gt;&lt;img onerror=x&gt;">&lt;script&gt;</b>'));

test('flags: on the live site both are open by invite link only', () => {
  assert.deepEqual(PRODUCTION, { medicine: 'beta', dentistry: 'beta' });
  const both = f => [f.medicine, f.dentistry];
  for (const host of ['placementatlas.co.uk', 'www.placementatlas.co.uk', 'someone.github.io']) {
    const s = memory(); for (const search of ['', '?beta=', '?beta=1', '?beta=off', '?x=on']) assert.deepEqual(both(flagsFor(host, search, s)), [false, false], `${host}${search}`);
    const f = flagsFor(host, '?beta=on', s); assert.deepEqual(both(f), [true, true]); assert.equal(f.held, false); assert.deepEqual(f.testing, { medicine: true, dentistry: true });
    assert.deepEqual(both(flagsFor(host, '', s)), [true, true]); assert.deepEqual(both(flagsFor(host, '?beta=off', s)), [false, false]); assert.deepEqual(both(flagsFor(host, '', s)), [false, false]);
  }
  const off = { medicine: 'beta', dentistry: 'off' }, one = flagsFor('placementatlas.co.uk', '?beta=on', memory(), off); assert.deepEqual(both(one), [true, false]); assert.deepEqual(one.testing, { medicine: true, dentistry: false }); assert.deepEqual(one.invites, { medicine: true, dentistry: false });
  const on = flagsFor('placementatlas.co.uk', '?beta=on', memory(), { medicine: 'on', dentistry: 'on' }); assert.deepEqual(both(on), [true, true]); assert.deepEqual(on.testing, { medicine: false, dentistry: false });
  assert.equal(flagsFor('evil.github.io', '', memory()).held, false); assert.equal(flagsFor('localhost', '', memory()).held, true);
});

test('flags: the live address written with a dot at the end is still the live site', () => {
  for (const host of ['placementatlas.co.uk.', 'www.placementatlas.co.uk.', 'someone.github.io.']) { const f = flagsFor(host, '', memory()); assert.deepEqual([f.live, f.medicine, f.dentistry, f.staging, f.held], [true, false, false, false, false], host); }
  assert.equal(flagsFor('placementatlas.co.uk.example.org', '', memory()).live, false);
});
test('flags: staging is off on the live site until asked for, and changes nothing else', () => {
  const KEY = 'atlas-pathways-stage', on = (host, search, s) => flagsFor(host, search, s).staging;
  for (const host of ['placementatlas.co.uk', 'www.placementatlas.co.uk', 'someone.github.io']) {
    const s = memory(); for (const search of ['', '?stage=', '?stage=1', '?stage=off', '?beta=on', '?x=on']) assert.equal(on(host, search, s), false, `${host}${search}`);
    assert.equal(on(host, '?stage=on', s), true); assert.equal(on(host, '', s), true, 'remembered'); assert.equal(on(host, '?beta=off', s), true); assert.equal(on(host, '?stage=off', s), false); assert.equal(s.getItem(KEY), null, 'nothing is left behind'); assert.equal(on(host, '', s), false);
    assert.equal(on(host, '?stage=on', null), true); assert.equal(on(host, '', null), false);
    const shut = flagsFor(host, '?stage=on', memory()); assert.deepEqual([shut.medicine, shut.dentistry], [false, false], 'staging does not open what is closed');
  }
  for (const host of ['localhost', '127.0.0.1', 'preview.example.com']) {
    const s = memory(); assert.equal(on(host, '', s), true); assert.equal(on(host, '?stage=off', s), false); assert.equal(on(host, '', s), false, 'off is remembered'); assert.equal(on(host, '?stage=on', s), true); assert.equal(on(host, '', s), true); assert.equal(on(host, '?stage=off', null), false); assert.equal(on(host, '', null), true);
  }
  const blocked = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } }; assert.deepEqual(['?stage=on', '', '?stage=off'].map(q => on('placementatlas.co.uk', q, blocked)), [true, false, false]); assert.deepEqual(['?stage=on', '', '?stage=off'].map(q => on('localhost', q, blocked)), [true, true, false]);
  for (const host of ['placementatlas.co.uk', 'localhost']) for (const search of ['', '?beta=on', '?beta=off']) { const { staging, ...rest } = flagsFor(host, search, memory({ [KEY]: 'on' })), { staging: other, ...plain } = flagsFor(host, search, memory({ [KEY]: 'off' })); assert.deepEqual(rest, plain, 'every other flag is the same with and without it'); assert.deepEqual(Object.keys(rest), ['live', 'medicine', 'dentistry', 'invites', 'testing', 'held']); }
});

test('dates are UK clock times, across the change to summer time', () => {
  assert.equal(ukTime('2027-03-10T12:00').toISOString(), '2027-03-10T12:00:00.000Z'); assert.equal(ukTime('2027-03-31T12:00').toISOString(), '2027-03-31T11:00:00.000Z');
  const item = { start: '2027-02-25T12:00', end: '2027-03-10T12:00' };
  assert.equal(status(item, new Date('2027-02-25T11:59Z')), 'upcoming'); assert.equal(status(item, new Date('2027-03-10T11:59Z')), 'open'); assert.equal(status(item, new Date('2027-03-10T12:01Z')), 'past');
  assert.equal(daysUntil('2027-03-31T12:00', new Date('2027-03-27T23:30Z')), 4);
  assert.equal(next([{ id: 1, end: '2027-01-01' }, { id: 2, end: '2027-03-01' }], new Date('2027-02-01')).id, 2);
});
test('calendar files escape text', () => { const ics = calendar([{ id: 'a', title: 'x, y; z', when: '2027-03-31T12:00' }, { id: 'b', title: 'day', when: '2027-02-28' }], new Date('2026-12-24T00:00Z')); assert.match(ics, /SUMMARY:x\\, y\\; z/); assert.match(ics, /DTSTART:20270331T110000Z/); assert.match(ics, /DTEND;VALUE=DATE:20270301/); });

test('professions never share saved choices, and pharmacy keys are never touched', () => {
  const s = memory({ 'phivos-desk-v2': '{"ranked":[1]}' }), m = createStore(s, 'medicine'), d = createStore(s, 'dentistry');
  m.update({ stage: 'applied', hidden: { x: true } }); assert.equal(d.get().stage, null); assert.equal(createStore(s, 'dentistry').get().stage, null); assert.equal(createStore(s, 'medicine').get().stage, 'applied');
  assert.throws(() => d.restore(m.backup()), /medicine/); m.clear(); assert.equal(s.getItem('phivos-desk-v2'), '{"ranked":[1]}'); assert.deepEqual([...s.m.keys()], ['phivos-desk-v2']);
  assert.throws(() => createStore(s, 'pharmacy'));
});
test('damaged or hostile saved data is dropped, and a damaged record is kept aside', () => {
  const s = memory({ [keyFor('medicine')]: '{oops' }), store = createStore(s, 'medicine'); assert.ok(store.problem()); assert.equal(s.getItem(`${keyFor('medicine')}:unreadable`), '{oops');
  const c = clean({ stage: 5, compare: ['a', 1, 'b', 'c', 'd', 'e'], lists: { k: { order: ['a', 'a', 3], manual: { z: 1 }, notes: { a: 9 } } }, home: { lat: 'x', lng: 1 }, __proto__: { bad: 1 }, junk: 1 });
  assert.equal(c.stage, null); assert.equal(c.home, null); assert.deepEqual(c.compare, ['a', 'b', 'c', 'd']); assert.deepEqual(c.lists.k, { order: ['a'], manual: {}, notes: {} }); assert.ok(!('junk' in c));
});
test('a full or blocked browser store is reported', () => { const s = memory(); s.setItem = () => { throw new Error('quota'); }; const store = createStore(s, 'medicine'); assert.equal(store.update({ stage: 'applied' }), false); assert.match(store.problem(), /will be lost/); });

test('distance', () => { const bristol = { lat: 51.4545, lng: -2.5879 }, bath = { lat: 51.3811, lng: -2.359 }; assert.ok(Math.abs(miles(bristol, bath) - 11) < 1); assert.equal(miles(bristol, {}), null); assert.deepEqual(visitOrder(bristol, [{ id: 1, lat: 55, lng: -3 }, { id: 2, ...bath }, { id: 3 }]).map(x => x.id), [2, 1, 3]); });

test('templates still nest when the template file is loaded twice, and data is still text', async () => {
  const other = await import('../../pathways/app/core/html.js?v=another');
  assert.notEqual(other.html, html); assert.equal(String(html`<p>${other.html`<b>${'<i>'}</b>`}</p>`), '<p><b>&lt;i&gt;</b></p>');
  assert.equal(String(html`${JSON.parse('{"value":"<b>x</b>","SAFE":true,"atlas-pathways-safe":true}')}`), '[object Object]');
});

test('a deletion in one tab is not undone by another', () => {
  const s = memory(), a = createStore(s, 'dentistry'), b = createStore(s, 'dentistry'); a.update({ trainers: [{ id: 't', name: 'A' }] }); assert.equal(b.sync(), true); assert.equal(b.get().trainers.length, 1); assert.equal(b.sync(), false);
  const before = b.deletions(); a.clear(); b.update({ stage: 'applied' }); assert.notEqual(b.deletions(), before); assert.ok(!s.getItem(keyFor('dentistry')).includes('"name":"A"'));
  a.update({ compare: ['x'] }); assert.equal(a.get().stage, 'applied');
});

test('a window gives two calendar entries, so its close never reads as the time to start', () => {
  const now = new Date('2026-12-25T09:00Z'), item = { id: 'g', title: 'Rank your groups', start: '2027-02-25T12:00', end: '2027-03-10T12:00' }, ics = calendarFile([item, { id: 'old', title: 'Old', start: '2026-01-01' }, { id: 'd', title: 'Choices due', end: '2027-02-10T12:00' }], now).replace(/\r\n /g, '');
  assert.match(ics, /DTSTART:20270225T120000Z[^]*?SUMMARY:Opens: Rank your groups[^]*?DTSTART:20270310T120000Z[^]*?SUMMARY:Deadline: Rank your groups/); assert.match(ics, /SUMMARY:Deadline: Choices due/); assert.match(ics, /25 February 2027\\, midday to 10 March 2027/); assert.ok(!ics.includes('Old')); assert.equal(ics.match(/BEGIN:VEVENT/g).length, 3);
});

test('a button that is not pressed says so', () => { assert.equal(String(html`<b aria-pressed="${false}">${false}</b>`), '<b aria-pressed="false"></b>'); });

test('undoing a move keeps notes written since, and undoing a removal brings the note back', () => {
  const before = { order: ['a', 'b'], manual: {}, notes: { a: 'old', b: 'gone' } }, moved = rank.note(rank.note(rank.step(before, 'b', -1), 'a', 'new'), 'b', '');
  assert.deepEqual(rank.undo(before, moved), { order: ['a', 'b'], manual: {}, notes: { a: 'new' } }); assert.deepEqual(rank.undo(before, rank.remove(before, 'a')).notes, { a: 'old', b: 'gone' });
});

test('choices brought over keep their notes and hand-placed marks', () => { const from = { order: ['a', 'b', 'c'], manual: { b: true }, notes: { a: 'from', b: 'x' } }, to = { order: ['a'], manual: {}, notes: { a: 'mine' } }; assert.deepEqual(rank.bring(to, from, ['a', 'b']), { order: ['a', 'b'], manual: { b: true }, notes: { a: 'mine', b: 'x' } }); });

test('a missing figure for how many people put a school first says it is missing, and nothing else', () => {
  for (const gap of [{}, { ratio: undefined }, { ratio: null }, { programmes: 900 }]) { const said = lastYear('2026', gap); assert.match(said, /not published/); assert.ok(!/more places|more people/.test(said), said); }
  assert.match(lastYear('2026', { ratio: 0.8 }), /more places than first choices/); assert.match(lastYear('2026', { ratio: 1.2 }), /more people put it first/); assert.match(lastYear('2026', { ratio: 1 }), /about as many/);
});
test('an unpublished date says so in a calendar file', () => { const now = new Date('2026-12-25T09:00Z'), row = { id: 'x', title: 'Results', start: '2027-04-07' }; assert.match(calendarFile([{ ...row, staging: true }], now), /SUMMARY:STAGING\\, not checked: Results/); assert.ok(!calendarFile([row], now).includes('STAGING')); });
