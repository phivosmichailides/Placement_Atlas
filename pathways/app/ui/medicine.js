import { html } from '../core/html.js?v=20261225134852-00a8442b34';
import * as M from '../professions/medicine.js?v=20261225134852-00a8442b34';
import { miles, roundMiles } from '../core/geo.js?v=20261225134852-00a8442b34';
import { caveats, whyHere } from './explain.js?v=20261225134852-00a8442b34';
import { mapsLink, schoolRent } from './facts.js?v=20261225134852-00a8442b34';
import { badge, barRow, chip, empty, eyebrow, match, out, plural, reasons, source, stagingMark } from './parts.js?v=20261225134852-00a8442b34';

const YES = { yes: 'Yes', no: 'No', varies: 'Depends on the programme', 'see-page': 'See the school page', unknown: 'See the school page' };
const LINKS = { programme: 'Kept to programme', group: 'Kept to group', school: 'Kept to school only', none: 'Not kept past the school stage', unknown: 'See the school page' };
const latest = s => { const y = Object.keys(s.firstPreferences || {}).sort().at(-1); return y ? { year: y, ...main(s.firstPreferences[y]) } : null; };
/* From 2026 some applicants wait on a reserve list. The main allocation leaves them out, as earlier years had no such list. */
const main = y => ({ ...y, ...y.primary });
export const demandText = f => !f?.ratio ? 'Not published' : f.ratio >= 1.05 ? `${Math.round(f.ratio * 10)} first choices for every 10 places` : f.ratio <= 0.95 ? `${Math.round(f.ratio * 10)} first choices for every 10 places` : 'About one first choice for every place';

export function posts(programme, app, { compact = false } = {}) {
  return [1, 2].map(year => { const list = programme.posts.filter(p => p.year === year); return list.length > 0 && html`<div class="year"><h3>F${year}</h3><ol class="posts n${list.length}">${list.map(p => { const site = p.siteId && app.cat.byId.get(p.siteId);
    return html`<li><b>${p.specialty ? M.specialtyName(p.specialty) : p.title || 'Not published'}</b>${p.also?.length ? html`<span>with ${p.also.map(M.specialtyName).join(', ')}</span>` : ''}
      <span class="small">${site ? site.name : 'Hospital not stated'}${site && p.siteBasis === 'employer' && !compact ? ' (trust main site)' : ''}</span></li>`; })}</ol></div>`; });
}

export function card(kind, item, result, app) {
  const s = app.view;
  if (kind === 'schools') {
    const f = latest(item);
    return { eyebrow: item.nation || 'Your file', title: item.name, href: `#/medicine/school/${encodeURIComponent(item.id)}`,
      chips: [item.sameLocation === 'yes' ? 'Both years in one place' : item.sameLocation === 'no' ? 'You may move between years' : 'Some programmes move', item.f2Abroad === 'yes' && 'F2 abroad allowed', f?.programmes && plural(f.programmes, 'place') + ` in ${f.year}`],
      body: html`<dl class="facts two"><div><dt>Demand in ${f?.year}</dt><dd>${demandText(f)}</dd></div><div><dt>Linked applicants</dt><dd>${LINKS[item.linksKeptTo]}</dd></div></dl>` };
  }
  if (kind === 'groups') return { eyebrow: app.cat.byId.get(item.schoolId)?.name || '', title: item.name, href: `#/medicine/explore?kind=programmes&group=${encodeURIComponent(item.id)}`, hrefText: 'See its programmes',
    chips: [plural(item.programmeCount, 'programme')], body: item.area && html`<p>${item.area}</p>` };
  const t = M.travel(item, app.cat, s.home), group = app.cat.byId.get(item.groupId);
  return { eyebrow: [app.cat.byId.get(item.schoolId)?.name, group?.name].filter(Boolean).join(' · '), title: M.title(item), sub: item.name ? item.code : null, href: `#/medicine/programme/${encodeURIComponent(item.id)}`,
    chips: [item.kind !== 'Standard' && item.kind, item.places === 0 ? 'No places left' : item.places > 1 && plural(item.places, 'place'), t.sites && plural(t.sites, 'named site'), s.home && t.furthest != null && `Furthest ${roundMiles(t.furthest)} miles`, t.noSite > 0 && `${t.noSite} with no hospital stated`],
    body: posts(item, app, { compact: true }) };
}

