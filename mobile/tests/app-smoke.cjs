/* Runs the built app files in a phone-sized browser. The phone's own features are checked separately on a device. */
const { chromium } = require('playwright'); const assert = require('node:assert/strict'); const http = require('node:http'); const fs = require('node:fs'); const path = require('node:path');
const www = path.join(__dirname, '../www'), site = path.join(__dirname, '../..'), shots = process.env.SHOTS;
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2' };
const serve = dir => new Promise(done => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[f.split('.').pop()] || 'text/plain' }); r.end(e ? '' : b); }); }).listen(0, 'localhost', () => done([s, `http://localhost:${s.address().port}`])); });
(async () => {
  const [app, base] = await serve(www), [web, siteBase] = await serve(site), browser = await chromium.launch(); let failed = 0;
  const test = async (name, run) => {
    const context = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, permissions: ['notifications'] }), page = await context.newPage(), errors = [], asked = [];
    page.setDefaultTimeout(20000); page.on('pageerror', e => errors.push(e.message)); page.on('request', r => asked.push(r.url())); page.on('response', r => { if (r.status() === 404 && r.url().startsWith(base)) errors.push(`missing ${r.url()}`); });
    await context.route(u => u.hostname !== 'localhost', r => r.abort());
    try { await run(page, asked, context); assert.deepEqual(errors, []); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); } finally { await context.close(); }
  };
  const open = async (page, hash = '') => { await page.goto(`${base}/${hash}`); await page.waitForSelector('#results .placement', { state: 'attached' }); };
  const prefs = async page => { await open(page, '#/preferences'); await page.waitForSelector('#atlasAppReminders', { state: 'visible' }); };
  await Promise.all([
    test('opens with programmes, fits the screen, and contacts no trackers', async (page, asked) => {
      await open(page); await page.waitForTimeout(2500);
      assert.ok(await page.locator('#results .placement').count() > 10); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      assert.deepEqual(asked.filter(u => /sentry|licdn|linkedin|jsdelivr|accounts\.google|\/sw\.js/.test(u)), []); assert.equal(await page.locator('#atlasCookieNotice, a[href*=buymeacoffee]').count(), 0);
      if (shots) await page.screenshot({ path: `${shots}/app-home.png` });
    }),
    test('keeps clear of the clock and camera on a full-screen phone', async (page, asked, context) => {
      await (await context.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34 } }); await open(page); await page.waitForTimeout(1500);
      const box = q => page.locator(q).first().boundingBox(), header = await box('header.top'), intro = await box('.productIntro'); assert.ok(header.y >= 62, `header at ${header.y}`); assert.ok(intro.y >= header.y + header.height, 'the header covers the introduction');
      if (shots) { await page.mouse.wheel(0, 900); await page.waitForTimeout(800); await page.screenshot({ path: `${shots}/app-inset.png` }); }
    }),
    test('reminders: refuses a past date, adds, survives reopening, removes', async page => {
      await prefs(page); const card = page.locator('#atlasAppReminders'), add = card.getByRole('button', { name: 'Add reminder' }), day = new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10);
      await card.getByLabel('What for').fill('<b>Offer</b>'); await card.getByLabel('Date').fill('2020-01-01'); await add.click(); assert.match(await card.innerText(), /in the future/);
      await card.getByLabel('Date').fill(day); await add.click(); await card.getByText('Reminder added.').waitFor(); assert.match(await card.locator('li').innerText(), /<b>Offer<\/b>/);
      if (shots) { await card.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${shots}/app-reminders.png` }); }
      await prefs(page); assert.equal(await card.locator('li').count(), 1); await card.getByRole('button', { name: /Remove reminder/ }).click(); await card.getByText('Reminder removed.').waitFor(); assert.equal(await card.locator('li').count(), 0);
    }),
    test('signed out: no delete button, no install button', async page => { await prefs(page); assert.ok(!await page.locator('#atlasAppAccount').isVisible()); assert.ok(!await page.locator('#installAppBtn').isVisible()); }),
    test('signed in: deletion asks first, and a refusal is not shown as done', async page => {
      await prefs(page); await page.evaluate(() => { const calls = window.calls = []; const old = window.PlacementAtlasAccount || {}; window.PlacementAtlasAccount = { ...old, getUser: () => ({ id: 'u1', email: 'a@example.com' }), getClient: () => ({ storage: { from: () => ({ remove: async () => { calls.push('photo'); return {}; } }) }, rpc: async () => { calls.push('account'); return { error: { code: 'PGRST202' } }; }, auth: { signOut: async () => calls.push('signout') } }) }; const c = document.getElementById('atlasAppAccount'); c.hidden = false; });
      const card = page.locator('#atlasAppAccount'); await card.getByRole('button', { name: 'Delete my account' }).click(); assert.deepEqual(await page.evaluate(() => window.calls), []);
      if (shots) { await card.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${shots}/app-account.png` }); }
      await card.getByRole('button', { name: 'Keep my account' }).click(); await card.getByRole('button', { name: 'Delete my account' }).click(); await card.getByRole('button', { name: 'Delete permanently' }).click(); await card.getByText('isn’t switched on yet').waitFor();
      assert.deepEqual(await page.evaluate(() => window.calls), ['photo', 'account']);
    }),
    test('sign-in offers email only', async page => {
      await open(page); await page.evaluate(() => window.OrielCloud.signIn()); await page.waitForSelector('#cloudPasswordForm, .cloudDialog'); assert.ok(!await page.locator('#cloudGoogleRegion').isVisible()); assert.ok(!await page.locator('#cloudAuthDivider').isVisible()); await page.getByText('A quick security check opens when you continue.').waitFor();
      if (shots) await page.screenshot({ path: `${shots}/app-signin.png` });
    }),
    test('security check page returns the result to the app, and only when the app asked', async (page, asked, context) => {
      await context.unroute(u => u.hostname !== 'localhost').catch(() => {}); await context.route('https://challenges.cloudflare.com/**', r => r.fulfill({ contentType: 'text/javascript', body: `window.turnstile={render:(s,o)=>setTimeout(()=>o.callback('0.'+'a'.repeat(40)),20)};window.atlasCheckReady();` }));
      const state = '11111111-2222-4333-8444-555555555555'; await page.goto(`${siteBase}/app-check.html?action=login&state=${state}`); await page.waitForSelector('#back', { state: 'visible' });
      const link = new URL(await page.getAttribute('#back', 'href')); assert.equal(link.protocol, 'uk.co.placementatlas.app:'); assert.equal(link.searchParams.get('state'), state); assert.match(link.searchParams.get('token'), /^0\.a+$/);
      await page.goto(`${siteBase}/app-check.html?action=login`); assert.match(await page.innerText('#message'), /from the Placement Atlas app/); assert.ok(!await page.locator('#back').isVisible());
    }),
  ]);
  await browser.close(); app.close(); web.close(); console.log(failed ? `${failed} failed` : 'All passed'); process.exit(failed ? 1 : 0);
})();
