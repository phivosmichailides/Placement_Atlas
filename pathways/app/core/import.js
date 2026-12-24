/* Turn a spreadsheet the person exported from Oriel, or was sent by their school, into programmes.
 * Oriel's layout for 2027 is not public yet, so nothing is assumed: columns are guessed, then shown for the person to
 * confirm. Columns that are not used are kept with each row. Nothing is uploaded. */
import { classify } from './specialty.js?v=20261224182537-e0b4fd0d6a';

const NAMES = {
  code: ['programme code', 'programme number', 'programme ref', 'programme reference', 'preference code', 'reference', 'code', 'preference', 'programme id', 'post reference'],
  title: ['programme title', 'programme name', 'programme description', 'title', 'description', 'programme'],
  group: ['group name', 'group', 'sub group', 'subgroup', 'programme group'],
  school: ['foundation school', 'school', 'deanery', 'region'],
  places: ['places available', 'available places', 'places', 'number of places', 'number of posts', 'vacancies', 'number of vacancies', 'posts available'],
  employer1: ['f1 employer trust', 'f1 employer', 'f1 trust', 'fy1 employer', 'fy1 trust', 'employer', 'trust'],
  employer2: ['f2 employer trust', 'f2 employer', 'f2 trust', 'fy2 employer', 'fy2 trust']
};
const LIMIT = 20000;
const plain = text => String(text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** "F1 Placement 2 Site" -> {year 1, order 2, what 'site'}. Repeated plain "Placement 1" headings are F1 first, then F2. */
function slot(header, seen) {
  const h = plain(header);
  if (!/placement|rotation|\bpost\b|speciality|specialty|job/.test(h) || /employer|start|end date|programme|places|vacanc|number of/.test(h)) return null;
  const year = /\b(f1|fy1|year 1|foundation year 1)\b/.exec(h) ? 1 : /\b(f2|fy2|year 2|foundation year 2)\b/.exec(h) ? 2 : null;
  const rest = h.replace(/\b(fy?[12]|(foundation )?year [12])\b/g, ' '), order = Number(/\b([1-6])\b/.exec(rest)?.[1]);
  if (!order) return null;
  const what = /\b(site|location|hospital|base)\b/.test(rest) ? 'site' : 'specialty';
  if (year) return { year, order, what };
  const key = `${what}:${order}`; seen[key] = (seen[key] || 0) + 1;
  if (order > 3) return { year: 2, order: order - 3, what };
  return { year: seen[key], order, what };
}

export function guessColumns(header) {
  const fields = {}, taken = new Set(), seen = {};
  const posts = header.map((h, i) => { const s = slot(h, seen); if (s && s.year <= 2) { taken.add(i); return { ...s, column: i }; } return null; }).filter(Boolean);
  for (const [field, names] of Object.entries(NAMES)) {
    for (const name of names) {
      const at = header.findIndex((h, i) => !taken.has(i) && plain(h) === name);
      if (at >= 0) { fields[field] = at; taken.add(at); break; }
    }
  }
  // Some lists put the code under "Preference" or "Programme" and the row number in the other one.
  return { fields, posts, unused: header.map((h, i) => i).filter(i => !taken.has(i) && plain(header[i])) };
}

/** The header is the row near the top that maps the most columns. */
export function findHeader(rows) {
  let best = { row: -1, score: 0 };
  rows.slice(0, 30).forEach((r, i) => { const g = guessColumns(r), score = g.posts.length * 2 + Object.keys(g.fields).length * 1.5; if (score > best.score) best = { row: i, score }; });
  return best.score >= 3 ? best.row : -1;
}

export function readTable(rows, { headerRow = findHeader(rows), columns } = {}) {
  if (headerRow < 0) throw new Error('No row of column headings was found. The file needs headings such as Programme code, Group and Placement 1.');
  const header = rows[headerRow], map = columns || guessColumns(header), programmes = [], issues = [], codes = new Map();
  if (map.fields.code === undefined && map.fields.title === undefined) throw new Error('No column looks like a programme code or title. Choose one below to continue.');
  const body = rows.slice(headerRow + 1);
  if (body.length > LIMIT) throw new Error(`This file has more than ${LIMIT.toLocaleString('en-GB')} rows. Export one foundation school at a time.`);
  const at = (row, i) => i === undefined ? '' : String(row[i] ?? '').replace(/\s+/g, ' ').trim();
  body.forEach((row, n) => {
    const line = headerRow + n + 2, code = at(row, map.fields.code ?? map.fields.title);
    if (!row.some(c => String(c ?? '').trim())) return;
    if (!code) { issues.push({ line, kind: 'skipped', text: 'No programme code, so the row was left out.' }); return; }
    if (header.every((h, i) => plain(h) === plain(row[i] ?? ''))) return; // a repeated heading row
    const posts = [];
    for (const p of map.posts.filter(p => p.what === 'specialty')) {
      const text = at(row, p.column), site = map.posts.find(s => s.what === 'site' && s.year === p.year && s.order === p.order);
      const employer = at(row, map.fields[p.year === 2 && map.fields.employer2 !== undefined ? 'employer2' : 'employer1']), place = site ? at(row, site.column) : '';
      if (!text && !place) { posts.push({ year: p.year, order: p.order, specialty: null, title: null, employer: employer || null, siteId: null, siteBasis: 'unknown' }); continue; }
      const { key, also } = classify(text);
      if (text && !key) issues.push({ line, kind: 'unrecognised', text: `“${text}” is not a specialty we recognise. It is shown as written.` });
      posts.push({ year: p.year, order: p.order, specialty: key, ...(also.length && { also }), title: text || null, employer: employer || null, siteId: null, siteName: place || null, siteBasis: place ? 'stated' : 'unknown' });
    }
    posts.sort((a, b) => a.year - b.year || a.order - b.order);
    const extra = Object.fromEntries(map.unused.map(i => [String(header[i]).trim(), at(row, i)]).filter(([, v]) => v));
    const record = { code, title: at(row, map.fields.title), group: at(row, map.fields.group), school: at(row, map.fields.school), ...(/^\d+$/.test(at(row, map.fields.places)) && { places: Number(at(row, map.fields.places)) }), posts, extra };
    const twin = codes.get(code);
    if (twin) {
      const same = facts(twin) === facts(record);
      issues.push({ line, kind: same ? 'duplicate' : 'conflict', text: same ? `${code} appears twice with the same details. One copy was kept.` : `${code} appears twice with different details. The first was kept. Check it in Oriel.` });
      return;
    }
    codes.set(code, record); programmes.push(record);
  });
  if (!programmes.length) throw new Error('No programmes were found under the headings.');
  return { headerRow, header, columns: map, programmes, issues };
}

/** Two copies of a row are the same if everything but the person's own rank or the row number agrees. */
const facts = r => JSON.stringify({ ...r, extra: Object.entries(r.extra).filter(([k]) => !/^(my )?(preference|rank|ranking|order|row|no|number)( number| no)?$/.test(plain(k))) });
const slug = t => plain(t).replace(/ /g, '-') || 'all';
/** Make a release that the rest of the app can use like any other. */
/** Ids are made from the cycle, the school and the code, so loading a newer copy of the same list keeps the person's
 *  ranking. Codes are reused from year to year for different jobs, so the cycle has to be part of it. */
export function toRelease(table, { fileName, cycle, loadedAt, schoolId = null, knownSites = [] }) {
  const base = importKey(table, { fileName, cycle, schoolId }), schools = new Map(), groups = new Map(), sites = new Map(), counts = new Map(), known = new Map(knownSites.map(s => [plain(s.name), s]));
  const programmes = table.programmes.map(p => {
    const sKey = schoolId || `${base}:school:${slug(p.school)}`, gKey = `${sKey}:g:${slug(p.group)}`;
    if (!schoolId && !schools.has(sKey)) schools.set(sKey, { id: sKey, key: slug(p.school), name: p.school || fileName, nation: null, stages: ['group', 'programme'], towns: [], medicalSchools: [], firstPreferences: {}, src: 'import' });
    if (!groups.has(gKey)) groups.set(gKey, { id: gKey, schoolId: sKey, name: p.group || 'All programmes', area: '', src: 'import' });
    counts.set(gKey, (counts.get(gKey) || 0) + 1);
    const posts = p.posts.map(({ siteName, ...x }) => { if (!siteName) return x; const sid = `${base}:site:${slug(siteName)}`; if (!sites.has(sid)) { const k = known.get(plain(siteName)); sites.set(sid, { id: sid, name: siteName, ...(k?.lat && { lat: k.lat, lng: k.lng }), precision: k?.lat ? 'postcode' : 'unmapped', src: 'import' }); } return { ...x, siteId: sid }; });
    return { id: `${base}:${p.code}`, code: p.code, ...(p.title && p.title !== p.code && { name: p.title }), schoolId: sKey, groupId: gKey, kind: 'Standard', ...(p.places !== undefined && { places: p.places }), posts, extra: p.extra, src: 'import' };
  });
  return { schemaVersion: 1, release: { id: base, profession: 'medicine', pathway: 'ukfp', cycle, title: fileName, dataStatus: 'yours', scope: `Loaded by you on this device${loadedAt ? ` on ${loadedAt.slice(0, 10)}` : ''}. Not checked by Placement Atlas.` },
    sources: { import: { title: fileName, publisher: 'Your own file', url: null, cycle, retrieved: loadedAt?.slice(0, 10) || null } }, timeline: [], rules: [],
    schools: [...schools.values()], groups: [...groups.values()].map(g => ({ ...g, programmeCount: counts.get(g.id) })), sites: [...sites.values()], programmes };
}

export function importKey(table, { fileName = '', cycle, schoolId = null }) {
  const names = [...new Set(table.programmes.map(p => slug(p.school)).filter(s => s !== 'all'))];
  return `med:import:${cycle}:${schoolId ? schoolId.split(':').at(-1) : names.length === 1 ? names[0] : names.length ? 'several-schools' : slug(fileName.replace(/\.\w+$/, '').replace(/[\s_-]*\(?\d*\)?$/, ''))}`;
}
/** What is different between two copies of the same list, in terms a person can check. */
export function compareImports(before, after) {
  const old = new Map(before.programmes.map(p => [p.id, p])), now = new Map(after.programmes.map(p => [p.id, p])), key = p => JSON.stringify([p.name, p.places, p.groupId, p.posts.map(x => [x.year, x.order, x.title, x.employer, x.siteId])]);
  return { added: after.programmes.filter(p => !old.has(p.id)), removed: before.programmes.filter(p => !now.has(p.id)), changed: after.programmes.filter(p => old.has(p.id) && key(old.get(p.id)) !== key(p)) };
}
