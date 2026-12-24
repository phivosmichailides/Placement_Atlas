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

const stamp = d => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
const fold = line => line.replace(/(.{70})(?=.)/g, '$1\r\n ');
const clean = text => String(text ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
export function calendar(events, now = new Date()) {
  const body = events.flatMap(e => {
    const start = e.when.includes('T') ? ukTime(e.when) : null, day = e.when.slice(0, 10).replace(/-/g, '');
    const nextDay = new Date(Date.parse(`${e.when.slice(0, 10)}T00:00Z`) + 864e5).toISOString().slice(0, 10).replace(/-/g, '');
    return ['BEGIN:VEVENT', `UID:${clean(e.id)}@placementatlas.co.uk`, `DTSTAMP:${stamp(now)}`,
      ...(start ? [`DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(+start + (e.minutes || 0) * 6e4))}`] : [`DTSTART;VALUE=DATE:${day}`, `DTEND;VALUE=DATE:${nextDay}`]),
      fold(`SUMMARY:${clean(e.title)}`), ...(e.note ? [fold(`DESCRIPTION:${clean(e.note)}`)] : []), 'END:VEVENT'];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Placement Atlas//Pathways//EN', ...body, 'END:VCALENDAR', ''].join('\r\n');
}
