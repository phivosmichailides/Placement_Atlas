import test from 'node:test';
import assert from 'node:assert/strict';
import { noticesFor, staleNotices } from '../../pathways/app/core/dates.js';
import { restoreWords } from '../../pathways/app/core/extras.js';
import { scheduleDeadline } from '../../pathways/app/core/platform.js';
import { calendarFile } from '../../pathways/app/ui/parts.js';
import * as M from '../../pathways/app/professions/medicine.js';
import * as D from '../../pathways/app/professions/dentistry.js';

const now = new Date('2026-12-25T09:00Z'), file = (items, r = {}) => calendarFile(items, now, r).replace(/\r\n /g, ''), triggers = ics => [...ics.matchAll(/TRIGGER:(\S+)/g)].map(m => m[1]);
/** What a calendar app does: the start of the event, less the time in the trigger. */
const rings = ics => [...ics.matchAll(/DTSTART:(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)00Z[^]*?END:VEVENT/g)].flatMap(m => [...m[0].matchAll(/TRIGGER:-PT(\d+)H/g)].map(t => new Date(Date.UTC(m[1], m[2] - 1, m[3], m[4], m[5]) - t[1] * 36e5).toISOString()));

test('a reminder keeps the same clock time on both sides of the clock change of 28 March 2027', () => {
  assert.deepEqual(rings(file([{ id: 'a', title: 'Before', end: '2027-03-10T12:00' }])), ['2027-03-03T12:00:00.000Z', '2027-03-09T12:00:00.000Z']);
  const over = file([{ id: 'b', title: 'Across', end: '2027-03-31T12:00' }]); assert.deepEqual(triggers(over), ['-PT167H', '-PT24H']); assert.deepEqual(rings(over), ['2027-03-24T12:00:00.000Z', '2027-03-30T11:00:00.000Z'], 'midday in winter time a week before, and midday in summer time the day before');
  assert.deepEqual(triggers(file([{ id: 'c', title: 'On the day', end: '2027-03-28T12:00' }])), ['-PT167H', '-PT23H']); assert.deepEqual(rings(file([{ id: 'd', title: 'After', end: '2027-05-06T10:00' }])), ['2027-04-29T09:00:00.000Z', '2027-05-05T09:00:00.000Z']);
});
test('a closing date with no time gets reminders in the morning, and no time is made up for it', () => { const ics = file([{ id: 'a', title: 'Closes', start: '2027-02-02', end: '2027-02-26' }]); assert.deepEqual(triggers(ics), ['-P6DT15H', '-PT15H']); assert.match(ics, /DTSTART;VALUE=DATE:20270226/); assert.equal(noticesFor({ id: 'a', end: '2027-02-26' }, now)[0].at.toISOString(), '2027-02-19T09:00:00.000Z'); });
test('only what closes has reminders, only once for each, and never one that is already late or for something done', () => {
  const window = { id: 'w', title: 'Rank your groups', start: '2027-02-25T12:00', end: '2027-03-10T12:00' }, ics = file([window]); assert.equal(ics.match(/BEGIN:VALARM/g).length, 2); assert.ok(!/BEGIN:VALARM/.test(ics.split('END:VEVENT')[0]), 'not when it opens'); assert.equal(ics.match(/BEGIN:VALARM/g).length, ics.match(/END:VALARM/g).length); assert.deepEqual(noticesFor({ id: 'x', start: '2027-04-14' }, now), []);
  assert.deepEqual(triggers(calendarFile([window], new Date('2027-03-05T12:00Z'), {})), ['-PT24H']); assert.deepEqual(triggers(file([window], { done: { w: true } })), []); assert.match(file([window], { done: { w: true } }), /Deadline: Rank your groups/, 'it stays in the file');
});
test('the calendar file says that dates can change and where to check', () => {
  const ics = file([{ id: 'a', title: 'Rank your groups', end: '2027-03-10T12:00', src: 's' }], { cat: { sources: { s: { url: 'https://example.org/dates' } } } }); assert.match(ics, /DESCRIPTION:Dates can change\. Check the official page before relying on this one: https:\/\/example\.org\/dates/); assert.equal(ics.match(/DESCRIPTION:In one (?:week|day): Rank your groups\. Dates can change\\, so check the official page\./g).length, 2); assert.match(file([{ id: 'a', title: 'x', end: '2027-03-10', staging: true }]), /DESCRIPTION:In one day: STAGING\\, not checked: x/);
});
test('no title or note can add a line of its own to the calendar file', () => {
  for (const end of ['\r', '\n', '\r\n', '\u2028', '\u2029', '\u0085', '\v', '\f']) { const ics = file([{ id: 'a', title: `Harmless${end}ATTACH:x${end}X-MADE:1`, note: `One${end}ATTACH:y`, end: '2027-06-01T12:00', staging: true }]); assert.ok(!ics.split(/\r\n|[\r\n\u2028\u2029\u0085\v\f]/).some(l => /^(ATTACH|X-MADE)/.test(l)), JSON.stringify(end)); assert.match(ics, /Harmless\\nATTACH:x\\nX-MADE:1/); }
  assert.ok(![...file([{ id: 'a', title: 'A\u0000B\u0007C\tD', end: '2027-06-01' }])].some(c => c < ' ' && c !== '\r' && c !== '\n'));
});
test('an invited tester gets the calendar file they had before', () => { const items = [{ id: 'a', title: 'Rank', start: '2027-02-25T12:00', end: '2027-03-10T12:00' }]; assert.ok(!/VALARM|Dates can change/.test(calendarFile(items, now))); assert.match(calendarFile(items, now).replace(/\r\n /g, ''), /Check the official timeline before relying on this date\./); });
test('a notice for the phone has a key that changes when the date does, and that the phone app accepts', async () => {
  const [week, day] = noticesFor({ id: 'med:ukfp:2027:date:group-preferences', end: '2027-03-10T12:00' }, now); assert.equal(week.key, 'med:ukfp:2027:date:group-preferences:end:week:2027-03-10t12:00'); assert.notEqual(week.key, day.key);
  const win = { PlacementAtlasNative: { version: 1, scheduleDeadline: async () => ({ scheduled: true }) } }; for (const n of [week, day]) assert.deepEqual(await scheduleDeadline({ key: n.key, title: 'T', body: 'B', at: n.at }, win, now), { scheduled: true });
});
test('a reminder for a date that has changed or gone is found, and one we cannot be sure of is left alone', () => {
  const items = [{ id: 'med:x', end: '2027-03-10T12:00' }, { id: 'med:z', start: '2027-04-01' }], good = noticesFor(items[0], now).map(n => n.key), moved = 'med:x:end:week:2027-03-09t12:00', lost = 'med:y:end:day:2027-03-09', other = ['den:x:end:day:2027-03-09', 'something else'];
  assert.deepEqual(staleNotices([...good, moved, lost, ...other], items, 'med:'), [moved, lost]); assert.deepEqual(staleNotices([...good, moved, lost, ...other], items, 'med:', false), [moved]); assert.deepEqual(staleNotices(['med:z:end:day:2027-03-09'], items, 'med:'), ['med:z:end:day:2027-03-09']);
});
test('restoring an older copy says what it really replaces', () => {
  const old = restoreWords(M, { state: {} }); assert.match(old, /nothing in it from Saved/); assert.match(old, /those stay as they are now/); assert.match(old, /your stage, home area, answers, versions, rankings, hidden options and comparisons\./); assert.ok(!/visits/.test(old)); assert.match(restoreWords(D, {}), /visits and trainers/); assert.match(restoreWords(M, { extras: {} }), /^Replace what you have saved for Medicine/); for (const bad of [null, 5, 'x', { extras: [] }]) assert.match(restoreWords(M, bad), /nothing in it from Saved/);
});
