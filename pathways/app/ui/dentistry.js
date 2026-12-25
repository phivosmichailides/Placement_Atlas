import { html } from '../core/html.js?v=20261225134852-00a8442b34';
import * as D from '../professions/dentistry.js?v=20261225134852-00a8442b34';
import { miles, roundMiles } from '../core/geo.js?v=20261225134852-00a8442b34';
import { caveats, whyHere } from './explain.js?v=20261225134852-00a8442b34';
import { mapsLink, packFacts } from './facts.js?v=20261225134852-00a8442b34';
import { badge, chip, empty, eyebrow, match, onlyStaging, out, plural, reasons, source, stagingMark } from './parts.js?v=20261225134852-00a8442b34';

export const steps = active => html`<ol class="two-step" aria-label="How a DFT place is decided"><li class="${active === 'scheme' ? 'on' : ''}"><b>1. Scheme</b><span>National. Decided by SJT rank and your order.</span></li><li class="${active === 'practice' ? 'on' : ''}"><b>2. Practice</b><span>Regional, afterwards. Decided by the region that runs the scheme.</span></li></ol>`;
const newest = s => { const y = Object.keys(s.history).sort().at(-1); return y ? { year: y, ...s.history[y] } : null; };
const status = (p, app, schemeId) => app.cat.schemePractices.filter(l => l.practiceId === p.id && (!schemeId || l.schemeId === schemeId));

export function card(kind, item, result, app) {
  if (kind === 'schemes') {
    const h = newest(item);
    return { eyebrow: item.region, title: item.name, href: `#/dentistry/scheme/${encodeURIComponent(item.id)}`, chips: [item.kindLabel, h && `${plural(h.accepted, 'trainee')} in ${h.year}`],
      body: h?.last ? html`<p>In ${h.year}, half the places had gone by rank ${h.median.toLocaleString('en-GB')} and the last went to rank ${h.last.toLocaleString('en-GB')}.</p>` : html`<p class="small">Too few places to show rank figures.</p>` };
  }
  const links = status(item, app), m = miles(app.view.home, item), schemes = [...new Set(links.map(l => app.cat.byId.get(l.schemeId)?.name))], open = D.canRankPractice(item, app.cat);
  return { eyebrow: schemes.map(s => `${s} scheme`).join(' · '), title: item.name, sub: item.postcode, href: `#/dentistry/practice/${encodeURIComponent(item.id)}`,
    chips: [open ? null : links[0]?.note, item.surgeries && plural(item.surgeries, 'surgery', 'surgeries'), m != null && `${roundMiles(m)} miles`, ...item.facilities.slice(0, 3).map(f => D.FACILITIES[f])],
    body: html`<p class="small">${item.fictional ? 'A made-up practice.' : `Trained dentists in ${links[0]?.cycle}. Being listed does not mean it will be offered again, or offered to you.`}</p>`, locked: !open };
}

export function history(scheme) {
  const years = Object.entries(scheme.history), max = 1150;
  if (!years.some(([, y]) => y.last)) return html`<p>${years.map(([y, d]) => `${y}: ${plural(d.accepted, 'place')}`).join('. ')}. With fewer than five places, ranks are not shown, because they could point to one person.</p>`;
  return html`<ul class="ranks">${years.map(([y, d]) => html`<li><b>${y}</b>${d.last ? html`<span class="bar" title="${y}: half by rank ${d.median}, last at rank ${d.last}" aria-hidden="true"><i style="width:${d.last / max * 100}%"></i><u style="left:${d.median / max * 100}%"></u></span><span>Half by ${d.median.toLocaleString('en-GB')}, last at ${d.last.toLocaleString('en-GB')}<small>${plural(d.accepted, 'place')}</small></span>` : html`<span></span><span>${plural(d.accepted, 'place')}, ranks not shown</span>`}</li>`)}</ul>
    <p class="small">The bar runs from rank 1 to the last rank accepted. The mark is the halfway point. Lower ranks went earlier, so a short bar means a scheme that filled early.</p>`;
}

