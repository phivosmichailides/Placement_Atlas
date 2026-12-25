import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { check, MAX, nextId, notifications, parse, read } from '../app/reminders.js';
import { deleteAccount, outcome } from '../app/account.js';

const root = new URL('../', import.meta.url), www = f => readFileSync(new URL(`www/${f}`, root), 'utf8'), file = f => readFileSync(new URL(f, root), 'utf8');
execFileSync('node', ['build.mjs'], { cwd: fileURLToPath(root) });
const NOW = new Date(2027, 1, 1, 9).getTime(), HOUR = 3600000, DAY = 24 * HOUR;

test('a reminder gives a week, a day and two hours of notice', () => {
  const at = NOW + 10 * DAY;
  assert.deepEqual(notifications({ id: 2, title: 'Offer', at }, NOW).map(n => [n.id, n.at - at]), [[20, -7 * DAY], [21, -DAY], [22, -2 * HOUR]]);
});
test('notices already in the past are left out, and a close deadline still gets one', () => {
  assert.deepEqual(notifications({ id: 1, title: 'x', at: NOW + 3 * HOUR }, NOW).map(n => n.id), [12]);
  assert.deepEqual(notifications({ id: 1, title: 'x', at: NOW + HOUR }, NOW).map(n => [n.id, n.at]), [[13, NOW + HOUR]]);
  assert.deepEqual(notifications({ id: 1, title: 'x', at: NOW - 1 }, NOW), []);
});
test('impossible dates are refused', () => {
  assert.equal(parse('2027-02-30', '12:00'), null); assert.equal(parse('', '12:00'), null); assert.equal(parse('2027-02-03', ''), null);
  assert.equal(parse('2027-02-03', '12:30'), new Date(2027, 1, 3, 12, 30).getTime());
});
test('a reminder needs a name, a future date and room', () => {
  assert.match(check({ title: ' ', at: NOW + 1 }, [], NOW), /name/); assert.match(check({ title: 'a', at: NaN }, [], NOW), /date/); assert.match(check({ title: 'a', at: NOW }, [], NOW), /future/);
  assert.match(check({ title: 'a', at: NOW + 1 }, Array(MAX), NOW), /up to/); assert.equal(check({ title: 'a', at: NOW + 1 }, [], NOW), '');
  assert.ok(MAX * 3 <= 64, 'iOS keeps 64 at most');
});
test('damaged saved reminders do not break the app', () => {
  assert.deepEqual(read('{oops'), []); assert.deepEqual(read('{}'), []); assert.deepEqual(read('[null,{"id":1}]'), []); assert.equal(nextId([]), 1); assert.equal(nextId([{ id: 4 }]), 5);
});

const fake = ({ photo = null, rpc = null } = {}) => { const calls = []; return { calls, storage: { from: b => ({ remove: async p => { calls.push(`${b}:${p}`); return { error: photo }; } }) }, rpc: async n => { calls.push(n); return { error: rpc }; } }; };
test('deleting an account removes the photo first, then the account', async () => {
  const c = fake(); assert.equal(await deleteAccount(c, 'u1'), 'done'); assert.deepEqual(c.calls, ['placement-profile-photos:u1/avatar.webp', 'atlas_delete_my_account']);
});
test('a failed deletion is never reported as done', async () => {
  const c = fake({ photo: {} }); assert.equal(await deleteAccount(c, 'u1'), 'failed'); assert.equal(c.calls.length, 1);
  assert.equal(await deleteAccount(fake({ rpc: { code: 'PGRST202' } }), 'u1'), 'unavailable'); assert.equal(outcome({ code: 'XX' }), 'failed');
});