export function programme(item, app) {
  const { cat, view } = app, e = M.exposure(item), t = M.travel(item, cat, view.home), result = app.score('programmes', item), group = cat.byId.get(item.groupId), school = cat.byId.get(item.schoolId);
  const sites = [...new Map(t.legs.filter(l => l.site).map(l => [l.site.id, l.site])).values()];
  return html`<nav class="crumbs" aria-label="Breadcrumb"><a href="#/medicine/explore?kind=programmes">Programmes</a> / ${group?.name}</nav>
  <header class="page-head"><div>${eyebrow([school?.name, group?.name].filter(Boolean).join(' · '))}<h1 tabindex="-1">${M.title(item)}</h1><p>${badge(item.dataStatus)} ${stagingMark(item)}${item.kind !== 'Standard' ? chip(item.kind) : ''}</p></div>${app.actions('programmes', item, { share: true })}</header>
  <section class="panel"><h2>Your two years</h2>${posts(item, app)}<p class="small">${item.posts.length > 6 ? 'This programme lists six F2 placements. How they are arranged is not explained in the list, so ask the school.' : 'Shown in the order the list gives them.'} A “trust main site” is where the trust is based. The list does not name the hospital for that placement.</p></section>
  <div class="flow">
    <section class="panel"><h2>What you would spend time on</h2><ul class="bars">${e.rows.map(r => barRow(r.area, r.count, e.total, `${r.count} of ${e.total}`))}${e.unknown > 0 && barRow('Not published', e.unknown, e.total, `${e.unknown} of ${e.total}`)}</ul><p class="small">Counts placements. It says nothing about how good the training is.</p></section>
    <section class="panel"><h2>How it fits you</h2>${match(result, { full: true, to: app.prefsLink('programmes') })}${reasons(result)}${result.state !== 'not-personalised' && caveats(app)}${whyHere(app, 'programmes', item)}</section>
    <section class="panel"><h2>Travel${view.home ? ` from ${view.home.label}` : ''}</h2>
      ${view.home ? html`<table><thead><tr><th scope="col">Placement</th><th scope="col">Where</th><th scope="col">Straight line</th></tr></thead><tbody>${t.legs.map(l => html`<tr><th scope="row">F${l.post.year}, ${l.post.order}</th><td>${l.site?.name || 'Not stated'}</td><td>${l.miles == null ? 'Not known' : `${roundMiles(l.miles)} miles`}</td></tr>`)}</tbody></table>
        <p>${t.furthest == null ? 'No placement here has a mapped location.' : t.furthest <= 25 ? 'The mapped placements are close enough that commuting may work. Check real journey times first.' : t.furthest <= 60 ? 'Some mapped placements are a long daily journey. Check real journey times, and think about living nearer.' : 'At least one mapped placement is too far for most people to travel to daily. Plan for a move.'}</p>` : html`<p>Add your postcode to see distances.</p><a class="btn" href="#/medicine/preferences?kind=programmes">Add postcode</a>`}
      <p class="small">Straight-line miles. Journeys by road or rail are longer.</p></section>
    <section class="panel"><h2>Where</h2>${!item.fictional && sites.some(x => x.lat) ? html`<div class="map" data-map></div>` : html`<p>${item.fictional ? 'Sample hospitals are not real, so there is no map.' : 'None of the named sites is mapped.'}</p>`}
      <ul class="plain">${sites.map(x => html`<li>${x.name}${x.postcode ? ` · ${x.postcode}` : ''}${!x.lat ? ' · address not in the sources we hold' : x.postcode ? html` · ${out(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(x.postcode)}`, 'Directions')}` : ''}${mapsLink(app, x)}</li>`)}</ul></section>
  </div>
  <section class="panel"><h2>What we do not know</h2><p>On-call pattern, pay banding, supervisors, accommodation and exact dates are not in the published list. Ask the foundation school or the trust.</p>
    ${item.extra && Object.keys(item.extra).length > 0 && html`<h3>Other columns in your file</h3><dl class="facts">${Object.entries(item.extra).map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>`}${source(cat, item)}</section>`;
}
export const programmeMap = (item, app) => {
  const by = new Map();
  for (const l of M.travel(item, app.cat, app.view.home).legs) if (l.site?.lat && l.site.precision !== 'fictional') by.set(l.site.id, { ...l.site, count: (by.get(l.site.id)?.count || 0) + 1 });
  return [...by.values()].map(s => ({ ...s, size: s.count, note: plural(s.count, 'placement') }));
};

/** The newest year in words. A figure that is missing says nothing about how popular a school was. */
export const lastYear = (year, { ratio }) => !Number.isFinite(ratio) ? `The figure for ${year} is not published.` : `In ${year}, ${ratio > 1 ? 'more people put it first than it had places' : ratio === 1 ? 'it had about as many first choices as places' : 'it had more places than first choices'}.`;
export function school(item, app) {
  const { cat, view } = app, all = Object.entries(item.firstPreferences || {}), years = all.map(([y, d]) => [y, main(d)]), result = app.score('schools', item), max = Math.max(1.2, ...years.map(([, y]) => y.ratio || 0));
  const near = item.towns.map(t => ({ ...t, m: miles(view.home, t) }));
  const groups = cat.groups.filter(g => g.schoolId === item.id), mapped = schoolMap(item).length;
  return html`<nav class="crumbs" aria-label="Breadcrumb"><a href="#/medicine/explore?kind=schools">Foundation schools</a> / ${item.name}</nav>
  <header class="page-head"><div>${eyebrow(item.nation)}<h1 tabindex="-1">${item.name}</h1><p>${badge(item.dataStatus)}${stagingMark(item)}</p></div>${app.actions('schools', item, { share: true })}</header>
  <div class="flow">
    <section class="panel"><h2>At a glance</h2><dl class="facts">
      <div><dt>Both years in one place?</dt><dd>${YES[item.sameLocation]}</dd></div>
      <div><dt>Do you know F1 and F2 when matched?</dt><dd>${item.bothYearsKnown === 'no' ? 'Not for every programme' : YES[item.bothYearsKnown]}</dd></div>
      <div><dt>Linked applicants</dt><dd>${LINKS[item.linksKeptTo]}</dd></div>
      <div><dt>F2 abroad</dt><dd>${YES[item.f2Abroad]}</dd></div>
      <div><dt>Foundation Priority Programmes</dt><dd>${YES[item.priorityProgrammes]}</dd></div>
      <div><dt>What you rank next</dt><dd>${item.stages.includes('group') ? 'Groups, then programmes' : 'Programmes, in one step'}</dd></div>
      <div><dt>Linked medical schools</dt><dd>${item.medicalSchools.join(', ') || 'Not listed'}</dd></div></dl>${source(cat, item)}</section>
    <section class="panel"><h2>How many people put it first</h2>
      <ul class="bars mark" style="--mark:${1 / max * 100}%">${years.map(([y, d]) => barRow(y, d.ratio || 0, max, d.ratio ? d.ratio.toFixed(2) : 'n/a'))}</ul>
      <p>First choices for each place. The line marks one each. ${years.length > 0 && lastYear(...years.at(-1))}</p>
      <p class="small">This describes past years. It is not your chance of getting in, which depends on a random rank and on what others choose. For 2026 this counts the main allocation only. People on the reserve list are in the figures below.</p>
      <details><summary>Figures</summary><table><thead><tr><th scope="col">Year</th><th scope="col">Places</th><th scope="col">First choices</th><th scope="col">Per place</th></tr></thead><tbody>${all.flatMap(([y, d]) => d.primary ? [[`${y}, main allocation`, main(d)], [`${y}, with reserve list`, d]] : [[y, d]]).map(([y, d]) => html`<tr><th scope="row">${y}</th><td>${d.programmes?.toLocaleString('en-GB')}</td><td>${d.firstChoices?.toLocaleString('en-GB')}</td><td>${d.ratio?.toFixed(2)}</td></tr>`)}</tbody></table></details></section>
    <section class="panel"><h2>Where it covers</h2>${mapped > 0 && html`<div class="map" data-map></div>`}<ul class="chips">${near.map(t => html`<li>${chip(t.m != null ? `${t.name}, ${roundMiles(t.m)} mi` : t.name)}</li>`)}</ul><p class="small">Places the school lists. The school says the list is not complete. ${mapped ? 'Points are towns, not hospitals.' : 'We could not place these on a map, because they are areas or cover more than one town.'}${mapped > 0 && mapped < near.length && ' Places that are areas, or that we could not place for certain, are not on the map.'}</p>${app.staging && mapped > 0 && html`<details data-staging data-hold="towns-${item.id}"><summary>Open a town in maps</summary><ul class="plain maps">${schoolMap(item).map(t => html`<li>${t.name} ${mapsLink(app, t)}</li>`)}</ul></details>`}</section>
    <section class="panel"><h2>How it fits you</h2>${match(result, { full: true, to: app.prefsLink('schools') })}${reasons(result)}${result.state !== 'not-personalised' && caveats(app)}${whyHere(app, 'schools', item)}</section>
  </div>
  ${schoolRent(item, app)}
  <section class="panel"><h2>Groups and programmes</h2>${groups.length ? html`<ul class="plain">${groups.map(g => html`<li><a href="#/medicine/explore?kind=programmes&group=${encodeURIComponent(g.id)}">${g.name}</a> · ${plural(g.programmeCount, 'programme')}</li>`)}</ul>` : html`<p>We do not hold this school's list. It opens in Oriel to people allocated there. If you have the spreadsheet, <a href="#/medicine/import">load it here</a>. The ${out(item.url, 'school page')} links to its own site.</p>`}</section>`;
}
export const schoolMap = item => item.towns.filter(t => t.lat);

const row = (label, items, cell) => html`<tr><th scope="row">${label}</th>${items.map(i => html`<td>${cell(i)}</td>`)}</tr>`;
export function compareRows(kind, items, app) {
  const score = i => match(app.score(kind, i), { to: app.prefsLink(kind) });
  if (kind === 'schools') return html`${row('Your match', items, i => score(i))}${row('Nation', items, i => i.nation)}${row('Both years in one place', items, i => YES[i.sameLocation])}${row('Linked applicants', items, i => LINKS[i.linksKeptTo])}${row('F2 abroad', items, i => YES[i.f2Abroad])}
    ${row('Places', items, i => latest(i)?.programmes ? `${latest(i).programmes.toLocaleString('en-GB')} (${latest(i).year})` : 'Not published')}${row('Demand', items, i => `${demandText(latest(i))}${latest(i)?.ratio ? ` (${latest(i).year})` : ''}`)}${row('Towns', items, i => i.towns.slice(0, 8).map(t => t.name).join(', ') + (i.towns.length > 8 ? ` and ${i.towns.length - 8} more` : ''))}`;
  if (kind === 'groups') return html`${row('School', items, i => app.cat.byId.get(i.schoolId)?.name)}${row('Programmes', items, i => i.programmeCount)}${row('Area', items, i => i.area || 'Not stated')}`;
  return html`${row('Your match', items, i => score(i))}${row('Group', items, i => app.cat.byId.get(i.groupId)?.name)}
    ${[1, 2].flatMap(y => [1, 2, 3].map(o => row(`F${y}, placement ${o}`, items, i => { const p = i.posts.find(x => x.year === y && x.order === o); return p?.specialty ? M.specialtyName(p.specialty) : p?.title || 'Not published'; })))}
    ${row('Named sites', items, i => [...new Set(i.posts.map(p => app.cat.byId.get(p.siteId)?.name).filter(Boolean))].join(', ') || 'None stated')}
    ${row('Furthest from home', items, i => { const t = M.travel(i, app.cat, app.view.home); return !app.view.home ? 'Add your postcode' : t.furthest == null ? 'Not known' : `${roundMiles(t.furthest)} miles (${t.known} of ${t.total} known)`; })}`;
}
export const exportRow = (kind, i, app) => kind === 'programmes'
  ? { School: app.cat.byId.get(i.schoolId)?.name, Group: app.cat.byId.get(i.groupId)?.name, Code: i.code, Title: i.name || '', ...Object.fromEntries([1, 2].flatMap(y => [1, 2, 3].map(o => { const p = i.posts.find(x => x.year === y && x.order === o); return [`F${y} placement ${o}`, p?.title || 'Not published']; }))) }
  : { Name: i.name, ...(kind === 'schools' ? { Nation: i.nation } : { School: app.cat.byId.get(i.schoolId)?.name }) };
/** A file loaded before the school was chosen, and not marked with one, belongs to no school we know. */
const loose = app => app.view.schoolId && app.cat.programmes.some(x => x.src === 'import' && app.cat.byId.get(x.schoolId)?.src === 'import');
const DEMO = 'You can practise with a made-up set now, or load a spreadsheet you already have.';
export const nothingYet = (kind, app) => loose(app) ? empty('Your file is not linked to this school', 'You loaded a file without saying which foundation school it is for. Load it again and choose the school.', html`<p><a class="btn primary" href="#/medicine/import">Load a file</a></p>`) : empty(kind === 'groups' ? 'We do not hold any groups yet' : 'We do not hold any programmes yet',
  kind === 'groups' ? `Oriel shows groups once you have a foundation school. You rank them from midday on 25 February to midday on 10 March 2027. Northern Ireland has no groups. ${DEMO}`
    : M.usesGroups(app.cat.byId.get(app.view.schoolId)) ? `Oriel shows programmes once you are matched to a group. In England, Scotland and Wales that is 18 March 2027. In Northern Ireland you rank them from 25 February. ${DEMO}`
      : `In Northern Ireland you rank programmes from midday on 25 February to midday on 31 March 2027. There is no group step. ${DEMO}`,
  html`<p class="row"><button class="btn primary" data-act="sample">Try it with sample data</button><a class="btn" href="#/medicine/import">Load a file</a></p>`);
