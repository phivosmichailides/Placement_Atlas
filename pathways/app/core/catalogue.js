/* Joins the published releases, the locally held ones, the staging ones, and anything the person has loaded, for one profession. */
const index = rows => new Map(rows.map(r => [r.id, r]));
const TABLES = ['timeline', 'rules', 'schools', 'groups', 'programmes', 'sites', 'pathways', 'schemes', 'practices', 'schemePractices', 'schemeFacts', 'areaFacts'];
const WITH_IDS = ['schools', 'groups', 'programmes', 'sites', 'pathways', 'schemes', 'practices'];
/** What a scheme's own pages say, beside what the list of schemes says. */
const FACTS = ['year', 'studyDay', 'statedPlaces', 'allocationMethod', 'processYear', 'src'];

export function join(releases, profession) {
  const own = releases.filter(r => r.release.profession === profession), out = { profession, releases: [], sources: {} };
  for (const table of TABLES) out[table] = [];
  // Published rows go first. A staging row with the same id is left out: staging adds to what is published, and never changes it.
  for (const r of [...own.filter(r => !r.release.staging), ...own.filter(r => r.release.staging)]) {
    const staging = r.release.staging === true;
    out.releases.push(r.release);
    for (const [id, source] of Object.entries(r.sources || {})) if (!staging) out.sources[id] = source; else if (!out.sources[id]) out.sources[id] = { ...source, staging };
    for (const table of TABLES) if (Array.isArray(r[table])) {
      const known = staging && new Set(out[table].map(row => row.id).filter(Boolean));
      for (const row of r[table]) if (!known || !known.has(row.id)) out[table].push(Object.assign(row, { release: r.release.id, fictional: r.release.dataStatus === 'fictional', dataStatus: r.release.dataStatus, ...(staging && { staging }) }));
    }
  }
  if (out.schemeFacts.length) out.schemes = withFacts(out.schemes, out.schemeFacts);
  out.byId = new Map(WITH_IDS.flatMap(t => [...index(out[t])]));
  return out;
}
/** Put each scheme's newest facts under `facts`. The scheme is copied, so its own fields, and the release it came from, stay as they were. */
function withFacts(schemes, rows) {
  const newest = new Map();
  for (const f of rows) if (!(Number(newest.get(f.schemeId)?.year) >= Number(f.year))) newest.set(f.schemeId, f);
  return schemes.map(s => { const f = newest.get(s.id); return !f || 'facts' in s ? s : { ...s, facts: Object.fromEntries(FACTS.filter(k => f[k] !== undefined && f[k] !== null).map(k => [k, f[k]])) }; });
}

/* The data is asked for with this file's own version, so a new release is never answered with saved data from an old one. */
const VERSION = new URL(import.meta.url).search;

export async function load(profession, { base = 'data/', held = false, fetcher = fetch } = {}) {
  const json = async path => { const r = await fetcher(path); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json(); };
  const read = async (folder, version = '') => Promise.all((await json(`${folder}index.json${version}`)).releases.filter(r => r.profession === profession).map(r => json(folder + r.file + version)));
  const main = await read(base, VERSION);
  let local = [];
  if (held) try { local = await read(`${base}held/`); } catch { /* not built on this machine */ }
  return [...main, ...local];
}

/* Staging ------------------------------------------------------------------------------------------------------- */
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v), text = v => typeof v === 'string' && v !== '', texts = v => Array.isArray(v) && v.every(text), date = v => v === undefined || v === null || /^\d{4}-\d\d-\d\d(T\d\d:\d\d)?$/.test(v);
/** A position is whole or not there. Half of one, or one in words, would break the map for everything else on it. */
const placed = r => (r.lat ?? null) === null && (r.lng ?? null) === null || Number.isFinite(r.lat) && Number.isFinite(r.lng) && Math.abs(r.lat) <= 90 && Math.abs(r.lng) <= 180;
/* The fields the pages read without asking whether they are there. A row without them would break a page, so its release is not used. */
const NEEDS = {
  timeline: r => text(r.id) && text(r.title) && (text(r.start) || text(r.end)) && date(r.start) && date(r.end) && (r.appliesTo === undefined || texts(r.appliesTo)), rules: r => text(r.id) && text(r.text),
  schools: r => text(r.id) && text(r.name) && texts(r.stages) && texts(r.medicalSchools) && Array.isArray(r.towns) && r.towns.every(t => isObject(t) && text(t.name) && placed(t)), groups: r => text(r.id) && text(r.name) && text(r.schoolId) && Number.isFinite(r.programmeCount),
  programmes: r => text(r.id) && text(r.kind) && (text(r.name) || text(r.code)) && Array.isArray(r.posts) && r.posts.every(isObject), sites: r => text(r.id) && text(r.name) && placed(r), pathways: r => text(r.id),
  schemes: r => text(r.id) && text(r.name) && text(r.region) && text(r.regionKey) && text(r.kind) && text(r.kindLabel) && isObject(r.history) && Object.values(r.history).every(y => isObject(y) && Number.isFinite(y.accepted) && (y.last === undefined || (Number.isFinite(y.last) && Number.isFinite(y.median)))), practices: r => text(r.id) && text(r.name) && texts(r.facilities) && texts(r.topics) && placed(r),
  schemePractices: r => text(r.schemeId) && text(r.practiceId), schemeFacts: r => text(r.schemeId) && Number(r.year) > 0, areaFacts: r => text(r.id) && ['school', 'region'].includes(r.subject) && text(r.key) && text(r.areaName)
};
const wrong = (r, profession) => {
  if (!isObject(r) || !isObject(r.release) || !text(r.release.id) || !text(r.release.title) || !text(r.release.dataStatus)) return 'it is not a release';
  if (r.release.profession !== profession) return `it is not for ${profession}`;
  if (!isObject(r.sources) || !Object.values(r.sources).every(s => isObject(s) && text(s.title))) return 'its sources cannot be read';
  const table = TABLES.find(t => r[t] !== undefined && (!Array.isArray(r[t]) || !r[t].every(row => isObject(row) && NEEDS[t](row))));
  return table ? `${table} has a row that cannot be read` : null;
};
/** Unpublished releases, for the staging level only. Asked for afresh each time, so a correction arrives at once.
 * Whatever is wrong with them, the published pages carry on: the release is left out and the problem is named. Never throws. */
export async function loadStaging(profession, { base = 'staging/', fetcher = fetch, wait = 8000 } = {}) {
  const problems = [], releases = [];
  const json = async path => { const r = await fetcher(path, { cache: 'no-cache', signal: AbortSignal.timeout?.(wait) }); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.json(); };
  try {
    const list = (await json(`${base}index.json`))?.releases; if (!Array.isArray(list)) throw new Error('its list cannot be read');
    await Promise.all(list.filter(r => r?.profession === profession).map(async ({ file }, at) => {
      try {
        if (!/^[\w-][\w.-]*\.json$/.test(file)) throw new Error('its name cannot be used');
        const release = await json(base + file), bad = wrong(release, profession); if (bad) throw new Error(bad);
        release.release.staging = true; releases[at] = release;
      } catch (error) { problems.push(`${file}: ${error.message}`); }
    }));
  } catch (error) { problems.push(`staging: ${error.message}`); }
  return { releases: releases.filter(Boolean), problems };
}
