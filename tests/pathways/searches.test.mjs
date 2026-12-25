import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../pathways/app/core/searches.js';
import { pageLink } from '../../pathways/app/core/platform.js';
import { clean } from '../../pathways/app/core/extras.js';
import { join } from '../../pathways/app/core/catalogue.js';
import * as M from '../../pathways/app/professions/medicine.js';
import * as D from '../../pathways/app/professions/dentistry.js';

const read = f => JSON.parse(readFileSync(new URL(`../../pathways/data/${f}.json`, import.meta.url), 'utf8')), med = join([read('medicine'), read('medicine-sample')], 'medicine'), den = join([read('dentistry'), read('dentistry-sample')], 'dentistry');
const NOW = new Date('2026-12-25T10:00:00Z'), win = { location: { origin: 'https://placementatlas.co.uk', pathname: '/pathways/' } };
const spec = (mod, kind, id) => mod.FILTERS[kind].find(s => s.id === id), hits = (mod, cat, kind, id, want) => cat[mod.KINDS[kind].table].filter(i => S.passes(spec(mod, kind, id), i, want, cat));

test('every profession says what each of its lists can be filtered by, with names the address can hold', () => {
  for (const mod of [M, D]) { assert.deepEqual(Object.keys(mod.FILTERS).sort(), Object.keys(mod.KINDS).sort());
    for (const specs of Object.values(mod.FILTERS)) { const names = specs.map(S.paramOf); assert.equal(new Set(names).size, names.length); for (const [i, s] of specs.entries()) { assert.ok(s.label && typeof s.read === 'function'); assert.match(names[i], /^[a-z]{1,20}$/); assert.ok(!S.RESERVED.includes(names[i]), names[i]); } } }
});
test('one choice finds what it did before filters became data', () => {
  assert.deepEqual(hits(M, med, 'schools', 'nation', 'Wales'), med.schools.filter(s => s.nation === 'Wales')); assert.deepEqual(hits(D, den, 'schemes', 'region', 'wales'), den.schemes.filter(s => s.regionKey === 'wales')); assert.deepEqual(hits(D, den, 'schemes', 'length', '24'), den.schemes.filter(s => s.months === 24));
  assert.deepEqual(hits(M, med, 'programmes', 'specialty', 'psychiatry'), med.programmes.filter(p => p.posts.some(x => x.specialty === 'psychiatry' || x.also?.includes('psychiatry')))); const site = 'med:sample:site:a'; assert.deepEqual(hits(M, med, 'programmes', 'site', site), med.programmes.filter(p => p.posts.some(x => x.siteId === site)));
  assert.deepEqual(hits(D, den, 'practices', 'scheme', 'den:sample:scheme'), den.practices.filter(p => den.schemePractices.some(l => l.practiceId === p.id && l.schemeId === 'den:sample:scheme'))); assert.deepEqual(hits(D, den, 'practices', 'facility', 'scanner'), den.practices.filter(p => p.facilities.includes('scanner'))); assert.deepEqual(hits(D, den, 'practices', 'general', true), den.practices.filter(p => D.canRankPractice(p, den)));
  for (const nothing of [undefined, '', [], false]) assert.equal(hits(D, den, 'schemes', 'region', nothing).length, den.schemes.length);
});
test('several choices find any of them, or all of them where the filter says so', () => {
  assert.equal(hits(D, den, 'schemes', 'region', ['wales', 'east-midlands']).length, hits(D, den, 'schemes', 'region', 'wales').length + hits(D, den, 'schemes', 'region', 'east-midlands').length);
  const both = hits(M, med, 'programmes', 'specialty', ['psychiatry', 'general-practice']); assert.ok(both.length && both.length < hits(M, med, 'programmes', 'specialty', 'psychiatry').length); assert.ok(both.every(p => ['psychiatry', 'general-practice'].every(k => p.posts.some(x => x.specialty === k || x.also?.includes(k)))));
});
test('a filter offers only what the items have, from A to Z', () => {
  const site = spec(M, 'programmes', 'site'), options = S.optionsOf(site, med.programmes, med); assert.deepEqual(options.map(o => o[1]), [...options.map(o => o[1])].sort((a, b) => a.localeCompare(b))); assert.ok(options.every(o => o[0] && o[1])); assert.deepEqual(S.optionsOf(site, [], med), []);
});
test('a new profession gets filters from its data alone', () => {
  const specs = [{ id: 'colour', label: 'Colour', read: i => i.colour }], items = [{ colour: 'red' }, { colour: 'blue' }, {}]; assert.deepEqual(S.optionsOf(specs[0], items), [['blue', 'blue'], ['red', 'red']]); assert.equal(items.filter(i => S.passes(specs[0], i, ['red'])).length, 1);
  assert.deepEqual(S.readQuery(specs, S.writeQuery(specs, 'things', { colour: ['red', 'blue'] })), { colour: ['red', 'blue'] });
});
test('filters go into an address and come back the same', () => {
  const f = { q: 'st mary’s & co ', hidden: true, sort: 'name', specialty: ['cardiology', 'psychiatry'], site: ['med:sample:site:a'], kind: ['Standard'] }, text = S.writeQuery(M.FILTERS.programmes, 'programmes', f);
  assert.deepEqual(S.readQuery(M.FILTERS.programmes, text), f, 'the space someone has just typed is kept'); assert.equal(new URLSearchParams(text).get('kind'), 'programmes', 'the type of programme does not take the place of the kind of list'); assert.equal(new URLSearchParams(text).get('type'), 'Standard');
  assert.equal(S.writeQuery(M.FILTERS.schools, 'schools', {}), 'kind=schools'); assert.equal(S.writeQuery(M.FILTERS.schools, 'schools', { q: '  ', nation: [], sort: 'match', hidden: false }), 'kind=schools');
});
test('an address with nonsense in it filters by nothing it should not', () => {
  assert.deepEqual(S.readQuery(D.FILTERS.schemes, `kind=schemes&sort=best&hidden=yes&__proto__=x&nation=Wales&region=&region=${'x'.repeat(201)}`), {}); assert.equal(S.readQuery(D.FILTERS.schemes, `q=${'a'.repeat(500)}`).q.length, 100);
  assert.deepEqual(S.readQuery(D.FILTERS.schemes, 'region=wales&region=wales&length=12&length=24'), { region: ['wales'], length: ['12'] }); assert.equal(S.readQuery(D.FILTERS.schemes, Array.from({ length: 90 }, (_, i) => `region=r${i}`).join('&')).region.length, 30);
  const [chip] = S.activeOf(D.FILTERS.schemes, { region: ['You will get this one'] }, den.schemes, den); assert.equal(chip.label, 'Region: no longer listed', 'a made-up value is never shown as if we had written it');
});
test('each filter in use is named, and can be taken off on its own', () => {
  const f = { q: ' leeds ', region: ['wales', 'east-midlands'], length: ['24'], hidden: true }, items = den.schemes; assert.deepEqual(S.activeOf(D.FILTERS.schemes, f, items, den).map(a => a.label), ['Words: leeds', 'Region: Wales', 'Region: East Midlands', 'Length: 24 months', 'Showing hidden ones']);
  const region = spec(D, 'schemes', 'region'); assert.deepEqual(S.toggle(f, region, 'wales', false).region, ['east-midlands']); assert.deepEqual(S.toggle(f, region, 'london', true).region, ['wales', 'east-midlands', 'london']); assert.deepEqual(S.toggle(f, spec(D, 'schemes', 'length'), '12', true).length, ['12']); assert.deepEqual(f.region, ['wales', 'east-midlands']);
  assert.deepEqual(S.activeOf(D.FILTERS.practices, { general: ['1'] }, [], den), [{ id: 'general', value: '1', label: 'General allocation only' }]);
});
test('a search can be saved, renamed, found again and deleted', () => {
  const query = S.tidyQuery(D.FILTERS.schemes, 'schemes', 'sort=name&region=wales&region=london&kind=schemes&q=+north+'); assert.equal(query, 'kind=schemes&q=north&region=london&region=wales&sort=name');
  const a = S.addSearch([], { name: '  Near   home ', kind: 'schemes', query }, NOW), b = S.addSearch(a.list, { name: 'Other', kind: 'schemes', query: 'kind=schemes' }, NOW); assert.equal(a.search.name, 'Near home'); assert.notEqual(a.search.id, b.search.id, 'even in the same moment'); assert.deepEqual(clean({ searches: b.list }).searches, b.list, 'and it is stored as it is');
  assert.deepEqual(Object.keys(a.search).sort(), ['created', 'id', 'kind', 'name', 'query'], 'the number of results is not kept'); assert.equal(S.findSearch(b.list, query).id, a.search.id); assert.equal(S.findSearch(b.list, 'x'), null);
  const c = S.renameSearch(b.list, a.search.id, 'NEAR HOME'); assert.equal(c.list[0].name, 'NEAR HOME'); assert.equal(c.list[0].query, query); assert.match(S.renameSearch(b.list, 'none', 'x').problem, /no longer there/); assert.deepEqual(S.removeSearch(b.list, a.search.id), [b.search]); assert.equal(b.list.length, 2);
});
test('a search needs a name of its own, and there can be thirty', () => {
  const one = S.addSearch([], { name: 'One', kind: 'k', query: '' }, NOW).list; for (const name of ['', '   ', null, undefined]) assert.match(S.addSearch(one, { name, kind: 'k', query: '' }).problem, /name first/); assert.match(S.addSearch(one, { name: ' ONE ', kind: 'k', query: '' }).problem, /already/); assert.match(S.renameSearch(S.addSearch(one, { name: 'Two', kind: 'k', query: '' }, NOW).list, one[0].id, 'two').problem, /already/);
  let list = []; for (let i = 0; i < 30; i++) list = S.addSearch(list, { name: `S${i}`, kind: 'k', query: '' }, NOW).list; assert.equal(S.SEARCH_LIMIT, 30); assert.match(S.addSearch(list, { name: 'More', kind: 'k', query: '' }).problem, /30 searches/); assert.equal(clean({ searches: list }).searches.length, 30);
  assert.match(S.addSearch([], { name: 'Long', kind: 'k', query: 'x'.repeat(1001) }).problem, /too many filters/, 'it is refused, not cut short');
});
test('a shared search holds the search and nothing else', () => {
  const link = (mod, profession, kind, query) => pageLink({ profession, page: 'explore', kind, search: S.sharedPairs(mod.FILTERS[kind], query) }, win), q = 'kind=programmes&sample=1&q=st+mary%E2%80%99s&specialty=cardiology&site=med%3Asample%3Asite%3Aa&hidden=1&sort=name&postcode=BS2';
  const url = link(M, 'medicine', 'programmes', q); assert.equal(url, 'https://placementatlas.co.uk/pathways/#/medicine/explore?kind=programmes&sample=1&q=st%20mary%E2%80%99s&specialty=cardiology&site=med%3Asample%3Asite%3Aa&sort=name'); assert.deepEqual(S.readQuery(M.FILTERS.programmes, url.split('?')[1]), { q: 'st mary’s', sort: 'name', specialty: ['cardiology'], site: ['med:sample:site:a'] });
  for (const bad of ['site=med%3Aimport%3A2027%3Asevern%3Asite%3Ax', 'group=med%3Aimport%3Ax', 'q=near+BS2+8AE', 'q=bs28ae', 'specialty=%3Cb%3E']) assert.equal(link(M, 'medicine', 'programmes', bad), null, bad);
});