export function scheme(item, app) {
  const { cat } = app, result = app.score('schemes', item), rows = D.practicesOf(cat, item.id);
  return html`<nav class="crumbs" aria-label="Breadcrumb"><a href="#/dentistry/explore?kind=schemes">Schemes</a> / ${item.name}</nav>
  <header class="page-head"><div>${eyebrow(item.region)}<h1 tabindex="-1">${item.name}</h1><p>${badge(item.dataStatus)} ${stagingMark(item)}${chip(item.kindLabel)}</p></div>${app.actions('schemes', item, { share: true })}</header>
  ${steps('scheme')}
  <div class="grid two">
    <section class="panel"><h2>Where past places went</h2>${history(item)}<p>This is a record of past years, not your chance this year. Ranks shift with how many people apply and what they choose.</p>${source(cat, item)}</section>
    <section class="panel"><h2>How it fits you</h2>${match(result, { full: true, to: app.prefsLink('schemes') })}${reasons(result)}${result.state !== 'not-personalised' && caveats(app)}${whyHere(app, 'schemes', item)}</section>
  </div>
  ${packFacts(item, app)}
  <section class="panel"><h2>Practices last listed for this scheme</h2>
    ${rows.length ? html`<p><b>These are ${rows[0].link.cycle === 'sample' ? 'made up' : `the practices for the year that began in September ${rows[0].link.cycle}`}.</b> A scheme place does not come with any of them. Your region allocates practices after the national offers.</p>
      ${rows.some(r => r.practice.lat && r.practice.precision !== 'fictional') && html`<div class="map" data-map></div>`}
      <ul class="plain">${rows.map(r => html`<li><a href="#/dentistry/practice/${encodeURIComponent(r.practice.id)}">${r.practice.name}</a>${r.practice.postcode ? ` · ${r.practice.postcode}` : ''}${r.link.posts > 1 ? ` · ${r.link.posts} posts` : ''}${r.link.status === 'separate' ? html` ${chip(r.link.note)}` : ''}</li>`)}</ul>`
    : html`<p>We do not hold a practice list for this scheme. The region usually sends one to its new trainees, or puts it on its website.</p>`}</section>`;
}
export const schemeMap = (item, app) => D.practicesOf(app.cat, item.id).filter(r => r.practice.lat && r.practice.precision !== 'fictional').map(r => ({ ...r.practice, note: r.link.status === 'separate' ? r.link.note : '', href: `#/dentistry/practice/${encodeURIComponent(r.practice.id)}` }));

