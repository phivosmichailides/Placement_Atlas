/* Small pieces used by both professions. */
import { html, link } from '../core/html.js?v=20261225165446-6390424edc';
import { display, explain } from '../core/score.js?v=20261225165446-6390424edc';
import { calendar, daysUntil, inWords, noticesFor, range, show, status } from '../core/dates.js?v=20261225165446-6390424edc';

const STATUS = { confirmed: ['Confirmed', 'ok'], 'subject-to-change': ['May change', 'warn'], provisional: ['May change', 'warn'], historical: ['Past list', 'warn'], fictional: ['Sample, not real', 'sample'], yours: ['Your file', 'info'], staging: ['Staging', 'warn'] };
export const badge = key => { const [text, tone] = STATUS[key] || [key, 'info']; return html`<span class="badge ${tone}">${text}</span>`; };
/** Beside anything that comes from unpublished data. Only the staging level has any. */
export const stagingMark = item => item?.staging ? html`<span data-staging>${badge('staging')}</span>` : '';
/** For the element that holds one such item, so that a test can see that nothing else changed. */
export const onlyStaging = on => on ? html`data-staging` : '';
export const chip = text => html`<span class="chip">${text}</span>`;
export const eyebrow = text => html`<p class="eyebrow">${text}</p>`;
export const out = (url, text) => html`<a href="${link(url)}" target="_blank" rel="noopener noreferrer">${text}<span class="sr"> (opens in a new tab)</span></a>`;
export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;

export function source(cat, item) {
  const s = cat.sources[item.src]; if (!s) return '';
  return html`<p class="source">Source: ${s.url ? out(s.url, s.title) : s.title}, ${s.publisher}.${s.retrieved ? ` Checked ${show(s.retrieved)}.` : ''}</p>`;
}

/** Personal match. Never a percentage chance, never a quality mark. `to` is where the questions for this kind of thing are. */
export function match(result, { full = false, to = null } = {}) {
  if (result.state === 'not-personalised') return html`<div class="match none"><b>No match shown</b> ${to ? html`<a href="${to}">Set your preferences</a>` : ''}</div>`;
  const label = result.state === 'excluded' ? 'Ruled out by you' : result.state === 'insufficient' ? 'Not enough published' : result.band;
  const low = display(result.low), high = display(result.high);
  return html`<div class="match ${result.state}">
    <b>${label}</b>
    ${result.state === 'scored' && html`<span class="range" role="img" aria-label="${low === high ? low === 100 ? 'Meets everything you asked for' : `About ${low} out of 100` : `Between ${low} and ${high} out of 100, depending on what is not published`}"><i style="left:${low}%;width:${Math.max(3, high - low)}%"></i></span>
      <span class="small">${low === high ? low === 100 ? 'Everything you asked for' : `About ${low} of 100` : `${low} to ${high} of 100`}</span>`}
    ${full && html`<p>${explain(result)}</p>`}
  </div>`;
}

/** How much of a fact is published. Not always how far it settles the answer (fact, in core/score.js). */
const publishedShare = r => r.published ?? r.known;
export function reasons(result) {
  if (!result.reasons.length && !result.hard.length) return '';
  const word = { for: 'For you', against: 'Against', neutral: 'Neither', unknown: 'Not known' }, weight = ['', 'a little', 'a little', 'quite a bit', 'quite a bit', 'a lot'];
  return html`<ul class="reasons">
    ${result.hard.map(h => html`<li class="${h.status === 'fail' ? 'against' : h.status === 'unknown' ? 'unknown' : 'for'}"><b>Must-have</b><span>${h.label}: ${h.text}</span></li>`)}
    ${result.reasons.map(r => html`<li class="${r.direction}"><b>${word[r.direction]}</b><span>${r.label}: ${r.text}${publishedShare(r) > 0 && publishedShare(r) < 1 ? html` <em>(${Math.round(publishedShare(r) * 100)}% of this is published)</em>` : ''} <em>You said this matters ${weight[r.weight] || 'a little'}.</em></span></li>`)}
  </ul>`;
}

