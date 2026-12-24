/* Joins the published releases, the locally held ones, and anything the person has loaded, for one profession. */
const index = rows => new Map(rows.map(r => [r.id, r]));

export function join(releases, profession) {
  const own = releases.filter(r => r.release.profession === profession), out = { profession, releases: [], sources: {} };
  for (const table of ['timeline', 'rules', 'schools', 'groups', 'programmes', 'sites', 'pathways', 'schemes', 'practices', 'schemePractices']) out[table] = [];
  for (const r of own) {
    out.releases.push(r.release); Object.assign(out.sources, r.sources);
    for (const table of Object.keys(out)) if (Array.isArray(r[table]) && table !== 'releases') for (const row of r[table]) out[table].push(Object.assign(row, { release: r.release.id, fictional: r.release.dataStatus === 'fictional', dataStatus: r.release.dataStatus }));
  }
  out.byId = new Map(['schools', 'groups', 'programmes', 'sites', 'pathways', 'schemes', 'practices'].flatMap(t => [...index(out[t])]));
  return out;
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
