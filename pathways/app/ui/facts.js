/* Facts to read, from unpublished releases: last year's scheme packs, and rent. Staging only. Each block names its year,
 * its source and how the source may be reused, and none of them is part of the match. */
import { html } from '../core/html.js?v=20261225143515-81b1cda715';
import { RENT_IS, money, regionRents, rentRange, townRents } from '../core/facts.js?v=20261225143515-81b1cda715';
import { mapLink } from '../core/platform.js?v=20261225143515-81b1cda715';
import { badge, out } from './parts.js?v=20261225143515-81b1cda715';

/** The credit line exactly as the release gives it. Without one, only what the release does say. */
const credit = (cat, id) => { const s = cat.sources[id]; if (!s) return ''; return html`<p class="source">${s.attribution || `Source: ${s.title}, ${s.publisher}. The licence for reusing this page has not been confirmed.`} ${s.url && out(s.url, 'Open the source')}</p>`; };
const head = text => html`<h2>${text} ${badge('staging')}</h2>`;

/** What last year's pack said about one dental scheme. */
export function packFacts(item, app) {
  if (!app.staging || item.fictional || !app.cat.schemeFacts.length) return ''; const f = item.facts;
  if (!f) return html`<section class="panel" data-staging>${head('Last year\u2019s scheme pack')}<p>We did not match a scheme pack to this scheme. That does not mean there is not one.</p></section>`;
  return html`<section class="panel pack" data-staging>${head(`From the ${f.year} scheme pack`)}<p><b>This is ${Number(f.year) === 2026 ? 'last year\u2019s' : `${f.year}`} information and may change.</b> It is here to read. It is not part of your match.</p>
    <dl class="facts"><div><dt>Usual study day</dt><dd>${f.studyDay || 'The pack does not say'}</dd></div><div><dt>How practices are allocated</dt><dd>${f.allocationMethod || 'The pack does not say'}</dd></div>
      <div><dt>Year of that process</dt><dd>${f.processYear ?? 'The pack does not say'}</dd></div>${Number.isFinite(f.statedPlaces) && html`<div><dt>Places the pack states</dt><dd>${f.statedPlaces}</dd></div>`}</dl>${credit(app.cat, f.src)}</section>`;
}

/** A town, and the area its figure is really for when that has another name. */
const where = r => r.area === r.town ? r.town : `${r.town} (the figure is for ${r.area})`;
const area = r => html`${r.area}${r.areaType && html`<span class="small">, ${r.areaType}</span>`}<br><span class="small">${r.month}${r.approximate ? '. Approximate: this area is much wider than the town' : r.wide ? '. This area is wider than the town' : ''}</span>`;
const cost = n => n ? money(n) : 'Not known';
const table = (first, name, rows, label) => html`<div class="scroll" tabindex="0" role="region" aria-label="${label}"><table class="rents"><thead><tr><th scope="col">${first}</th><th scope="col">Area the figure covers</th><th scope="col">One bedroom, a month</th><th scope="col">Two bedrooms, a month</th></tr></thead><tbody>${rows.map(r => html`<tr><th scope="row">${r[name]}</th>${r.known ? html`<td>${area(r)}</td><td>${cost(r.one)}</td><td>${cost(r.two)}</td>` : html`<td><span class="small">None: ${r.why}</span></td><td>Not known</td><td>Not known</td>`}</tr>`)}</tbody></table></div>`;

/** Rent in the towns a foundation school lists. */
export function schoolRent(item, app) {
  if (!app.staging || item.fictional) return ''; const rows = townRents(item, app.cat.areaFacts); if (!rows.length) return '';
  const known = rows.filter(r => r.known), range = rentRange(rows), match = app.cat.sources['ukfp-programme-match']?.url;
  return html`<section class="panel rent" data-staging>${head('Rent in the towns it lists')}
    ${range ? html`<p><b>One bedroom: ${money(range.low.one)} to ${money(range.high.one)} a month</b>, from ${where(range.low)} to ${where(range.high)}, in ${range.month}. ${range.towns} of the ${range.of} towns it lists have a figure for that month.</p>`
    : html`<p>${known.length ? `${known.length} of the ${rows.length} towns it lists ${known.length === 1 ? 'has' : 'have'} a figure. That is too little to give a range for the school.` : `Rent is not known for any of the ${rows.length} towns it lists.`}</p>`}
    <p>${RENT_IS}${known.some(r => r.approximate) && ' Some matches are approximate, because the area is much wider than the town.'} The school may place people in towns it does not list. This is not part of your match.</p>
    <details data-hold="rent-${item.id}"><summary>Rent for each town</summary>${table('Town', 'town', rows, 'Rent for each town')}</details>
    ${match && html`<p class="small">The UK Foundation Programme Office tells applicants with a placeholder post ${out(match, 'not to arrange housing yet')}.</p>`}${credit(app.cat, (known[0] || {}).src || 'ons-private-rents')}</section>`;
}
/** Rent across whole dental regions. It is on the list of schemes, about regions, and never on a scheme's own page. */
export function regionRent(app, regions) {
  if (!app.staging) return ''; const rows = regionRents(regions, app.cat.areaFacts); if (!rows.length) return '';
  return html`<details class="panel rent" data-staging data-hold="region-rent"><summary>Average rent across ${rows.length === 1 ? rows[0].region : 'each region'}</summary><div><p>${badge('staging')} <b>This is about regions, not schemes.</b> A region covers many towns, so this is too broad to choose a scheme by.</p><p>${RENT_IS} This is not part of your match.</p>
    ${table('Region', 'region', rows, 'Rent for each region')}${credit(app.cat, rows.find(r => r.known)?.src || 'ons-private-rents')}</div></details>`;
}

/** An ordinary link to a published place, which the phone app may open itself (ui/app.js). Never for a home, a made-up place or one somebody typed. */
export function mapsLink(app, place) {
  if (!app.staging || !place || place.fictional || place.precision === 'fictional') return ''; const url = mapLink(place); if (!url) return '';
  return html`<a class="maps-link" data-staging data-act="maps" data-lat="${place.lat}" data-lng="${place.lng}" data-name="${place.name}" href="${url}" target="_blank" rel="noopener noreferrer">Open in maps<span class="sr"> ${place.name} (opens in a new tab)</span></a>`;
}
