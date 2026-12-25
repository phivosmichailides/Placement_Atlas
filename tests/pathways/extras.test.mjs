import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, keyFor } from '../../pathways/app/core/store.js';
import { toRelease } from '../../pathways/app/core/import.js';
import { save, setNote } from '../../pathways/app/core/shortlist.js';
import { LIMITS, blank, clean, createExtras, extrasKeyFor } from '../../pathways/app/core/extras.js';

const memory = (init = {}) => { const m = new Map(Object.entries(init)); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const full = { version: 1, saved: { a: { at: '2026-12-25T10:00:00.000Z' } }, searches: [{ id: 's1', name: 'Near home', kind: 'schemes', query: 'region=wales', created: '2026-12-25T10:00:00.000Z' }], decisions: { a: 'yes', b: 'no' }, emphasis: { schemes: { geography: 1.5, career: 0 } }, checklist: { 'den:date': true }, setup: { schemes: true } };

test('what the newer features save comes back as it was', () => { const s = memory(), x = createExtras(s, 'dentistry'); assert.equal(x.saved(), false); assert.ok(x.update(full)); assert.deepEqual(createExtras(s, 'dentistry').get(), full); assert.deepEqual([...s.m.keys()], [extrasKeyFor('dentistry')]); assert.equal(extrasKeyFor('dentistry'), 'atlas-pathways-x1:dentistry'); assert.throws(() => createExtras(s, 'pharmacy')); });
test('damaged or hostile extras are dropped, piece by piece', () => {
  for (const bad of [null, 1, 'x', [], undefined]) assert.deepEqual(clean(bad), blank());
  assert.deepEqual(clean({ version: 9, saved: { a: 1, b: { at: 5, junk: 1 } }, searches: [null, { id: 1 }, { id: 'x', name: 'X', kind: 'schools' }, { id: 'x', name: 'again', kind: 'schools' }], decisions: { a: 'perhaps', b: 'maybe' }, emphasis: { schools: { geography: 3, commute: 0.5, career: '1' }, x: 4 }, checklist: { a: 'yes', b: true }, setup: [], junk: 1 }),
    { ...blank(), saved: { b: { at: '' } }, searches: [{ id: 'x', name: 'X', kind: 'schools', query: '', created: '' }], decisions: { b: 'maybe' }, emphasis: { schools: { commute: 0.5 } }, checklist: { b: true } });
  const s = memory({ [extrasKeyFor('medicine')]: '{oops' }), x = createExtras(s, 'medicine'); assert.match(x.problem(), /could not be read/); assert.equal(s.getItem(`${extrasKeyFor('medicine')}:unreadable`), '{oops'); assert.deepEqual(x.get(), blank());
});
test('every part of the extras has a limit', () => {
  const many = (n, v) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`id${i}`, v])), c = clean({ saved: many(6000, { at: '' }), decisions: many(6000, 'yes'), checklist: many(900, true), setup: many(40, true), emphasis: many(40, many(40, 1)), searches: Array.from({ length: 80 }, (_, i) => ({ id: `s${i}`, name: 'n'.repeat(500), kind: 'k'.repeat(500), query: 'q'.repeat(9999) })) });
  assert.deepEqual([c.saved, c.decisions, c.checklist, c.setup, c.emphasis].map(x => Object.keys(x).length), [LIMITS.saved, LIMITS.decisions, LIMITS.checklist, LIMITS.setup, LIMITS.emphasis]); assert.equal(Object.keys(c.emphasis.id0).length, 10); assert.equal(c.searches.length, LIMITS.searches); assert.ok(c.searches[0].name.length === LIMITS.name && c.searches[0].query.length === LIMITS.query && c.searches[0].kind.length === 40);
  const long = 'x'.repeat(LIMITS.id + 1); assert.deepEqual([clean({ checklist: { [long]: true } }).checklist, clean({ setup: { [long]: true } }).setup], [{}, {}]);
});
test('something from a loaded file with a very long code keeps its place in Saved, its note and its decision', () => {
  const table = { programmes: [{ code: 'A description of six placements '.repeat(20).trim(), title: '', group: 'North', school: 'Wales', posts: [], extra: {} }] }, [{ id }] = toRelease(table, { fileName: 'mine.csv', cycle: '2027', loadedAt: '2027-03-18T16:00:00Z' }).programmes; assert.ok(id.length > 600);
  const s = memory(), x = createExtras(s, 'medicine'); x.update(old => ({ saved: setNote(save(old.saved, { id, kind: 'programmes' }), id, 'Near family'), decisions: { [id]: 'yes' } })); const later = createExtras(s, 'medicine').get(); assert.equal(later.saved[id].note, 'Near family'); assert.equal(later.decisions[id], 'yes');
});
test('a copy of the page that knows only the first key cannot damage the second', () => {
  const s = memory(), x = createExtras(s, 'medicine'); x.update(full); const kept = s.getItem(extrasKeyFor('medicine')), old = createStore(s, 'medicine');
  old.update({ stage: 'applied' }); old.restore({ app: 'placement-atlas-pathways', profession: 'medicine', state: { stage: 'school' } }); old.sync(); old.clear(); assert.equal(s.getItem(extrasKeyFor('medicine')), kept); assert.deepEqual([...s.m.keys()], [extrasKeyFor('medicine')]);
});
test('the extras never cross to the other profession', () => { const s = memory(), m = createExtras(s, 'medicine'), d = createExtras(s, 'dentistry'); m.update({ decisions: { a: 'yes' } }); assert.equal(d.sync(), false); assert.deepEqual(createExtras(s, 'dentistry').get(), blank()); m.clear(); assert.equal(s.m.size, 0); });
test('two tabs share the extras, and one cannot bring back what the other deleted', () => {
  const s = memory(), a = createExtras(s, 'medicine'), b = createExtras(s, 'medicine'); a.update({ decisions: { a: 'yes' } }); assert.equal(b.sync(), true); assert.equal(b.get().decisions.a, 'yes'); assert.equal(b.sync(), false);
  b.update(x => ({ decisions: { ...x.decisions, b: 'no' } })); a.update(x => ({ checklist: { ...x.checklist, c: true } })); assert.deepEqual(a.get().decisions, { a: 'yes', b: 'no' }); a.clear(); b.update({ setup: { schools: true } }); assert.deepEqual(b.get(), { ...blank(), setup: { schools: true } });
});
test('a full or blocked browser store is reported for the extras too', () => { const s = memory(), x = createExtras({ ...s, setItem() { throw new Error('quota'); } }, 'medicine'); assert.equal(x.update({ setup: { schools: true } }), false); assert.match(x.problem(), /will be lost/); });
test('a backup holds the extras, an older page can still restore it, and an older backup leaves them alone', () => {
  const s = memory(), store = createStore(s, 'medicine'), x = createExtras(s, 'medicine'); store.update({ stage: 'applied' }); assert.deepEqual(x.backup(), {}, 'nothing is added for someone who has not used them');
  x.update(full); const file = JSON.parse(JSON.stringify({ ...store.backup(), ...x.backup() })); assert.equal(file.version, 1); assert.deepEqual(file.extras, full);
  const later = memory(), old = createStore(later, 'medicine'); old.restore(file); assert.equal(old.get().stage, 'applied'); assert.ok(!('extras' in old.get())); assert.deepEqual([...later.m.keys()], [keyFor('medicine')]);
  const y = createExtras(later, 'medicine'); y.restore(file); assert.deepEqual(y.get(), full); const { extras, ...before } = file; assert.equal(y.restore(before), true); assert.deepEqual(y.get(), full); y.restore({ ...before, extras: { decisions: { z: 'bad' } } }); assert.deepEqual(y.get(), blank());
});
