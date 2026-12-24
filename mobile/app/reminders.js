/* Reminder rules, with no app code, so they can be tested on their own. */
const HOUR = 3600000, DAY = 24 * HOUR;
export const LEADS = [{ before: 7 * DAY, text: 'in one week' }, { before: DAY, text: 'tomorrow' }, { before: 2 * HOUR, text: 'in two hours' }];
export const MAX = 15;   // iOS keeps at most 64 waiting notifications, and each reminder uses up to three

/** Date and time as typed, in the phone's own time zone. */
export function parse(date, time) {
  const d = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date || ''), t = /^(\d\d):(\d\d)$/.exec(time || '');
  if (!d || !t) return null;
  const at = new Date(+d[1], d[2] - 1, +d[3], +t[1], +t[2]);
  return at.getMonth() === d[2] - 1 && at.getDate() === +d[3] ? at.getTime() : null;
}

export function check({ title, at }, saved, now = Date.now()) {
  if (!String(title || '').trim()) return 'Give the reminder a name.';
  if (!Number.isFinite(at)) return 'Choose a date and time.';
  if (at <= now) return 'Choose a date and time in the future.';
  if (saved.length >= MAX) return `You can keep up to ${MAX} reminders. Remove one first.`;
  return '';
}

/** Up to three notifications before the deadline. If it is under two hours away, one at the deadline itself. */
export function notifications({ id, title, at }, now = Date.now()) {
  const list = LEADS.map((lead, i) => ({ id: id * 10 + i, title, body: `Your deadline is ${lead.text}.`, at: at - lead.before })).filter(n => n.at > now);
  if (!list.length && at > now) list.push({ id: id * 10 + 3, title, body: 'Your deadline is now.', at });
  return list;
}

export function read(text) {
  try {
    const rows = JSON.parse(text || '[]');
    return Array.isArray(rows) ? rows.filter(r => r && Number.isInteger(r.id) && r.id > 0 && typeof r.title === 'string' && Number.isFinite(r.at)).slice(0, MAX) : [];
  } catch { return []; }
}
export const nextId = saved => Math.max(0, ...saved.map(r => r.id)) + 1;
