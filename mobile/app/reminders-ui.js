import { LocalNotifications } from '@capacitor/local-notifications';
import { card, el } from './dom.js';
import { check, nextId, notifications, parse, read } from './reminders.js';

const KEY = 'atlas-app-reminders-v1';
const when = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

async function schedule(reminder) {
  const list = notifications(reminder).map(n => ({ id: n.id, title: n.title, body: n.body, schedule: { at: new Date(n.at), allowWhileIdle: true } }));
  if (list.length) await LocalNotifications.schedule({ notifications: list });
}
const cancel = reminder => LocalNotifications.cancel({ notifications: [0, 1, 2, 3].map(i => ({ id: reminder.id * 10 + i })) });

export function remindersCard() {
  const load = () => read(localStorage.getItem(KEY)), store = rows => localStorage.setItem(KEY, JSON.stringify(rows));
  const list = el('ul', { className: 'atlasAppList' }), message = el('p', { className: 'atlasAppNote' }); message.setAttribute('role', 'status');
  const title = el('input', { type: 'text', maxLength: 60, placeholder: 'Reply to my offer', autocomplete: 'off' }), date = el('input', { type: 'date' }), time = el('input', { type: 'time', value: '12:00' });
  const draw = () => list.replaceChildren(...load().sort((a, b) => a.at - b.at).map(r => {
    const remove = el('button', { type: 'button', className: 'btn' }, 'Remove'); remove.setAttribute('aria-label', `Remove reminder: ${r.title}`);
    remove.onclick = async () => { store(load().filter(x => x.id !== r.id)); await cancel(r).catch(() => {}); message.textContent = 'Reminder removed.'; draw(); title.focus(); };
    return el('li', {}, el('div', {}, el('b', {}, r.title), el('span', {}, when.format(r.at) + (r.at < Date.now() ? ' (passed)' : ''))), remove);
  }));
  const form = el('form', { className: 'atlasAppForm', noValidate: true }, el('label', {}, 'What for', title), el('label', {}, 'Date', date), el('label', {}, 'Time', time), el('button', { type: 'submit', className: 'btn primary' }, 'Add reminder'));
  form.onsubmit = async event => {
    event.preventDefault();
    const saved = load(), reminder = { id: nextId(saved), title: title.value.trim(), at: parse(date.value, time.value) ?? NaN }, problem = check(reminder, saved);
    if (problem) { message.textContent = problem; return; }
    try {
      const { display } = await LocalNotifications.requestPermissions();
      if (display !== 'granted') { message.textContent = 'Notifications are off for Placement Atlas. Turn them on in your phone’s settings, then add the reminder again.'; return; }
      await schedule(reminder);
    } catch { message.textContent = 'The reminder could not be set. Try again.'; return; }
    store([...saved, reminder]); title.value = ''; date.value = ''; message.textContent = 'Reminder added.'; draw();
  };
  draw();
  return card('REMINDERS', 'Deadline reminders', 'atlasAppReminders', el('p', { className: 'muted' }, 'You’ll be reminded a week, a day and two hours before. Check the date on Oriel first: reminders use the date you enter and stay on this phone.'), form, message, list);
}
