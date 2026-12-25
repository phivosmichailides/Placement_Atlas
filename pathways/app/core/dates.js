/* Recruitment dates are published as UK clock times. They are stored as written ("2027-03-10T12:00") and turned into a
 * real moment here, so a person abroad sees the right countdown. */
const UK = 'Europe/London';
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: UK, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });

export function ukTime(text, endOfDay = false) {
  if (!text) return null;
  const [date, time] = text.split('T'), [y, m, d] = date.split('-').map(Number), [h, min] = (time || (endOfDay ? '23:59' : '00:00')).split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, h, min), p = Object.fromEntries(clock.formatToParts(guess).map(x => [x.type, Number(x.value)]));
  return new Date(guess - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - guess));
}

export function show(text, { weekday = false } = {}) {
  if (!text) return '';
  const when = ukTime(text), date = new Intl.DateTimeFormat('en-GB', { timeZone: UK, day: 'numeric', month: 'long', year: 'numeric', ...(weekday && { weekday: 'long' }) }).format(when);
  const time = text.split('T')[1];
  return time ? `${date}, ${time === '12:00' ? 'midday' : time}` : date;
}
export const range = item => item.start && item.end ? `${show(item.start)} to ${show(item.end)}` : show(item.start || item.end);

/** past / open / upcoming. A single date counts as open for that whole day. */
export function status(item, now = new Date()) {
  const start = ukTime(item.start), end = ukTime(item.end || item.start, true);
  if (now > end) return 'past';
  if (!start) return 'upcoming';
  return now >= start ? 'open' : 'upcoming';
}

/** The next thing that happens, with things needing action first when they are already open. */
export function next(timeline, now = new Date()) {
  const live = timeline.filter(i => status(i, now) !== 'past');
  const at = i => +(status(i, now) === 'open' ? ukTime(i.end || i.start, true) : i.start ? ukTime(i.start) : ukTime(i.end, true));
  return [...live].sort((a, b) => at(a) - at(b))[0] || null;
}

export function daysUntil(text, now = new Date()) {
  const day = d => { const p = Object.fromEntries(clock.formatToParts(d).map(x => [x.type, Number(x.value)])); return Date.UTC(p.year, p.month - 1, p.day); };
  return Math.round((day(ukTime(text)) - day(now)) / 864e5);
}
export const inWords = days => days === 0 ? 'today' : days === 1 ? 'tomorrow' : days < 0 ? 'passed' : `in ${days} days`;

/* Reminders ------------------------------------------------------------------------------------------------------ */
/** Two notices before anything that closes: long enough to act, and a last call. */
export const NOTICES = [{ id: 'week', days: 7, words: 'one week' }, { id: 'day', days: 1, words: 'one day' }];
const daysBefore = (date, days) => new Date(Date.parse(`${date}T00:00Z`) - days * 864e5).toISOString().slice(0, 10);
/** When each notice is due, as a real moment: the same UK clock time that many days before, so the clocks changing in
 * between does not move it. A date with no time gets nine in the morning, and the words never give an hour for it. Only
 * things that close, and only notices that are still to come. */
export function noticesFor(item, now = new Date()) {
  if (!item.end) return []; const [date, time] = item.end.split('T'), end = ukTime(item.end);
  return NOTICES.map(n => { const at = ukTime(`${daysBefore(date, n.days)}T${time || '09:00'}`);
    return { ...n, at, key: `${item.id}:end:${n.id}:${item.end}`.toLowerCase(), trigger: time ? `-PT${Math.round((end - at) / 36e5)}H` : `-P${n.days > 1 ? `${n.days - 1}D` : ''}T15H` }; }).filter(n => n.at > now);
}
/** The reminders a phone still holds for dates that have since changed or gone. `whole` is false when some dates could not
 * be loaded: then one that is missing may only be missing for now, and is left alone. */
export function staleNotices(keys, items, prefix, whole = true) {
  const ends = new Map(items.map(i => [i.id.toLowerCase(), i.end?.toLowerCase()]));
  return keys.filter(k => { const m = k.startsWith(prefix) && /^(.+):end:(?:week|day):(.+)$/.exec(k); return m && (ends.has(m[1]) ? ends.get(m[1]) !== m[2] : whole); });
}

const stamp = d => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
const fold = line => line.replace(/(.{70})(?=.)/g, '$1\r\n ');
/** Every kind of line end becomes the written form of one, or the rest of the text would be read as lines of the file. Other control characters go. */
const clean = text => String(text ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|[\r\n\v\f\u0085\u2028\u2029]/g, '\\n').replace(/[\u0000-\u001f\u007f]/g, '');
export function calendar(events, now = new Date()) {
  const body = events.flatMap(e => {
    const start = e.when.includes('T') ? ukTime(e.when) : null, day = e.when.slice(0, 10).replace(/-/g, '');
    const nextDay = new Date(Date.parse(`${e.when.slice(0, 10)}T00:00Z`) + 864e5).toISOString().slice(0, 10).replace(/-/g, '');
    return ['BEGIN:VEVENT', `UID:${clean(e.id)}@placementatlas.co.uk`, `DTSTAMP:${stamp(now)}`,
      ...(start ? [`DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(+start + (e.minutes || 0) * 6e4))}`] : [`DTSTART;VALUE=DATE:${day}`, `DTEND;VALUE=DATE:${nextDay}`]),
      fold(`SUMMARY:${clean(e.title)}`), ...(e.note ? [fold(`DESCRIPTION:${clean(e.note)}`)] : []),
      ...(e.alarms || []).flatMap(a => ['BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER:${a.trigger}`, fold(`DESCRIPTION:${clean(a.text)}`), 'END:VALARM']), 'END:VEVENT'];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Placement Atlas//Pathways//EN', ...body, 'END:VCALENDAR', ''].join('\r\n');
}
