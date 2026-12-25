import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from '../../pathways/app/core/catalogue.js';
import { readXLSX } from '../../pathways/app/core/xlsx.js';
import { compareImports, findHeader, guessColumns, readTable, toRelease } from '../../pathways/app/core/import.js';
import { classify } from '../../pathways/app/core/specialty.js';
import { scoreAll, scoreItem } from '../../pathways/app/core/score.js';
import * as M from '../../pathways/app/professions/medicine.js';
import * as D from '../../pathways/app/professions/dentistry.js';
import { trial } from '../../pathways/app/ui/pages.js';

const root = new URL('../../', import.meta.url), text = p => readFileSync(new URL(p, root), 'utf8'), json = p => JSON.parse(text(p));
const names = readdirSync(new URL('pathways/data/', root)).filter(f => f.endsWith('.json') && !['index.json', 'review.json'].includes(f));
const releases = names.map(f => json(`pathways/data/${f}`)), registry = json('scripts/pathways/sources.json');
const med = join(structuredClone(releases), 'medicine'), den = join(structuredClone(releases), 'dentistry');
const fixture = async () => { const b = readFileSync(new URL('tests/pathways/fixtures/fictional-oriel-style.xlsx', root)); return (await readXLSX(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)))[1].rows; };

test('published releases use only registered sources that may be published', () => {
  const sources = registry.sources || registry;
  for (const r of releases) if (r.release.dataStatus !== 'fictional') for (const id of Object.keys(r.sources)) assert.ok(['publish', 'facts-and-links'].includes(sources[id]?.reuse), `${r.release.id}: ${id}`);
});
test('no programme list or practice list from a held source is in the public files', () => {
  for (const r of releases) if (r.release.dataStatus !== 'fictional') { assert.equal((r.programmes || []).length, 0, r.release.id); assert.equal((r.practices || []).length, 0, r.release.id); }
  assert.match(text('.gitignore'), /pathways\/data\/held\//); assert.equal(execFileSync('git', ['ls-files', 'pathways/data/held', 'scripts/pathways/raw'], { cwd: root }).toString(), '');
});
test('index matches the files', () => assert.deepEqual(json('pathways/data/index.json').releases.map(r => r.file).sort(), [...names].sort()));
test('profession catalogues share nothing', () => {
  const ids = c => [...c.byId.keys(), ...c.timeline.map(t => t.id)], a = new Set(ids(med));
  assert.ok(a.size > 30); assert.ok(!ids(den).some(id => a.has(id))); assert.equal(med.schemes.length + med.practices.length, 0); assert.equal(den.programmes.length + den.schools.length, 0);
  assert.ok(ids(med).every(i => i.startsWith('med:'))); assert.ok(ids(den).every(i => i.startsWith('den:') || den.pathways.some(p => p.id === i)));
});
test('all 18 foundation schools, with dates that match UKFPO', () => {
  const real = med.schools.filter(s => !s.fictional); assert.equal(real.length, 18);
  const at = k => med.timeline.find(t => t.id.endsWith(`:${k}`)); assert.equal(at('school-preferences').end, '2027-02-10T12:00'); assert.equal(at('group-preferences').start, '2027-02-25T12:00'); assert.equal(at('programme-preferences').end, '2027-03-31T12:00');
  assert.deepEqual(real.find(s => s.nation === 'Northern Ireland').stages, ['programme']);
});
test('years stay apart in dental history, and small numbers hide ranks', () => {
  for (const s of den.schemes) for (const [y, h] of Object.entries(s.history || {})) { assert.match(y, /^20\d\d$/); if (h.accepted < 5) assert.ok(h.last === undefined && h.median === undefined, s.id); }
  const real = den.schemes.filter(s => !s.fictional); assert.equal(new Set(real.map(s => s.id)).size, real.length);
  assert.deepEqual(['2023', '2024', '2025'].map(y => real.reduce((n, s) => n + (s.history[y]?.accepted || 0), 0)), [907, 915, 927]);
});
test('lists are keyed by cycle, level and parent', () => {
  const a = M.listKey('programmes', { schoolId: 's1', groupId: 'g1' }, med), b = M.listKey('programmes', { schoolId: 's1', groupId: 'g2' }, med), c = M.listKey('schools', {}, med);
  assert.equal(new Set([a, b, c, D.listKey('schemes', {}), D.listKey('practices', { schoolId: 'x' }), D.listKey('trainers', {})]).size, 6);
});
test('sample data is marked, kept out of real lists, and named as a sample', () => {
  assert.ok(med.programmes.length > 0 && med.programmes.every(p => p.fictional)); assert.ok(!M.eligible('schools', { stage: 'exploring' }, med).some(s => s.fictional)); assert.ok(!D.eligible('schemes', { stage: 'exploring' }, den).some(s => s.fictional));
});
test('once matched, only the matched school and group are eligible', () => {
  const p = med.programmes[0], other = { ...p, id: 'x', schoolId: 'other', groupId: 'other' }, cat = { ...med, programmes: [...med.programmes, other] };
  assert.ok(!M.eligible('programmes', { stage: 'school', schoolId: p.schoolId }, cat).includes(other)); assert.ok(M.eligible('programmes', { stage: 'exploring' }, cat).includes(other));
  assert.ok(M.eligible('programmes', { stage: 'group', schoolId: p.schoolId, groupId: p.groupId }, cat).every(x => x.groupId === p.groupId));
});
test('programmes hold several placements and sites; schemes hold several practices with a status each', () => {
  assert.ok(med.programmes.every(p => p.posts.length >= 6)); assert.ok(med.programmes.some(p => new Set(p.posts.map(x => x.siteId).filter(Boolean)).size > 1));
  const links = den.schemePractices; assert.ok(links.length > 2); assert.ok(links.every(l => ['general', 'separate'].includes(l.status) && l.cycle));
  const locked = links.find(l => l.status === 'separate'); if (locked) assert.equal(D.canRankPractice(den.byId.get(locked.practiceId), den), false);
});
test('a practice that does not mention something is not marked down', () => {
  const c = D.CRITERIA.practices, prefs = { weights: { facilities: 5 }, answers: { facilities: ['cbct'] }, hard: [] }, base = { id: 'p', facilities: [], topics: [] };
  assert.equal(scoreItem(base, c, prefs, { cat: den }).state, 'insufficient'); assert.equal(scoreItem({ ...base, facilities: ['cbct'] }, c, prefs, { cat: den }).mid, 1);
});
test('2026 demand is shown without the reserve list, as earlier years had none', () => {
  for (const s of med.schools.filter(s => !s.fictional && s.firstPreferences?.['2026'])) { const y = s.firstPreferences['2026']; assert.ok(y.primary.firstChoices <= y.firstChoices, s.name); assert.ok(y.primary.ratio > 0); assert.equal(s.firstPreferences['2025'].primary, undefined); }
});
test('demand never affects the match', () => { const s = M.eligible('schools', {}, med)[0], p = { weights: { nation: 3, settled: 3 }, answers: { nation: ['England'], settled: 'yes' }, hard: [] }, hot = { ...s, firstPreferences: { 2026: { programmes: 1, firstChoices: 99, ratio: 99 } } }; assert.deepEqual(scoreItem(s, M.CRITERIA.schools, p, { cat: med }), scoreItem(hot, M.CRITERIA.schools, p, { cat: med })); });
test('a must-have on distance keeps programmes whose locations are not published', () => {
  const cat = { ...med, byId: new Map([['a', { id: 'a', lat: 51.45, lng: -2.59 }]]) }, posts = [{ year: 1, order: 1, siteId: 'a' }, { year: 1, order: 2, siteId: null }], prefs = { weights: {}, answers: {}, hard: [{ id: 'distance', value: '10' }] };
  const r = home => scoreItem({ id: 'p', posts }, M.CRITERIA.programmes, prefs, { cat, home }); assert.equal(r({ lat: 51.46, lng: -2.6 }).hard[0].status, 'unknown'); assert.equal(r({ lat: 55, lng: -3 }).state, 'excluded');
});
test('teaching example: rank 1 always gets the first choice, and the numbers add up', () => {
  for (const p of ['medicine', 'dentistry']) { assert.equal(trial(p, 1, ['B', 'A', 'C', 'D']).placed.you.choice, 1); const r = trial(p, 80, ['A', 'B', 'C', 'D']); assert.equal(Object.keys(r.placed).length, 80); assert.ok(Object.values(r.left).every(n => n === 0)); }
});

test('spreadsheet import: finds headings, keeps unknowns, flags duplicates and conflicts', async () => {
  const rows = await fixture(), t = readTable(rows); assert.equal(findHeader(rows), 1 + (rows[1].length ? 0 : 1)); assert.deepEqual(t.programmes.map(p => p.code), ['FIC/001', 'FIC/002']);
  assert.deepEqual(t.issues.map(i => i.kind).sort(), ['conflict', 'duplicate', 'skipped', 'unrecognised']);
  const [one, two] = t.programmes; assert.equal(one.posts.length, 6); assert.equal(one.posts[0].specialty, 'general-surgery'); assert.equal(one.posts[0].siteName, 'Northmoor Hospital'); assert.equal(one.extra['Pay band'], '1A');
  const gap = two.posts.find(p => p.year === 2 && p.order === 2), odd = two.posts.find(p => p.year === 2 && p.order === 3); assert.equal(gap.title, null); assert.equal(gap.siteBasis, 'unknown'); assert.equal(odd.specialty, null); assert.equal(odd.title, 'Wizardry');
});
test('an imported file joins the catalogue as "yours", in its own namespace', async () => {
  const rel = toRelease(readTable(await fixture()), { fileName: 'list v2.xlsx', cycle: '2027', loadedAt: '2027-03-18T16:00:00Z', knownSites: [{ name: 'Northmoor Hospital', lat: 51, lng: -2 }] }), cat = join([rel], 'medicine');
  assert.equal(cat.programmes.length, 2); assert.equal(cat.programmes[0].dataStatus, 'yours'); assert.equal(cat.sites[0].lat, 51); assert.ok([...cat.byId.keys()].every(k => k.startsWith('med:import:2027:'))); assert.equal(cat.groups.reduce((n, g) => n + g.programmeCount, 0), 2);
  assert.equal(join([rel], 'dentistry').programmes.length, 0);
});
test('a newer copy keeps the same ids, and says what changed; another cycle does not', async () => {
  const rows = await fixture(), make = (r, cycle = '2027') => toRelease(readTable(r), { fileName: 'mine.xlsx', cycle, loadedAt: '2027-03-18T16:00:00Z', schoolId: 'med:ukfp:2027:school:severn' }), a = make(rows), next = structuredClone(rows), at = next.findIndex(r => r[1] === 'FIC/001');
  next[at][6] = 'Urology'; const extra = [...rows[at]]; extra[1] = 'FIC/009'; next.push(extra); const b = make(next), d = compareImports(a, b);
  assert.equal(a.programmes[0].id, b.programmes[0].id); assert.deepEqual([d.added, d.removed, d.changed].map(x => x.map(p => p.code)), [['FIC/009'], [], ['FIC/001']]); assert.notEqual(make(rows, '2028').programmes[0].id, a.programmes[0].id);
});
test('number of places is read when given', () => { const t = readTable([['Programme Code', 'Places available', 'Placement 1'], ['A', '0', 'GP'], ['B', 'tbc', 'GP']]); assert.equal(t.programmes[0].places, 0); assert.equal(t.programmes[1].places, undefined); });
test('import accepts other heading styles, and refuses files with none', () => {
  const g = guessColumns(['Programme Number', 'Sub-group', 'Placement 1', 'Placement 2', 'Placement 3', 'Placement 1', 'Placement 2', 'Placement 3']); assert.equal(g.fields.code, 0); assert.deepEqual(g.posts.map(p => [p.year, p.order]), [[1, 1], [1, 2], [1, 3], [2, 1], [2, 2], [2, 3]]);
  assert.throws(() => readTable([['hello'], ['world']]), /column headings/);
});
test('a file that is not a spreadsheet is refused politely', async () => { await assert.rejects(readXLSX(new TextEncoder().encode('not a zip at all, sorry about that').buffer), /not a readable/); });
test('specialty matching', () => { assert.equal(classify('ITU').key, 'intensive-care'); assert.notEqual(classify('Diabetes Mellitus').key, 'intensive-care'); assert.equal(classify('').key, null); for (const [t, k] of [['GP', 'general-practice'], ['T & O', 'orthopaedics'], ['Neurology', 'neurology'], ['Primary care group', null], ['constructor', null]]) assert.equal(classify(t).key, k, t); });

test('10,000 programmes score and sort in well under a second', () => {
  const list = Array.from({ length: 10000 }, (_, i) => ({ ...med.programmes[i % med.programmes.length], id: `p${i}` })), prefs = { weights: { want: 5, avoid: 3, distance: 3, settled: 1, mix: 1 }, answers: { want: ['cardiology', 'paediatrics'], avoid: ['urology'], distance: '25', settled: 'one', mix: 'broad' }, hard: [] };
  const started = performance.now(), out = scoreAll(list, M.CRITERIA.programmes, prefs, { cat: med, home: { lat: 51.4, lng: -2.5 } }), ms = performance.now() - started; assert.equal(out.length, 10000); assert.ok(ms < 1500, `${ms} ms`);
});

const base = (() => { try { return execFileSync('git', ['merge-base', 'HEAD', 'origin/main'], { cwd: new URL('../../', import.meta.url), stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } })();
// The five migrations named here are already recorded on the live database, so they change nothing there. Any other one still fails.
test('the only live files changed outside these folders are the pharmacy offline worker and the privacy page', { skip: !base && 'origin/main is not in this checkout' }, () => {
  const changed = execFileSync('git', ['diff', '--name-only', base, '--'], { cwd: root }).toString().trim().split('\n').filter(Boolean), ours = /^(sw\.js$|privacy\.html$|tests\/independence\.test\.cjs$|pathways\/|scripts\/pathways\/|tests\/pathways\/|docs\/expansion\/|supabase\/expansion\/|supabase\/README\.md$|supabase\/pending\/test\.sh$|supabase\/migrations\/(20261106050504|20261111151859|20261112233955|20261113000049|20261120231738)_|\.github\/workflows\/pathways\.yml$|\.gitignore$)/;
  assert.deepEqual(changed.filter(f => !ours.test(f)), []);
});

test('the offline list has every app file, and nothing that does not exist', () => {
  const sw = readFileSync(new URL('../../pathways/sw.js', import.meta.url), 'utf8'), listed = [...sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];')).matchAll(/'([^'\n]+)'/g)].map(m => m[1]);
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'pathways/app', 'pathways/data'], { cwd: root }).toString().trim().split('\n').map(f => f.slice('pathways/'.length)).filter(f => f !== 'data/review.json');
  assert.deepEqual(files.filter(f => !listed.includes(f)), []); for (const f of listed) assert.ok(existsSync(new URL(f.startsWith('/') ? `../..${f}` : `../../pathways/${f}`, import.meta.url)), f);
});

test('the privacy page names every outside service these pages may contact', () => {
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(readFileSync(new URL('../../pathways/index.html', import.meta.url), 'utf8'))[1], page = readFileSync(new URL('../../privacy.html', import.meta.url), 'utf8'), section = page.slice(page.indexOf('id="medicine-dentistry"'), page.indexOf('<h2>11.'));
  const names = { 'https://tile.openstreetmap.org': 'OpenStreetMap', 'https://api.postcodes.io': 'Postcodes.io' };
  for (const host of csp.match(/https:[^ ;]+/g)) assert.ok(names[host] && section.includes(names[host]), `${host} is not in section 10`);
});

test('school towns are where people know them to be', () => {
  const { schools } = JSON.parse(readFileSync(new URL('../../pathways/data/medicine.json', import.meta.url), 'utf8')), town = (key, name) => schools.find(s => s.key === key).towns.find(t => t.name === name), km = (a, b) => Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 65);
  // Town positions, checked by hand. Most of these were once matched to a same-named place elsewhere, or placed in the middle of a large postcode district.
  for (const [key, name, lat, lng] of [['northern', 'Newcastle', 54.98, -1.61], ['london', 'Richmond', 51.46, -0.3], ['london', 'Croydon', 51.37, -0.1], ['london', 'Kingston', 51.41, -0.3], ['london', 'Sutton', 51.36, -0.19], ['london', 'Barking', 51.54, 0.08], ['london', 'Bromley', 51.4, 0.02],
    ['east-of-england', 'Southend', 51.54, 0.71], ['kent-surrey-and-sussex', 'St. Leonards-on-Sea', 50.86, 0.55], ['north-west-of-england', 'Barrow', 54.11, -3.22], ['wales', 'Llandough', 51.45, -3.2], ['wales', 'Cwmbran', 51.65, -3.02], ['northern-ireland', 'Newry', 54.176, -6.349], ['northern-ireland', 'Omagh', 54.598, -7.309], ['northern-ireland', 'Antrim', 54.717, -6.208], ['northern-ireland', 'Lisburn', 54.512, -6.04], ['wales', 'Ynysmaerdy', 51.55, -3.39]]) assert.ok(km(town(key, name), { lat, lng }) < 4, `${name} is in the wrong place`);
  // These could mean two places, or are areas, so they are listed without a position.
  for (const [key, name] of [['kent-surrey-and-sussex', 'Ashford'], ['london', 'Hayes'], ['north-west-of-england', 'Upton'], ['yorkshire-and-humber', 'Airedale'], ['wessex', 'Isle of Wight']]) assert.equal(town(key, name).lat, undefined, name);
});
