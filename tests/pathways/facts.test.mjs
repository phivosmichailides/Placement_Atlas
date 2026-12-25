import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RENT_IS, money, monthOf, regionRents, rentRange, townRents } from '../../pathways/app/core/facts.js';
import { regions } from '../../pathways/app/professions/dentistry.js';

const json = p => JSON.parse(readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')), { schools } = json('pathways/data/medicine.json'), rent = json('pathways/staging/medicine-rent-2026-11.json'), dental = json('pathways/staging/dentistry-rent-2026-11.json');
const of = key => townRents(schools.find(s => s.key === key), rent.areaFacts);

test('rent for a school is a range between two of its towns, as the research worked it out', () => {
  const table = readFileSync(new URL('../../research/medicine-dentistry-expansion/22-cost-of-living.md', import.meta.url), 'utf8');
  for (const [key, name] of [['east-of-england', 'East of England'], ['london', 'London'], ['scotland', 'Scotland'], ['severn', 'Severn'], ['wales', 'Wales'], ['northern', 'Northern'], ['peninsula', 'Peninsula'], ['wessex', 'Wessex']]) { const r = rentRange(of(key)); assert.ok(table.includes(`| ${name} | ${r.towns} of ${r.of} | ${money(r.low.one)} (`), name); assert.ok(table.includes(`| ${money(r.high.one)} (`), name); assert.equal(r.month, 'November 2026'); }
});
test('one figure never stands for a school', () => {
  assert.equal(rentRange(of('northern-ireland')), null); assert.equal(of('northern-ireland').filter(r => r.known).length, 1); assert.equal(rentRange(of('trent')), null); assert.equal(rentRange([]), null);
  const row = (one, period = '2026-11') => ({ known: true, one, period, month: monthOf(period) }); assert.equal(rentRange([row(500), row(500)]), null, 'two towns in one area'); assert.equal(rentRange([row(500, '2026-09'), row(700)]), null, 'two months are not mixed');
});
test('a town that was not matched, or has no position, is not known and never nought', () => {
  for (const s of schools) { const rows = townRents(s, rent.areaFacts); assert.deepEqual(rows.map(r => r.town), s.towns.map(t => t.name)); for (const r of rows) if (r.known) { assert.ok(r.one > 0 && r.two > 0 && r.area && r.month); } else { assert.ok(r.why && !('one' in r)); } }
  const all = schools.flatMap(s => townRents(s, rent.areaFacts)); assert.equal(all.filter(r => r.known).length, 214); assert.equal(all.filter(r => r.approximate).length, 26); assert.ok(all.filter(r => r.approximate).every(r => r.wide)); assert.ok(of('northern-ireland').find(r => r.town === 'Belfast').wide, 'the Belfast figure is for a wide area too');
  const f = { subject: 'school', key: 'k', town: 'T', areaName: 'A', matchKind: 'firm', period: '2026-11', rentOneBed: 0, rentTwoBed: 0 }, s = { key: 'k', towns: [{ name: 'T' }, { name: 'U' }] }; assert.deepEqual(townRents(s, [f]).map(r => r.known), [false, false]); assert.equal(townRents(s, [{ ...f, rentOneBed: 500, period: undefined }])[0].known, false, 'a figure with no month is not shown'); assert.deepEqual(townRents(s, []), [], 'no rent held is not a list of gaps');
});
test('a dental region has its own figure or none, and is matched by its name', () => {
  const names = regions({ schemes: json('pathways/data/dentistry.json').schemes }).map(r => r[1]), rows = regionRents(names, dental.areaFacts); assert.equal(rows.length, 12); assert.deepEqual(rows.filter(r => !r.known).map(r => r.region), ['Kent, Surrey and Sussex', 'Thames Valley and Wessex']); assert.equal(rows.find(r => r.region === 'Northern Ireland').month, 'September 2026'); assert.deepEqual(regionRents(names, []), []);
});
test('what a rent figure is, is said in the research\'s own words', () => { assert.ok(readFileSync(new URL('../../research/medicine-dentistry-expansion/22-cost-of-living.md', import.meta.url), 'utf8').toLowerCase().includes(RENT_IS.toLowerCase().slice(0, -1))); });
