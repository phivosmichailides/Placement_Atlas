/* Runs the built app files in a phone-sized browser. The phone's own features are checked separately on a device. */
const { chromium } = require('playwright'); const assert = require('node:assert/strict'); const http = require('node:http'); const fs = require('node:fs'); const path = require('node:path');
const www = path.join(__dirname, '../www'), site = path.join(__dirname, '../..'), shots = process.env.SHOTS;
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2' };
const serve = dir => new Promise(done => { const s = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[f.split('.').pop()] || 'text/plain' }); r.end(e ? '' : b); }); }).listen(0, 'localhost', () => done([s, `http://localhost:${s.address().port}`])); });
(async () => {
  const [app, base] = await serve(www), [web, siteBase] = await serve(site), browser = await chromium.launch(); let failed = 0;
  const test = async (name, run, width = 393, height = 852) => {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, permissions: ['notifications'] }), page = await context.newPage(), errors = [], asked = [];
    page.setDefaultTimeout(20000); page.on('pageerror', e => errors.push(e.message)); page.on('request', r => asked.push(r.url())); page.on('response', r => { if (r.status() === 404 && r.url().startsWith(base)) errors.push(`missing ${r.url()}`); });
    await context.route(u => u.hostname !== 'localhost', r => r.abort());
    try { await run(page, asked, context); assert.deepEqual(errors, []); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); } finally { await context.close(); }
  };
  const open = async (page, hash = '') => { await page.goto(`${base}/${hash}`); await page.waitForSelector('#results .placement', { state: 'attached' }); };
  const prefs = async page => { await open(page, '#/preferences'); await page.waitForSelector('#atlasAppReminders', { state: 'visible' }); };
  // Makes the page think it is on an iPhone: how large the phone wants its text, and the phone's own features, which only write down what they were asked.
  const phone = (context, size) => context.addInitScript(size => {
    window.phoneText = size; window.asked = [];
    const supports = CSS.supports, style = window.getComputedStyle;
    CSS.supports = (...a) => a[1] === '-apple-system-body' || supports.apply(CSS, a);
    window.getComputedStyle = (e, ...a) => e.hidden && e.tagName === 'SPAN' && e.parentNode === document.documentElement ? { fontSize: `${window.phoneText}px` } : style(e, ...a);
    window.CapacitorCustomPlatform = { name: 'ios', plugins: {} };
    const methods = ['setStyle', 'writeFile', 'share', 'open'].map(name => ({ name, rtype: 'promise' }));
    window.Capacitor = { PluginHeaders: ['SystemBars', 'Filesystem', 'Share', 'Browser'].map(name => ({ name, methods })), nativePromise: async (plugin, method, options) => { window.asked.push([plugin, method, options]); return { uri: 'file:///x' }; } };
  }, size);
  const go = async (page, tab) => { await page.evaluate(t => switchTab(t), tab); await page.waitForTimeout(500); };
  const like = page => page.evaluate(() => { for (let i = 0; i < 4; i++) setMark(placements[i], { status: 'yes' }); state.compare = placements.slice(0, 3).map(p => p.id); save(); });
  const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  const box = (page, q) => page.locator(q).first().evaluate(e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });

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
    test('no words on any screen belong to a website', async (page, asked, context) => {
      await context.addInitScript(() => localStorage.setItem('phivos-onboarding-v1', '1')); await open(page); await page.waitForTimeout(2000); await like(page);
      const banned = /browser|refresh the page|reload the page|pop-ups?\b|placement desk|website|new tab|another tab|researcher|improve this desk|github|linkedin|phivos-|\bpdf\b|install/i, found = new Set();
      const read = async where => { for (const line of await page.evaluate(() => { const own = document.querySelectorAll('body *'), list = document.body.innerText.split('\n'); for (const e of own) if (e.getClientRects().length && !e.closest('.leaflet-container, .placement')) for (const n of ['aria-label', 'title', 'placeholder']) if (e.getAttribute(n)) list.push(e.getAttribute(n)); return list; })) if (banned.test(line)) found.add(`${where}: ${line.trim().slice(0, 120)}`); };
      await read('explore'); for (const tab of ['shortlist', 'compare', 'foryou', 'simulator', 'learn', 'outcome', 'prefs']) { await go(page, tab); await page.evaluate(() => document.querySelectorAll('.panel.active details').forEach(d => { d.open = true; })); await read(tab); }
      assert.equal(await page.locator('.researchPanel, #research').count(), 0); assert.equal(await page.locator('footer a[href^="mailto:"]').count(), 1);
      for (const text of ['Privacy Policy', 'Terms of Service', 'Independent of Oriel, the NHS and GPhC']) assert.ok(await page.locator('footer').getByText(text).first().isVisible(), text);
      await page.evaluate(() => OrielCloud.signIn()); await page.waitForSelector('.cloudDialog'); await read('sign-in');
      assert.deepEqual([...found].filter(x => !/^learn: .*(LinkedIn connections|official website)/.test(x)), []);   // the guidance pages may speak of an employer's website, or of LinkedIn itself
      if (shots) { await page.evaluate(() => { document.querySelector('.cloudOverlay').remove(); scrollTo({ top: 1e6, behavior: 'instant' }); }); await page.waitForTimeout(400); await page.screenshot({ path: `${shots}/app-footer.png` }); }
    }),
    test('files carry the name of the app, and an old backup still opens', async (page, asked, context) => {
      await phone(context, 17); await open(page); await page.waitForTimeout(2000); await like(page); const files = () => page.evaluate(() => window.asked.filter(a => a[1] === 'writeFile').map(a => a[2]));
      await go(page, 'shortlist'); const button = page.locator('#exportRanked'); await page.waitForFunction(() => document.getElementById('exportRanked').dataset.atlasPdfBound); assert.equal((await button.innerText()).trim(), 'Share my shortlist'); await button.click();
      await page.waitForFunction(() => window.asked.some(a => a[0] === 'Share'));
      await page.evaluate(() => { document.getElementById('exportBtn').click(); document.getElementById('backupBtn').click(); }); await page.waitForFunction(() => window.asked.filter(a => a[1] === 'writeFile').length === 3);
      const [list, ...rest] = await files(); assert.equal(list.path, 'Placement Atlas shortlist.html'); assert.match(list.data, /Ranked shortlist/); assert.deepEqual(rest.map(f => f.path).sort(), ['placement-atlas-backup.json', 'placement-atlas-decisions.csv']);
      const backup = rest.find(f => f.path.endsWith('.json')).data, marked = () => page.evaluate(() => Object.values(state.marks).filter(m => m.status === 'yes').length); assert.equal(await marked(), 4);
      await page.evaluate(() => { for (const id of Object.keys(state.marks)) delete state.marks[id]; save(); }); assert.equal(await marked(), 0); page.on('dialog', d => d.accept());
      await page.locator('#restoreInput').setInputFiles({ name: 'phivos-placement-desk-backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) }); await page.waitForFunction(() => Object.values(state.marks).filter(m => m.status === 'yes').length === 4);
    }),
    test('the clock follows the app, not only the phone', async (page, asked, context) => {
      await phone(context, 17); await open(page); const styles = () => page.evaluate(() => window.asked.filter(a => a[0] === 'SystemBars').map(a => a[2].style)); assert.deepEqual([...new Set(await styles())], ['LIGHT']);
      await page.locator('#themeToggle').click(); await page.waitForTimeout(300); assert.equal((await styles()).at(-1), 'DARK');
    }),
    ...[[393, 852], [320, 568]].map(([width, height]) => test(`text follows the phone's size, and everything still fits at ${width}`, async (page, asked, context) => {
      await phone(context, 14); await context.addInitScript(() => localStorage.setItem('phivos-onboarding-v1', '1')); await open(page); await page.waitForTimeout(1500); await like(page);
      const size = () => page.evaluate(() => [document.documentElement.style.getPropertyValue('-webkit-text-size-adjust'), document.documentElement.hasAttribute('data-atlas-large-text')]);
      const height1 = q => page.locator(q).first().evaluate(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getClientRects()[0].height; }), words = '.productIntro p';
      assert.deepEqual(await size(), ['100%', false], 'small text is never made smaller'); const usual = await height1(words);
      await page.evaluate(() => { window.phoneText = 53; document.dispatchEvent(new Event('visibilitychange')); }); await page.waitForTimeout(500);
      assert.deepEqual(await size(), ['135%', true], 'read again on coming back from Settings'); const grown = await height1(words) / usual; assert.ok(grown > 1.25 && grown < 1.45, `grew by ${grown}`);
      const spills = () => page.evaluate(() => {   // words outside their button, or cut off inside it
        const bad = []; for (const b of document.querySelectorAll('button, .btn, .badge, .deadlineBox > *')) { if (!b.getClientRects().length || b.closest('.leaflet-container') || getComputedStyle(b).visibility === 'hidden') continue; const r = document.createRange(); r.selectNodeContents(b); const o = b.getBoundingClientRect(); for (const t of r.getClientRects()) if (t.width > 1 && (t.left < o.left - 2 || t.right > o.right + 2)) { bad.push(`${b.id || b.className}: ${b.textContent.trim().slice(0, 40)}`); break; } } return bad; });
      for (const tab of ['explore', 'shortlist', 'compare', 'foryou', 'simulator', 'learn', 'outcome', 'prefs']) { await go(page, tab); assert.ok(await sideways(page) <= 0, `${tab} is ${await sideways(page)}px too wide`); assert.deepEqual(await spills(), [], tab); }
      const header = await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('.atlasStickyHeader h1')); return { over: r.getBoundingClientRect().right - document.querySelector('.atlasHeaderUtilities').getBoundingClientRect().left, broken: [...document.querySelectorAll('.atlasStickyHeader .atlasTabLabel')].filter(l => { const n = l.firstChild; return n?.nodeType === 3 && n.data.trim().split(/\s+/).some(w => { const i = n.data.indexOf(w), q = document.createRange(); q.setStart(n, i); q.setEnd(n, i + w.length); return q.getClientRects().length > 1; }); }).map(l => l.textContent) }; });
      assert.ok(header.over <= 0, `the name runs ${header.over}px under the buttons`); assert.deepEqual(header.broken, []);
      await go(page, 'explore'); if (shots) await page.screenshot({ path: `${shots}/app-large-${width}.png` });
      await page.locator('#uxDrawerLauncher').click(); await page.waitForTimeout(500); assert.ok(await page.evaluate(() => [...document.querySelectorAll('.uxDrawerItem')].every(e => e.scrollHeight <= e.clientHeight + 1)), 'a saved programme is cut off');
      if (shots) await page.screenshot({ path: `${shots}/app-large-drawer-${width}.png` }); await page.keyboard.press('Escape');
      await page.evaluate(() => document.querySelector('#stats [data-atlas-stat="places"]').click()); await page.waitForTimeout(500); const list = page.locator('.atlasStatCards .placement').first(); await list.scrollIntoViewIfNeeded(); assert.ok(await list.evaluate(e => { let top = 0, bottom = innerHeight; for (let p = e.parentElement; p; p = p.parentElement) if (getComputedStyle(p).overflowY !== 'visible') { const r = p.getBoundingClientRect(); top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom); } return bottom - top; }) > 200, 'no room for the list of programmes');
      if (shots) await page.screenshot({ path: `${shots}/app-large-list-${width}.png` }); await page.locator('.atlasStatClose').click(); await page.waitForTimeout(300);
      await page.evaluate(() => AtlasLazySwipe.request()); await page.waitForSelector('#tinderMode.active .tdSwipeCard'); await page.waitForTimeout(700);
      for (const q of ['#tinderNo', '#tinderYes', '#tinderSuper', '#tdMobileUndo', '#tdOpenLiked']) { const b = await page.locator(q).boundingBox(); assert.ok(b && b.x >= 0 && b.x + b.width <= width + 1 && b.y + b.height <= height + 1, `${q} is off the screen`); } assert.deepEqual(await spills(), [], 'Swipe Mode');
      if (shots) await page.screenshot({ path: `${shots}/app-large-swipe-${width}.png` });
    }, width, height)),
    test('windows and panels stay clear of the clock and the home bar', async (page, asked, context) => {
      await context.addInitScript(() => localStorage.setItem('phivos-onboarding-v1', '1')); await (await context.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34 } }); await open(page); await page.waitForTimeout(2000); await like(page);
      const clear = async (name, q) => { await page.waitForTimeout(500); const b = await box(page, q); assert.ok(b.top >= 62 && b.bottom <= 852 - 34 + 1, `${name}: ${b.top} to ${b.bottom}`); if (shots) await page.screenshot({ path: `${shots}/app-inset-${name}.png` }); };
      await page.evaluate(() => scrollTo({ top: 900, behavior: 'instant' })); await page.waitForTimeout(400); const strip = await page.evaluate(() => [+getComputedStyle(document.body, '::after').zIndex, +getComputedStyle(document.querySelector('.atlasStickyHeader')).zIndex]); assert.ok(strip[0] > strip[1], `the header is drawn over the clock: ${strip}`);
      await page.evaluate(() => document.getElementById('atlasMapExpand').click()); await clear('map', '.atlasMapFocusPanel'); await page.evaluate(() => document.getElementById('atlasMapFocusClose').click());
      await page.evaluate(() => document.getElementById('uxDrawerLauncher').click()); await clear('drawer', '#uxDrawer .uxDrawerHead'); await clear('drawer-list', '#uxDrawer .uxDrawerItems'); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
      await page.evaluate(() => document.querySelector('[data-atlas-footer-action="offers"]').click()); await clear('offer', '.atlasOfferDialog'); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
      await page.evaluate(() => document.querySelector('#stats [data-atlas-stat="places"]').click()); await clear('statistics', '.atlasStatDialog'); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
      await page.evaluate(() => OrielCloud.signIn()); await page.waitForSelector('.cloudDialog'); await clear('sign-in', '.cloudDialog'); await page.evaluate(() => document.querySelector('.cloudOverlay').remove());
      await page.evaluate(() => AtlasLazySwipe.request()); await page.waitForSelector('#tinderMode.active .tdSwipeCard'); await page.waitForTimeout(500); await page.evaluate(() => document.getElementById('tdOpenLiked').click()); await clear('swipe-saved', '#tdDecisionDrawer .tdDrawerHeader'); await clear('swipe-saved-list', '#tdDrawerItems');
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
