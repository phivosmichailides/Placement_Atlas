/* Dates a person can act on: tick one as done, be reminded of one, and see where an unpublished one came from.
 * Staging only. parts.js draws the list; this gives it the extra pieces for each row. */
import { html } from '../core/html.js?v=20261225143515-81b1cda715';
import { noticesFor, show } from '../core/dates.js?v=20261225143515-81b1cda715';
import { badge, out } from './parts.js?v=20261225143515-81b1cda715';

/** What timeline() in parts.js adds to each row, or nothing for an invited tester. */
export function dateRows(app) {
  if (!app.staging) return null; const done = app.extras.get().checklist, now = app.now();
  return {
    done: i => done[i.id] === true,
    /** Under the date itself. A date somebody read by eye says so, because a machine could not check it. */
    about: i => i.staging && html`${i.status === 'confirmed' && html`<span data-staging>${badge('confirmed')}</span>`}${app.cat.sources[i.src]?.accessNote && html`<span class="small" data-staging>Read by a person, not checked by our tools. See the notes under the list.</span>`}`,
    act: i => {
      const s = app.cat.sources[i.src], due = !done[i.id] && noticesFor(i, now), set = due && due.filter(n => app.reminding.has(n.key)), open = app.remind?.id === i.id && app.remind;
      return html`<div class="date-do" data-staging><label class="check"><input type="checkbox" data-change="tick" data-id="${i.id}" data-key="tick-${i.id}" ${done[i.id] ? 'checked' : ''}> Done<span class="sr"> with ${i.title}</span></label>
        ${due?.length > 0 && html`<button type="button" class="btn quiet" data-act="remind" data-id="${i.id}" data-key="remind-${i.id}">Remind me<span class="sr"> about ${i.title}</span></button>`}
        ${set?.length > 0 && html`<span class="small">This phone will remind you ${set.map(n => n.words).join(' and ')} before.</span> <button type="button" class="link" data-act="unremind" data-id="${i.id}" data-key="unremind-${i.id}">Cancel<span class="sr"> the reminder about ${i.title}</span></button>`}
        ${s?.url && html`<span class="small">${out(s.url, 'Official page')}<span class="sr"> for ${i.title}</span></span>`}
        ${open && html`<div class="notice"><p>${open.text}</p>${open.file && html`<button type="button" class="btn" data-act="remindfile" data-id="${i.id}" data-key="remindfile-${i.id}">Download a calendar file<span class="sr"> for ${i.title}</span></button>`}</div>`}</div>`;
    }
  };
}
/** How far through the list they are. */
export const datesDone = (app, items) => { if (!app.staging || !items.length) return ''; const done = app.extras.get().checklist, n = items.filter(i => done[i.id]).length; return html`<p class="small" data-staging>${n ? `You have ticked ${n} of ${items.length}. ` : 'Tick a date when you have dealt with it. It stays in the list. '}Ticking is a note to yourself, and tells nobody.</p>`; };
export const calendarNote = app => app.staging && html`<p class="small" data-staging>The calendar file has reminders one week and one day before anything that closes, except what you have ticked. Dates can change, and the file will not know, so check the official page.</p>`;
/** Where the unpublished dates in the list came from, once for each source. */
export function dateSources(app, items) {
  const ids = app.staging ? [...new Set(items.filter(i => i.staging).map(i => i.src))].filter(id => app.cat.sources[id]) : [];
  return ids.length > 0 && html`<div class="date-notes" data-staging><h3>About dates marked Staging</h3><p>We have not published these. Check them at the source before you rely on them.</p><ul class="ticks">${ids.map(id => { const s = app.cat.sources[id]; return html`<li>${s.url ? out(s.url, s.title) : s.title}, ${s.publisher}.${s.accessNote ? ` ${s.accessNote}` : ''}${s.verifiedOn ? ` Read on ${show(s.verifiedOn)}.` : s.retrieved ? ` Checked ${show(s.retrieved)}.` : ''}</li>`; })}</ul></div>`;
}
