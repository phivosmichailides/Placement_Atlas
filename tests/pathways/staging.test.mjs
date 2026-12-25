import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, load, loadStaging } from '../../pathways/app/core/catalogue.js';

const json = p => JSON.parse(readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')), text = p => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const dental = json('pathways/data/dentistry.json'), medical = json('pathways/data/medicine.json'), scheme = dental.schemes[0].id;
/** A made-up staging release. It is never written to a folder the site serves. */
const made = (more = {}, release = {}) => ({ schemaVersion: 1, release: { id: 'den-made-up', profession: 'dentistry', cycle: '2027', title: 'Made up for a test', dataStatus: 'provisional', scope: 'A test', ...release }, sources: { pack: { title: 'A made-up pack', publisher: 'Test', url: null, retrieved: '2026-12-01' } }, ...more });
/** Answers as a server would, and notes what was asked for and how. */
const server = (files, asked = []) => Object.assign(async (path, options) => { asked.push([path, options]); if (!(path in files)) return { ok: false, status: 404 }; const body = files[path]; if (body instanceof Error) throw body; return { ok: true, status: 200, json: async () => typeof body === 'string' ? JSON.parse(body) : structuredClone(body) }; }, { asked });
const listed = (release, file = 'made.json') => ({ 'staging/index.json': { releases: [{ file, id: release.release.id, profession: 'dentistry' }] }, [`staging/${file}`]: release });

test('staging data is asked for afresh, with no version, and marked on every row', async () => {
  const fetcher = server(listed(made({ timeline: [{ id: 'den:made:date', title: 'A made-up date', start: '2027-05-01', src: 'pack' }], areaFacts: [{ id: 'a1', subject: 'region', key: 'wales', areaName: 'Cardiff', match: 'exact', period: '2025', rentAll: 900, src: 'pack' }] })));
  const { releases, problems } = await loadStaging('dentistry', { fetcher }); assert.deepEqual(problems, []); assert.deepEqual(fetcher.asked.map(a => a[0]), ['staging/index.json', 'staging/made.json']); assert.ok(fetcher.asked.every(a => a[1].cache === 'no-cache'));
  const cat = join([structuredClone(dental), ...releases], 'dentistry'); assert.equal(cat.timeline.find(t => t.id === 'den:made:date').staging, true); assert.equal(cat.areaFacts[0].staging, true); assert.equal(cat.areaFacts[0].rentAll, 900); assert.equal(cat.sources.pack.staging, true);
  assert.ok(cat.schemes.every(s => !('staging' in s)) && cat.timeline.filter(t => t.staging).length === 1, 'published rows are not marked');
});
test('nothing that can go wrong with staging data stops the page or reaches it', async () => {
  const good = made(), bad = {
    'no folder': {}, 'the connection drops': { 'staging/index.json': new Error('offline') }, 'a list that is not JSON': { 'staging/index.json': '{oops' }, 'a list of the wrong shape': { 'staging/index.json': [] }, 'a list that is null': { 'staging/index.json': 'null' },
    'a file that is not there': { 'staging/index.json': { releases: [{ file: 'gone.json', profession: 'dentistry' }] } }, 'a file from another folder': { 'staging/index.json': { releases: [{ file: '../data/medicine.json', profession: 'dentistry' }] } }, 'a file with no name': { 'staging/index.json': { releases: [{ profession: 'dentistry' }] } },
    'a file that is not JSON': { ...listed(good), 'staging/made.json': '<html>' }, 'a file that is null': { ...listed(good), 'staging/made.json': 'null' }, 'no release': listed({ release: { id: 'x' } }), 'the wrong profession': listed(made({}, { profession: 'medicine' })), 'no sources': listed({ ...good, sources: null }),
    'a table that is not a list': listed(made({ timeline: {} })), 'a row that is null': listed(made({ rules: [null] })), 'a scheme with no region': listed(made({ schemes: [{ id: 'x', name: 'X' }] })), 'a date that cannot be read': listed(made({ timeline: [{ id: 'x', title: 'X', start: 'soon' }] })), 'half a position': listed(made({ practices: [{ id: 'x', name: 'X', facilities: [], topics: [], lat: 52 }] })), 'a position in words': listed(made({ sites: [{ id: 'x', name: 'X', lat: 'north', lng: 'west' }] })), 'a position off the earth': listed(made({ sites: [{ id: 'x', name: 'X', lat: 520, lng: 1 }] })), 'a fact with no year': listed(made({ schemeFacts: [{ schemeId: scheme }] }))
  };
  for (const [name, files] of Object.entries(bad)) { const { releases, problems } = await loadStaging('dentistry', { fetcher: server(files) }); assert.deepEqual(releases, [], name); assert.equal(problems.length, 1, name); }
  assert.deepEqual(await loadStaging('dentistry', { fetcher: server({ 'staging/index.json': { releases: [] } }) }), { releases: [], problems: [] }, 'an empty list is not a problem');
  const both = { 'staging/index.json': { releases: [{ file: 'bad.json', profession: 'dentistry' }, { file: 'made.json', profession: 'dentistry' }, { file: 'other.json', profession: 'medicine' }] }, 'staging/bad.json': 'x', 'staging/made.json': good }, some = await loadStaging('dentistry', { fetcher: server(both) });
  assert.deepEqual(some.releases.map(r => r.release.id), ['den-made-up'], 'one bad file does not lose the others'); assert.equal(some.problems.length, 1);
});
test('a town needs a whole position or none', async () => {
  const school = towns => ({ ...made({ schools: [{ id: 'med:x', name: 'X', stages: ['group'], medicalSchools: [], towns }] }, { profession: 'medicine' }) }), read = async towns => (await loadStaging('medicine', { fetcher: server({ 'staging/index.json': { releases: [{ file: 'made.json', profession: 'medicine' }] }, 'staging/made.json': school(towns) }) })).problems.length;
  assert.deepEqual([await read([{ name: 'A' }]), await read([{ name: 'A', lat: null, lng: null }]), await read([{ name: 'A', lat: 52, lng: -1 }])], [0, 0, 0]); assert.deepEqual([await read([{ name: 'A', lat: 52 }]), await read([{ name: 'A', lng: -1 }]), await read([{ name: 'A', lat: '52', lng: '-1' }])], [1, 1, 1]);
});
test('the ordinary loader never asks for staging data', async () => { const fetcher = server({}); await assert.rejects(load('dentistry', { fetcher })); assert.ok(fetcher.asked.every(a => !a[0].includes('staging'))); });
test('facts from a scheme\'s own pack sit beside the scheme, and change none of its fields', () => {
  const rows = [{ schemeId: scheme, year: 2024, studyDay: 'Monday', statedPlaces: 9, src: 'pack' }, { schemeId: scheme, year: 2025, studyDay: 'Friday', allocationMethod: 'ranked', processYear: 2025, src: 'pack' }, { schemeId: 'den:nobody', year: 2025, studyDay: 'Tuesday', src: 'pack' }];
  const base = structuredClone(dental), staged = made({ schemeFacts: [...rows, { schemeId: scheme, year: 2023, src: 'pack' }] }); staged.release.staging = true; const cat = join([base, staged], 'dentistry'), after = cat.byId.get(scheme), { facts, ...rest } = after;
  assert.deepEqual(facts, { year: 2025, studyDay: 'Friday', allocationMethod: 'ranked', processYear: 2025, src: 'pack' }, 'the newest year, whole, with nothing filled in from another year');
  assert.deepEqual(rest, join([structuredClone(dental)], 'dentistry').byId.get(scheme)); assert.ok(cat.schemes.includes(after)); assert.ok(!cat.byId.has('den:nobody')); assert.ok(!('facts' in base.schemes[0]), 'the release itself is not changed, so staging can be dropped');
  const own = structuredClone(dental); own.schemes[0].facts = 'mine'; assert.equal(join([own, made({ schemeFacts: rows })], 'dentistry').byId.get(scheme).facts, 'mine');
});
test('a staging row never takes the place of a published one', () => {
  const staged = made({ schemes: [{ ...dental.schemes[0], name: 'Changed' }] }); staged.release.staging = true; staged.sources['dft-timeline'] = { title: 'Changed', publisher: 'x', retrieved: '1999-01-01' };
  for (const order of [r => r, r => r.reverse()]) { const cat = join(order([structuredClone(dental), structuredClone(staged)]), 'dentistry'); assert.equal(cat.byId.get(scheme).name, dental.schemes[0].name); assert.equal(cat.schemes.length, dental.schemes.length); assert.equal(cat.sources['dft-timeline'].title, dental.sources['dft-timeline'].title); }
  assert.equal(join([structuredClone(medical), structuredClone(staged)], 'medicine').schemes.length, 0, 'or crosses to the other profession');
});
test('the published releases pass the same reading that staging ones get', async () => {
  for (const [profession, file] of [['medicine', 'medicine'], ['medicine', 'medicine-sample'], ['dentistry', 'dentistry'], ['dentistry', 'dentistry-sample']]) { const r = json(`pathways/data/${file}.json`), { problems } = await loadStaging(profession, { fetcher: server({ 'staging/index.json': { releases: [{ file: 'r.json', profession }] }, 'staging/r.json': r }) }); assert.deepEqual(problems, [], file); }
});
test('whatever is in the staging folder now can be read', async () => {
  const fetcher = async path => { try { return { ok: true, json: async () => json(`pathways/${path}`) }; } catch { return { ok: false, status: 404 }; } };
  for (const profession of ['medicine', 'dentistry']) { const { releases, problems } = await loadStaging(profession, { fetcher }); assert.deepEqual(problems, []); assert.doesNotThrow(() => join([...releases, structuredClone(profession === 'medicine' ? medical : dental)], profession)); }
});
test('staging data is not in the offline list, and the offline worker does not keep it', () => { const sw = text('pathways/sw.js'); assert.ok(!sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];')).includes('staging')); assert.match(sw, /!url\.pathname\.includes\('\/staging\/'\)\) cache\.put/); });
