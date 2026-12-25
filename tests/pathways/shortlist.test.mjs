import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../../pathways/app/core/shortlist.js';
import { clean } from '../../pathways/app/core/extras.js';
import { toCSV } from '../../pathways/app/core/csv.js';
import * as M from '../../pathways/app/professions/medicine.js';
import * as D from '../../pathways/app/professions/dentistry.js';

const at = n => new Date(Date.UTC(2026, 11, 25, 10, n)), kinds = { schools: { many: 'Schools', table: 'schools' }, programmes: { many: 'Programmes', table: 'programmes' } };
const catalogue = (schools, programmes = []) => ({ schools, programmes, byId: new Map([...schools, ...programmes].map(i => [i.id, i])) });
const A = { id: 'med:a', name: 'A' }, B = { id: 'med:b', name: 'B' }, P = { id: 'med:p', name: 'P' }, S = { id: 'med:sample:x', name: 'Made up', fictional: true };

test('something can be saved, noted and removed, and the list passed in is not changed', () => {
  const one = L.save({}, { id: 'med:a', kind: 'schools', name: 'A' }, at(0)); assert.deepEqual(one, { 'med:a': { at: '2026-12-25T10:00:00.000Z', kind: 'schools', name: 'A' } }); assert.equal(L.save(one, { id: 'med:a', kind: 'schools', name: 'A' }, at(5)), one, 'saving it twice changes nothing');
  const noted = L.setNote(one, 'med:a', 'Ask about parking'); assert.equal(noted['med:a'].note, 'Ask about parking'); assert.ok(!('note' in one['med:a'])); assert.ok(!('note' in L.setNote(noted, 'med:a', '')['med:a'])); assert.equal(L.setNote(one, 'gone', 'x'), one, 'a note cannot bring back what was removed'); assert.equal(L.setNote(one, 'med:a', 'x'.repeat(9999))['med:a'].note.length, 2000);
  assert.deepEqual(L.unsave(noted, 'med:a'), {}); assert.deepEqual(clean({ saved: noted }).saved, noted, 'and it is stored as it is');
});
test('nothing is pushed out when the list is full', () => { const full = Object.fromEntries(Array.from({ length: L.SAVED_LIMIT }, (_, i) => [`x${i}`, { at: '' }])); assert.equal(L.save(full, { id: 'new', kind: 'schools', name: 'N' }), null); });
test('the name of something from a loaded file is not kept', () => { for (const id of ['med:import:2027:severn:X/1', 'med:ukfp:2027:severn:g:x']) assert.ok(!JSON.stringify(L.save({}, { id, kind: 'programmes', name: 'From my file' }, at(0))).includes('From my file')); });
test('saved things are listed by kind, newest first', () => {
  let s = {}; [[A, 'schools', 0], [P, 'programmes', 1], [B, 'schools', 2]].forEach(([i, kind, n]) => { s = L.save(s, { id: i.id, kind, name: i.name }, at(n)); }); const groups = L.byKind(s, { kinds, cat: catalogue([A, B], [P]) });
  assert.deepEqual(groups.map(g => [g.kind, g.rows.map(r => r.name)]), [['schools', ['B', 'A']], ['programmes', ['P']]]);
});
test('something that has left the catalogue is still in the list, and in the spreadsheet', () => {
  let s = L.setNote(L.save({}, { id: 'med:a', kind: 'schools', name: 'A' }, at(0)), 'med:a', 'Mine'); s = { ...s, 'med:old': { at: '' } }; const groups = L.byKind(s, { kinds, cat: catalogue([B]) });
  assert.deepEqual(groups.map(g => [g.kind, g.rows.map(r => [r.id, r.item, r.note])]), [['schools', [['med:a', null, 'Mine']]], [null, [['med:old', null, '']]]]); assert.deepEqual(L.savedTable(groups[0].rows, () => ({})), [['Name', 'Saved on', 'Notes'], ['No longer listed: A', '2026-12-25', 'Mine']]);
});
test('a kind that is not one of ours, however it is spelled, still lands somewhere it can be seen and removed', () => {
  for (const kind of ['toString', 'constructor', '__proto__', 'hasOwnProperty', 'nonsense']) { const groups = L.byKind({ 'med:x': { at: '', kind, name: 'Gone', note: 'mine' } }, { kinds, cat: catalogue([A]) }); assert.deepEqual(groups.map(g => [g.kind, g.rows.map(r => r.note)]), [[null, ['mine']]], kind); }
});
test('made-up things and real things are never in one list', () => {
  const s = Object.fromEntries([A, S].map(i => [i.id, { at: '' }])), cat = catalogue([A, S]), ids = (c, sample) => L.byKind(s, { kinds, cat: c, sample }).flatMap(g => g.rows.map(r => r.id)); assert.deepEqual([ids(cat, false), ids(cat, true)], [['med:a'], ['med:sample:x']]); assert.deepEqual(ids(catalogue([A]), false), ['med:a'], 'even once the made-up one has left the catalogue');
});
test('the spreadsheet of saved things cannot run typed formulas', () => { const rows = L.byKind({ 'med:a': { at: '', note: '=HYPERLINK("x")' } }, { kinds, cat: catalogue([A]) })[0].rows, csv = toCSV(L.savedTable(rows, i => ({ Name: i.name }))); assert.ok(csv.includes(`"'=HYPERLINK`)); });
test('each profession says that saving is not ranking and changes nothing', () => { for (const [mod, other] of [[M, /dental|DFT|scheme|practice/i], [D, /UKFP|foundation school|programme/i]]) { assert.match(mod.SAVED_NOTE, /not part of your ranking/); assert.match(mod.SAVED_NOTE, /makes no difference/); assert.doesNotMatch(mod.SAVED_NOTE, /chance|likel|probab/i); assert.doesNotMatch(mod.SAVED_NOTE, other); } });
test('the saved list and the ranking are kept in different places', () => { const src = readFileSync(new URL('../../pathways/app/core/shortlist.js', import.meta.url), 'utf8'); assert.doesNotMatch(src, /ranking\.js|store\.js/); });
