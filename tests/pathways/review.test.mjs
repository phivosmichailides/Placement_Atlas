import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as R from '../../pathways/app/core/review.js';
import { LIMITS, blank, clean } from '../../pathways/app/core/extras.js';
import * as M from '../../pathways/app/professions/medicine.js';
import * as D from '../../pathways/app/professions/dentistry.js';

const source = p => readFileSync(new URL(`../../pathways/app/${p}`, import.meta.url), 'utf8');
const marks = (decisions = {}, saved = {}, hidden = {}) => ({ decisions, saved, hidden }), IDS = ['a', 'b', 'c', 'd'];

test('the walk stops at the first option with no answer, and counts only Save and Hide as decided', () => {
  assert.deepEqual(R.progress(IDS, marks()), { total: 4, at: 0, id: 'a', saved: 0, hidden: 0, later: 0, decided: 0, state: 'asking' });
  assert.deepEqual(R.progress(IDS, marks({ a: 'yes', b: 'maybe', c: 'no' }, { a: {} }, { c: true })), { total: 4, at: 3, id: 'd', saved: 1, hidden: 1, later: 1, decided: 2, state: 'asking' });
  assert.equal(R.progress(['d', 'a'], marks({ a: 'maybe' })).id, 'd', 'a change of order is followed');
});
test('an empty list, a finished one and one where everything is decided are three different things', () => {
  assert.equal(R.progress([], marks()).state, 'empty'); assert.equal(R.progress(['a', 'b'], marks({ a: 'maybe', b: 'no' }, {}, { b: true })).state, 'later'); assert.equal(R.progress(['a', 'b'], marks({ a: 'yes', b: 'no' }, { a: {} }, { b: true })).state, 'decided');
});
test('a decision stands only while the thing is still saved or still hidden', () => {
  for (const [value, still, gone] of [['yes', marks({ a: 'yes' }, { a: {} }), marks({ a: 'yes' })], ['no', marks({ a: 'no' }, {}, { a: true }), marks({ a: 'no' })]]) { assert.equal(R.decisionOf('a', still), value); assert.equal(R.decisionOf('a', gone), null); }
  assert.equal(R.decisionOf('a', marks({ a: 'maybe' }, { a: {} })), 'maybe', 'Later moves on even from something already saved'); assert.equal(R.decisionOf('toString', marks()), null);
});
test('hiding one does not change the count, and what was hidden elsewhere is left out', () => {
  const m = marks({ a: 'no' }, {}, { a: true, b: true }); assert.deepEqual(R.walkOf(IDS, m), ['a', 'c', 'd']); assert.deepEqual(R.walkOf(IDS, m, true), IDS, 'unless the list shows hidden ones');
});
test('the newest decision is last, none is repeated, and a full store lets the oldest go', () => {
  const before = { a: 'yes', b: 'no' }, after = R.decide(before, 'a', 'maybe'); assert.deepEqual(Object.entries(after), [['b', 'no'], ['a', 'maybe']]); assert.deepEqual(before, { a: 'yes', b: 'no' }, 'the one passed in is not changed');
  const full = Object.fromEntries(Array.from({ length: LIMITS.decisions }, (_, i) => [`x${i}`, 'yes'])), next = R.decide(full, 'new', 'no'); assert.equal(Object.keys(next).length, LIMITS.decisions); assert.ok(!('x0' in next) && clean({ decisions: next }).decisions.new === 'no');
});
test('going back to the ones left for later leaves every other decision, and every other list, alone', () => { assert.deepEqual(R.askAgain({ a: 'maybe', b: 'yes', other: 'maybe' }, IDS), { b: 'yes', other: 'maybe' }); });
test('undo takes back the last decision that still stands in this list', () => {
  const step = (id, value) => ({ id, value, saved: value === 'yes', hid: value === 'no' }), trail = [step('a', 'yes'), step('b', 'no'), step('z', 'maybe')];
  const m = marks({ a: 'yes', b: 'no', z: 'maybe' }, { a: {} }, { b: true }); assert.equal(R.lastStep(trail, IDS, m).id, 'b', 'one from another list is not touched'); assert.equal(R.lastStep(trail, IDS, marks({ a: 'yes', b: 'no' }, { a: {} })).id, 'a', 'and one that was shown again since is passed over'); assert.equal(R.lastStep([], IDS, m), null);
  assert.equal(R.follow(Array(R.TRAIL).fill(step('a', 'yes')), step('b', 'no')).length, R.TRAIL);
});
test('undo puts back what was there before, and never loses something saved earlier or a note', () => {
  assert.deepEqual(R.undone({ id: 'a', value: 'yes', saved: true, hid: false }, marks({ a: 'yes', b: 'no' }, { a: {} })), { decisions: { b: 'no' }, unsave: true, unhide: false });
  assert.equal(R.undone({ id: 'a', value: 'yes', saved: false, hid: false }, marks({ a: 'yes' }, { a: {} })).unsave, false, 'it was saved before the walk'); assert.equal(R.undone({ id: 'a', value: 'yes', saved: true, hid: false }, marks({ a: 'yes' }, { a: { note: 'Near Mum' } })).unsave, false, 'it has a note');
  assert.deepEqual(R.undone({ id: 'a', value: 'no', before: 'maybe', saved: false, hid: true }, marks({ a: 'no' }, {}, { a: true })), { decisions: { a: 'maybe' }, unsave: false, unhide: true });
});
test('a key works once for each press, and never while someone types or uses a browser shortcut', () => {
  assert.deepEqual(['s', 'L', 'h', 'U', 'x', 'Enter', ' '].map(key => R.keyFor({ key })), ['yes', 'maybe', 'no', 'undo', null, null, null]); for (const block of ['typing', 'ctrlKey', 'altKey', 'metaKey', 'repeat', 'isComposing']) assert.equal(R.keyFor({ key: 's', [block]: true }), null, block);
});
test('a swipe has to go far enough and sideways, can be taken back, and never hides anything', () => {
  assert.equal(R.swipe(130, 5, 330), 'yes'); assert.equal(R.swipe(-130, 5, 330), 'maybe'); assert.equal(R.swipe(60, 0, 330), null); assert.equal(R.swipe(130, 120, 330), null, 'that is a scroll'); assert.equal(R.swipe(79, 0, 100), null); assert.equal(R.swipe(141, 0, 2000), 'yes');
  for (let dx = -900; dx <= 900; dx += 50) assert.notEqual(R.swipe(dx, 0, 330), 'no');
});
test('each profession has its own words for hiding, and neither uses the other\'s', () => {
  assert.match(M.HIDE_NOTE.schools, /Oriel still needs every school/); assert.match(M.HIDE_NOTE.programmes, /placed at random in one you left out/); assert.match(M.HIDE_NOTE.groups, /in 2027 if you leave a group out has not been published, so rank every group/); assert.doesNotMatch(M.HIDE_NOTE.groups, /random/, 'the published rule is about programmes only'); assert.match(D.HIDE_NOTE.schemes, /Leave out any you would turn down/); assert.equal(D.HIDE_NOTE.practices, undefined);
  assert.doesNotMatch(Object.values(D.HIDE_NOTE).join(), /random|foundation|UKFP|school|programme/i); assert.doesNotMatch(Object.values(M.HIDE_NOTE).join(), /scheme|dental|DFT|turn down/i);
  for (const f of ['core/review.js', 'ui/review.js']) assert.doesNotMatch(source(f), /medicine|dentistry|UKFP|DFT|random|turn down/, `${f} says nothing about what hiding means`);
});
test('the walk never reads or changes a ranking', () => { for (const f of ['core/review.js', 'ui/review.js']) assert.doesNotMatch(source(f), /ranking\.js|setList|lists\b|data-act="rank"/, f); });
test('the choice to turn the keys off is kept, and is not there for anyone who has not made it', () => { assert.equal(clean({ keysOff: true }).keysOff, true); for (const v of [false, 'yes', 1, undefined]) assert.deepEqual(clean({ keysOff: v }), blank()); });