export function practice(item, app) {
  const { cat, view } = app, result = app.score('practices', item), links = status(item, app), m = miles(view.home, item), open = D.canRankPractice(item, cat);
  const have = (table, list) => Object.entries(table).map(([k, label]) => html`<li class="${list.includes(k) ? 'yes' : 'unknown'}"><b>${label}</b><span>${list.includes(k) ? 'Mentioned' : 'Not mentioned'}</span></li>`);
  return html`<nav class="crumbs" aria-label="Breadcrumb"><a href="#/dentistry/explore?kind=practices">Practices</a> / ${item.name}</nav>
  <header class="page-head"><div>${eyebrow(links.map(l => `${cat.byId.get(l.schemeId)?.name} scheme`).join(' · '))}<h1 tabindex="-1">${item.name}</h1><p>${badge(item.dataStatus)}${stagingMark(item)}</p></div>${open ? app.actions('practices', item, { share: true }) : app.staging || app.state.hidden[item.id] ? html`<div class="actions" ${onlyStaging(!app.state.hidden[item.id])}>${app.keepButtons('practices', item, { share: true })}${app.showAgain(item)}</div>` : ''}</header>
  ${steps('practice')}
  <p class="notice">${open ? 'This practice was listed for a past year. It may not take a trainee this time, and choosing its scheme does not promise it.' : `${links[0]?.note}. It was not part of general practice allocation, so it cannot be added to your ranking.`}</p>
  <div class="flow">
    <section class="panel"><h2>Equipment and interests</h2><ul class="have">${have(D.FACILITIES, item.facilities)}${have(D.TOPICS, item.topics)}</ul><p class="small">Found by reading the practice's own description for these words. “Not mentioned” means the page does not say. It does not mean no.</p>${source(cat, item)}</section>
    <section class="panel"><h2>How it fits you</h2>${match(result, { full: true, to: app.prefsLink('practices') })}${reasons(result)}${result.state !== 'not-personalised' && caveats(app)}${whyHere(app, 'practices', item)}</section>
    <section class="panel"><h2>Where</h2>${item.lat && !item.fictional ? html`<div class="map" data-map></div>` : ''}<p>${item.postcode || 'No address'}${m != null ? ` · ${roundMiles(m)} miles from ${view.home.label} in a straight line` : ''}</p>${item.postcode && html`<p>${out(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(item.postcode)}`, 'Directions')}</p>`}${mapsLink(app, item)}</section>
    <section class="panel"><h2>Ask when you visit</h2><ul class="ticks"><li>Who supervises me, and on which days?</li><li>How long are my appointments at the start?</li><li>What is the mix of NHS and private work?</li><li>Which day is the study day, and how far is it?</li><li>Can the surgery suit a left-handed dentist, or other needs I have?</li></ul>${open && !item.fictional && html`<button class="btn" data-act="visit-add" data-id="${item.id}">Plan a visit</button>`}</section>
  </div>
  <section class="panel"><h2>What we do not know</h2><p>Supervisors, study days, patient numbers and pay are not recorded here, because the sources we hold do not give them in a way we can check. The source page may say more.</p></section>`;
}
const row = (label, items, cell) => html`<tr><th scope="row">${label}</th>${items.map(i => html`<td>${cell(i)}</td>`)}</tr>`;
export function compareRows(kind, items, app) {
  const score = i => match(app.score(kind, i), { to: app.prefsLink(kind) });
  const past = field => i => { const h = newest(i); return h?.[field] ? `${h[field].toLocaleString('en-GB')} (${h.year})` : 'Not shown'; };
  if (kind === 'schemes') return html`${row('Your match', items, score)}${row('Region', items, i => i.region)}${row('Length', items, i => i.kindLabel)}${row('Places', items, past('accepted'))}
    ${row('Half the places gone by rank', items, past('median'))}${row('Last rank accepted', items, past('last'))}${row('Practice list held', items, i => { const n = D.practicesOf(app.cat, i.id).length; return n ? `${n}, last listed` : 'No'; })}`;
  return html`${row('Your match', items, score)}${row('Scheme', items, i => [...new Set(status(i, app).map(l => app.cat.byId.get(l.schemeId)?.name))].join(', '))}${row('Distance', items, i => { const m = miles(app.view.home, i); return m == null ? 'Not known' : `${roundMiles(m)} miles`; })}${row('Surgeries', items, i => i.surgeries ?? 'Not given')}
    ${row('Equipment mentioned', items, i => i.facilities.map(f => D.FACILITIES[f]).join(', ') || 'None mentioned')}${row('Interests mentioned', items, i => i.topics.map(f => D.TOPICS[f]).join(', ') || 'None mentioned')}${row('General allocation', items, i => D.canRankPractice(i, app.cat) ? 'Yes, when last listed' : 'No')}`;
}
export const exportRow = (kind, i, app) => kind === 'schemes' ? { Region: i.region, Scheme: i.name, Length: `${i.months} months` } : kind === 'trainers' ? { Trainer: i.name, Place: i.place, Rural: i.rural ? 'Yes' : 'No' }
  : { Practice: i.name, Postcode: i.postcode || '', Scheme: [...new Set(status(i, app).map(l => app.cat.byId.get(l.schemeId)?.name))].join(', ') };
export const noPractices = () => empty('No practice lists to show yet', 'Practices for the 2027 intake are not published, and we are still checking whether last year\'s lists may be shown here. You can practise with a made-up set.', html`<p><button class="btn primary" data-act="sample">Try it with sample data</button></p>`);