/** Scottish vocational training dates, in a list that also has the dates for everyone else. */
const mixed = items => items.some(i => i.pathway === 'dvt') && items.some(i => i.pathway === 'dft');
/** `extra` is what the staging level adds to each row (ui/dates.js). Without it the list is the one everybody else sees. */
export function timeline(items, cat, { now, limit = 99, extra = null }) {
  const rows = [...items].sort((a, b) => String(a.start || a.end).localeCompare(String(b.start || b.end))).filter(i => limit === 99 || status(i, now) !== 'past').slice(0, limit);
  return html`<ol class="timeline">${rows.map(i => { const s = status(i, now), day = i.start && s === 'upcoming' ? i.start : i.end || i.start, days = daysUntil(day, now);
    return html`<li class="${s}${extra?.done(i) ? ' ticked' : ''}" ${onlyStaging(i.staging)}><div><b>${i.title}</b>${extra?.done(i) && html`<span class="tick-label" data-staging>Ticked as done</span>`}<span>${range(i)}</span>${i.appliesTo && i.appliesTo.length < 3 && (i.pathway !== 'dvt' || mixed(items)) && html`<span class="small">${i.appliesTo.join(' and ')} only</span>`}${i.note && html`<span class="small">${i.note}</span>`}${extra?.about(i)}</div>
      <div class="when">${stagingMark(i)}${i.status !== 'confirmed' && badge(i.status)}<span ${onlyStaging(extra && s === 'past')}>${s === 'past' ? extra ? 'Passed' : 'Done' /* with something to tick, "Done" is what they say, not the calendar */ : s === 'open' ? `Open now, ends ${inWords(days)}` : `${!i.start ? 'Due' : i.end ? 'Opens' : ''} ${inWords(days)}`.trim().replace(/^./, c => c.toUpperCase())}</span></div>${extra?.act(i)}</li>`; })}</ol>`;
}
/** One entry for each moment that matters. A window gets two, so its closing time never reads as the time to start.
 * `reminders` is { done, cat } at staging: then whatever closes has alarms before it, unless it is ticked as done. */
export const calendarFile = (items, now = new Date(), reminders = null) => calendar(items.filter(i => status(i, now) !== 'past').flatMap(i => {
  const plain = i.title.replace(/^Visits open, /, 'Visits, '), title = `${i.staging ? 'STAGING, not checked: ' : ''}${i.pathway === 'dvt' && mixed(items) ? `Scotland, ${plain[0].toLowerCase()}${plain.slice(1)}` : plain}`, rank = i.title.startsWith('Rank'), note = `${i.start && i.end ? `${range(i)}, UK time. ` : ''}${i.note ? `${i.note} ` : ''}${reminders ? `Dates can change. Check the official page before relying on this one${reminders.cat?.sources[i.src]?.url ? `: ${reminders.cat.sources[i.src].url}` : '.'}` : 'Check the official timeline before relying on this date.'}`;
  const alarms = reminders && !reminders.done?.[i.id] ? noticesFor(i, now).map(n => ({ trigger: n.trigger, text: `In ${n.words}: ${title}. Dates can change, so check the official page.` })) : [];
  if (!i.start) return [{ id: i.id, title: `Deadline: ${title}`, when: i.end, note, alarms }];
  if (!i.end) return [{ id: i.id, title, when: i.start, note }];
  return [{ id: `${i.id}:start`, title: `${rank ? 'Opens' : 'Starts'}: ${title}`, when: i.start, note }, { id: `${i.id}:end`, title: `${rank ? 'Deadline' : 'Ends'}: ${title}`, when: i.end, note, alarms }];
}));

export const empty = (title, text, action = '') => html`<div class="empty"><h2>${title}</h2><p>${text}</p>${action}</div>`;
export const field = (label, control, hint = '') => html`<label class="field"><span>${label}</span>${control}${hint && html`<small>${hint}</small>`}</label>`;
export const select = (name, value, options, attrs = '') => html`<select name="${name}" data-change="${attrs || 'filter'}">${options.map(([v, l]) => html`<option value="${v}" ${String(value ?? '') === String(v) ? 'selected' : ''}>${l}</option>`)}</select>`;
export const barRow = (label, value, max, text) => html`<li><span>${label}</span><span class="bar" aria-hidden="true"><i style="width:${max ? Math.max(2, value / max * 100) : 0}%"></i></span><b>${text}</b></li>`;