test('no website tracking, donations, Google sign-in or remote code in the app', () => {
  const html = www('index.html');
  assert.doesNotMatch(html, /sentry|linkedin-consent\.js|licdn|buymeacoffee|google-identity|<script[^>]+src="https:/i);
  for (const f of ['map-basemap.js', 'supabase-cloud.js', 'index.html']) assert.doesNotMatch(www(f), /cdn\.jsdelivr\.net/);
  for (const f of ['sw.js', 'pwa.js', 'linkedin-consent.js', 'google-identity.js', 'pathways', 'supabase', 'research', 'docs', 'tests', 'mobile']) assert.ok(!existsSync(new URL(`www/${f}`, root)), f);
});
test('every file the page asks for is in the app', () => {
  const wanted = [...www('index.html').matchAll(/<(?:script|link)[^>]+(?:src|href)="(?!https?:)\/?([^"?#]+)/g)].map(m => m[1]);
  assert.ok(wanted.length > 50); assert.deepEqual(wanted.filter(f => !existsSync(new URL(`www/${f}`, root))), []);
});
test('the link back from the security check matches everywhere', () => {
  const { appId } = JSON.parse(file('capacitor.config.json')), page = readFileSync(new URL('../app-check.html', root), 'utf8'), key = readFileSync(new URL('../atlas-turnstile.js', root), 'utf8').match(/SITE_KEY='([^']+)'/)[1];
  assert.ok(page.includes(`'${appId}://check?'`)); assert.ok(page.includes(key), 'same check as the website');
  assert.ok(file('app/security-check.js').includes(`'${appId}'`)); assert.ok(file('ios/App/App/Info.plist').includes(`<string>${appId}</string>`)); assert.ok(file('android/app/src/main/AndroidManifest.xml').includes(`android:scheme="${appId}"`));
  assert.ok(file('android/app/build.gradle').includes(appId)); assert.ok(file('ios/App/App.xcodeproj/project.pbxproj').includes(`PRODUCT_BUNDLE_IDENTIFIER = ${appId};`));
});
test('no signing keys or passwords are in the app folder', () => {
  const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '.'], { cwd: fileURLToPath(root) }).toString();
  assert.doesNotMatch(tracked, /\.(p8|p12|jks|keystore|mobileprovision|cer)$/m); assert.ok(readdirSync(new URL('app', root)).length > 4);
});
test('only a person can start a TestFlight upload, and only from main', () => {
  const flow = readFileSync(new URL('../.github/workflows/testflight.yml', root), 'utf8'), triggers = flow.slice(flow.indexOf('\non:'), flow.indexOf('\npermissions:'));
  assert.equal(triggers.trim(), 'on:\n  workflow_dispatch:'); assert.match(flow, /if: github\.ref == 'refs\/heads\/main'/); assert.doesNotMatch(readFileSync(new URL('../.github/workflows/mobile.yml', root), 'utf8'), /secrets\./);
});
test('the privacy page matches what the app contacts and asks for', () => {
  const page = readFileSync(new URL('../privacy.html', root), 'utf8'), section = page.slice(page.indexOf('id="phone-app"'), page.indexOf('<h2>12.'));
  const names = { 'api.maptiler.com': 'MapTiler', 'tile.openstreetmap.org': 'OpenStreetMap', 'api.postcodes.io': 'Postcodes.io', 'api.tfl.gov.uk': 'Transport for London', 'supabase.co': 'Supabase' };
  const code = readdirSync(new URL('www/', root)).filter(f => /\.(js|html)$/.test(f)).map(www).join('\n');
  const hosts = new Set([...code.matchAll(/https:\/\/(?:\w+\.(?=supabase\.co))?((?:api|tile|cdn)\.[a-z.]+[a-z]|supabase\.co)/g)].map(m => m[1]));
  assert.deepEqual([...hosts].sort(), Object.keys(names).sort()); for (const name of Object.values(names)) assert.ok(section.includes(name), `${name} is not in section 11`);
  assert.doesNotMatch(code, /geolocation|sentry-cdn|snap\.licdn/);
  assert.deepEqual([...file('ios/App/App/Info.plist').matchAll(/<key>NS(\w+)UsageDescription/g)].map(m => m[1]).sort(), ['Camera', 'PhotoLibrary']);
  assert.deepEqual([...file('android/app/src/main/AndroidManifest.xml').matchAll(/uses-permission android:name="([^"]+)"/g)].map(m => m[1]), ['android.permission.INTERNET']);
});
