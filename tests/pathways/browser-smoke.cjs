/* Whole-journey checks in a real browser, using only the data that is in the repository.
 *   node tests/pathways/browser-smoke.cjs            (AXE=/path/to/axe.min.js adds accessibility checks)
 * Each group runs in its own browser profile, side by side. */
const { chromium } = require('playwright');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const ROOT = path.resolve(__dirname, '../..'), FIXTURE = path.join(__dirname, 'fixtures/fictional-oriel-style.xlsx');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
/* `release` can hand out the same files as if they were another version, or refuse some of them, to rehearse an update. */
const serve = (release = {}) => http.createServer((q, r) => {
  if (release.down || release.refuse?.(q.url)) { q.socket.destroy(); return; }
  let file = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (file.endsWith('/')) file += 'index.html';
  const full = path.join(ROOT, file);
  if (!full.startsWith(ROOT + path.sep) || file.includes('/held/') || !fs.existsSync(full) || !fs.statSync(full).isFile()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPES[path.extname(full)] || 'text/plain', 'cache-control': `max-age=${/[?&]v=/.test(q.url) ? 31536000 : /\.(js|css)$/.test(file) ? 14400 : 600}` }); // as on the live site 
  if (release.version && file.startsWith('/pathways/') && /\.(html|js)$/.test(file) && !release.old?.(q.url)) r.end(fs.readFileSync(full, 'utf8').replaceAll(VERSION, release.version)); else fs.createReadStream(full).pipe(r);
}), listen = s => new Promise(done => s.listen(0, '127.0.0.1', () => done(`http://127.0.0.1:${s.address().port}`)));
const server = serve(), VERSION = /const VERSION = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'pathways/sw.js'), 'utf8'))[1];
let browser; const passed = [];
async function group(name, { browserCache, ...options }, work) {
  // Each group has its own server, so it can really be stopped: older Playwright versions leave a service worker online when they are told to go offline.
  const release = {}, own = serve(release), base = await listen(own), context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', acceptDownloads: true, ...options }), page = await context.newPage(), errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(`${e.stack || e.message} on ${page.url()}`)); page.on('console', m => { if (m.type() === 'error' && !/404|ERR_FAILED|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  // Playwright turns the browser's own cache off when requests are routed.
  if (!browserCache) await context.route(/tile\.openstreetmap\.org/, r => r.abort());
  if (!browserCache) await context.route(/api\.postcodes\.io/, r => /BS2/.test(r.request().url()) ? r.fulfill({ json: { status: 200, result: { postcode: 'BS2 8AE', outcode: 'BS2', latitude: 51.458, longitude: -2.596 } }, headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ status: 404, json: { status: 404, error: 'Postcode not found' }, headers: { 'access-control-allow-origin': '*' } }));
  const t = { page, context, base, release, offline: async on => { release.down = on; if (on) own.closeAllConnections(); await context.setOffline(on); }, go: async (hash, wait = 'h1') => { await page.goto(`${base}/pathways/${hash}`); await page.waitForSelector(wait); },
    ok: (value, text) => { assert.ok(value, `${name}: ${text}`); passed.push(`${name}: ${text}`); } };
  try { await work(t); assert.deepEqual(errors, [], `${name}: page errors`); } catch (e) { e.message = `[${name}] ${e.message}`; await page.screenshot({ path: path.join(require('node:os').tmpdir(), `pathways-${name.replace(/\W+/g, '-')}.png`) }).catch(() => {}); throw e; } finally { await context.close(); own.closeAllConnections(); own.close(); }
}
const stage = async (t, profession, id) => { await t.go(`#/${profession}/overview`); await t.page.click(`[data-act=stage][data-id=${id}]`); await t.page.waitForSelector('.path'); };
const save = async (page, click) => { const [d] = await Promise.all([page.waitForEvent('download'), click()]); return fs.readFileSync(await d.path(), 'utf8'); };

const groups = {
  'schools': [{}, async t => {
    const p = t.page; await stage(t, 'medicine', 'applied'); t.ok((await p.textContent('.hero')).includes('10 February 2027'), 'the school deadline leads the overview');
    await t.go('#/medicine/explore'); t.ok(/18 foundation schools/.test(await p.textContent('.found')), 'all 18 schools are listed'); t.ok(await p.locator('.range').count() === 0, 'no score before preferences are set');
    await p.fill('[name=q]', 'cardiff'); await p.waitForFunction(() => document.querySelectorAll('.card').length === 1); t.ok(await p.evaluate(() => document.activeElement.name) === 'q', 'search keeps focus while results change'); await p.getByRole('link', { name: 'Clear filters' }).click(); await p.waitForFunction(() => document.querySelectorAll('.card').length === 18);
    await t.go('#/medicine/preferences?kind=schools'); await p.fill('[name=postcode]', 'ZZ1 1ZZ'); await p.click('[data-form=home] button'); await p.waitForSelector('#home-error'); t.ok(await p.inputValue('[name=postcode]') === 'ZZ1 1ZZ', 'a wrong postcode is explained and kept');
    await p.fill('[name=postcode]', 'bs2 8ae'); await p.click('[data-form=home] button.primary'); await p.getByText('Distances start from').waitFor(); t.ok(!/BS2 ?8AE/i.test(await p.evaluate(() => localStorage.getItem("atlas-pathways-v1:medicine"))), 'the full postcode is not stored');
    await p.getByRole('button', { name: 'Within 50 miles' }).click(); await p.getByRole('button', { name: 'England', exact: true }).click(); await p.getByRole('link', { name: 'See foundation schools' }).click(); await p.waitForSelector('.range');
    t.ok(/Severn/.test(await p.locator('.card h2').first().textContent()), 'the nearest school ranks first for someone in Bristol'); t.ok(await p.locator('.card .why').count() > 10, 'cards say why');
    for (let i = 0; i < 3; i++) await p.locator('.card').nth(i).getByRole('button', { name: 'Add to ranking' }).click();
    await t.go('#/medicine/ranking?kind=schools'); const names = () => p.locator('.ranked .what b').allTextContents(), before = await names();
    await p.locator('[data-act=down]').first().focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(100); const after = await names(); t.ok(after[0] === before[1] && after[1] === before[0], 'the keyboard can reorder'); t.ok(/down-/.test(await p.evaluate(() => document.activeElement.dataset.key || '')), 'focus follows the item that moved');
    await p.fill('.pos >> nth=2', '1'); await p.keyboard.press('Tab'); await p.waitForTimeout(100); t.ok((await names())[0] === before[2], 'typing a number moves an item'); await p.getByRole('button', { name: 'Undo' }).click(); t.ok((await names())[0] === after[0], 'undo works');
    await p.locator('.note').first().fill('=HYPERLINK("x")'); await p.keyboard.press('Tab'); const csv = await save(p, () => p.getByRole('button', { name: 'Download spreadsheet' }).click()); t.ok(csv.includes(`"'=HYPERLINK`), 'the spreadsheet cannot run typed formulas'); t.ok(csv.split('\r\n')[1].startsWith('"1","' + after[0]), 'the spreadsheet keeps the order');
    await p.reload(); await p.waitForSelector('.ranked'); t.ok((await names())[0] === after[0], 'the order survives a reload');
    await t.go('#/dentistry/ranking', '.stages'); t.ok(/Where are you up to/.test(await p.textContent('h1')), 'dentistry starts fresh');
  }],
  'groups and programmes': [{}, async t => {
    const p = t.page; await stage(t, 'medicine', 'school'); await p.selectOption('[name=schoolId]', { label: 'Northern Ireland' }); t.ok(!(await p.textContent('.path')).includes('Group'), 'Northern Ireland has no group step'); await p.selectOption('[name=schoolId]', { label: 'Severn' }); t.ok((await p.textContent('.path')).includes('Group'), 'Severn has a group step');
    await t.go('#/medicine/explore?kind=programmes'); t.ok(/not open yet/.test(await p.textContent('.empty')), 'an honest empty state when no list is held');
    await p.getByRole('button', { name: 'Try it with sample data' }).click(); await p.waitForSelector('.sample-bar'); t.ok(await p.locator('.card').count() === await p.locator('.card.is-sample').count() && /Sample, not real/.test(await p.textContent('.card')), 'every sample card is marked');
    await p.locator('.card h2 a').first().click(); await p.getByText('Your two years').waitFor(); t.ok(await p.locator('.posts li').count() >= 6 && await p.locator('.map').count() === 0, 'timeline shown, and no map for made-up hospitals'); await p.getByRole('button', { name: 'Add to ranking' }).click();
    await t.go('#/medicine/ranking?kind=programmes'); t.ok(await p.locator('.ranked li').count() === 1, 'sample choices have their own list'); await p.getByRole('button', { name: 'Back to real data' }).click(); t.ok(await p.locator('.ranked li').count() === 0, 'sample choices do not enter the real list');
  }],
  'load a file': [{}, async t => {
    const p = t.page; await stage(t, 'medicine', 'school'); await p.selectOption('[name=schoolId]', { label: 'Severn' }); await t.go('#/medicine/import');
    const load = async () => { await p.setInputFiles('[name=file]', FIXTURE); await p.getByRole('heading', { name: 'Check the columns' }).waitFor(); }; await load();
    t.ok(await p.locator('[name=code]').evaluate(s => s.selectedOptions[0].textContent) === 'Programme Code', 'columns are guessed'); t.ok(/2 programmes found/.test(await p.textContent('main')) && /4 things to check/.test(await p.textContent('main')), 'problems are listed'); t.ok(await p.inputValue('[name=pendingschool]') !== '', 'the matched school is offered');
    await p.selectOption('[name=code]', ''); await p.selectOption('[name=title]', ''); await p.waitForSelector('.error'); await p.selectOption('[name=code]', { label: 'Programme Code' }); await p.selectOption('[name=title]', { label: 'Programme Title' }); await p.getByRole('button', { name: 'Load 2 programmes' }).click(); await p.waitForSelector('.card'); t.ok(/2 programmes in Severn/.test(await p.textContent('.found')) && /Your file/.test(await p.textContent('.card')), 'programmes appear as "your file"');
    await p.locator('.card').first().getByRole('button', { name: 'Add to ranking' }).click(); await p.reload(); await p.waitForSelector('.card'); t.ok(await p.locator('.btn.on').count() === 1, 'file and ranking survive a reload'); t.ok(!(await p.evaluate(() => JSON.stringify(localStorage))).includes('Northmoor'), 'the file is not in localStorage, which other code reads');
    await t.go('#/medicine/import'); await load(); await p.getByRole('button', { name: 'Load 2 programmes' }).click(); await p.getByText('nothing changed').waitFor(); await t.go('#/medicine/ranking?kind=programmes'); t.ok(await p.locator('.ranked li:not(.gone)').count() === 1, 'loading a newer copy keeps the ranking');
    await t.go('#/medicine/import'); await p.setInputFiles('[name=file]', { name: 'bad.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from('this is not a spreadsheet file') }); await p.waitForSelector('.error'); t.ok(/not a readable/.test(await p.textContent('.error')), 'a bad file is explained');
    await p.setInputFiles('[name=file]', { name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('Programme Code,Group,Placement 1\n<img src=x onerror=alert(1)>,<b>g</b>,GP\n') }); await p.getByText('1 programme found').waitFor(); t.ok(await p.locator('main img').count() === 0, 'text in a file is never run as code');
  }],
  'delete everything': [{}, async t => {
    const p = t.page, kept = () => p.evaluate(async () => { const db = await new Promise(r => { const q = indexedDB.open('atlas-pathways'); q.onsuccess = () => r(q.result); }), n = db.objectStoreNames.contains('imports') ? await new Promise(r => { const q = db.transaction('imports').objectStore('imports').count(); q.onsuccess = () => r(q.result); }) : 0; db.close(); return n; });
    await stage(t, 'medicine', 'school'); await p.selectOption('[name=schoolId]', { label: 'Severn' }); await t.go('#/medicine/import'); await p.setInputFiles('[name=file]', FIXTURE); await p.getByRole('button', { name: 'Load 2 programmes' }).click(); await p.waitForSelector('.card'); t.ok(await kept() === 1, 'a loaded file is kept on the device');
    await p.evaluate(() => localStorage.setItem('atlas-pathways-v1:medicine:unreadable', 'x')); await t.go('#/medicine/data'); p.on('dialog', d => d.accept()); await p.getByRole('button', { name: 'Delete everything' }).click(); await p.getByText('Where are you up to?').waitFor();
    t.ok(await kept() === 0 && await p.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith('atlas-pathways-v1:medicine'))), 'choices, loaded files and unreadable copies are gone'); await p.reload(); await p.getByText('Where are you up to?').waitFor();
    await stage(t, 'medicine', 'applied'); await p.evaluate(() => { IDBObjectStore.prototype.clear = () => { throw new Error('no'); }; }); await t.go('#/medicine/import'); await p.setInputFiles('[name=file]', FIXTURE); await p.getByRole('button', { name: 'Load 2 programmes' }).click(); await p.waitForSelector('.card'); await t.go('#/medicine/data'); await p.getByRole('button', { name: 'Delete everything' }).click();
    await p.getByRole('alert').getByText('would not remove loaded files').waitFor(); t.ok(await kept() === 1, 'if the browser refuses, the page says so');
    t.ok(await p.locator('footer a[href^="/privacy.html"]').count() === 1 && fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8').includes('id="medicine-dentistry"'), 'every page links to the privacy section');
  }],
  'delete with two tabs': [{}, async t => {
    const p = t.page, q = await t.context.newPage(), saved = () => p.evaluate(() => localStorage.getItem('atlas-pathways-v1:dentistry') || ''); p.on('dialog', d => d.accept()); q.setDefaultTimeout(8000);
    const add = async (name, place) => { await p.fill('[name=trainer]', name); await p.fill('[name=place]', place); await p.getByRole('button', { name: 'Add', exact: true }).click(); };
    await stage(t, 'dentistry', 'scotland'); await t.go('#/dentistry/scotland'); await add('Trainer One', 'Perth'); await p.waitForSelector('.visit'); await q.goto(`${t.base}/pathways/#/dentistry/scotland`); await q.waitForSelector('.visit');
    // The second tab misses the message, as a sleeping tab on a phone can.
    await q.evaluate(() => addEventListener('storage', e => e.stopImmediatePropagation(), true)); const wipe = async () => { await t.go('#/dentistry/data'); await p.getByRole('button', { name: 'Delete everything' }).click(); await p.getByText('Where are you up to?').waitFor(); }; await wipe();
    await q.evaluate(() => document.querySelector('[data-act=trainer-rank]')?.click()); await q.getByText('Where are you up to?').waitFor(); t.ok(!(await saved()).includes('Trainer One'), 'an old tab cannot bring deleted choices back');
    let answer; await t.context.route(/api\.postcodes\.io/, async r => { await new Promise(f => { answer = f; }); await r.fulfill({ json: { status: 200, result: { latitude: 56.4, longitude: -3.4 } }, headers: { 'access-control-allow-origin': '*' } }); });
    await stage(t, 'dentistry', 'scotland'); await t.go('#/dentistry/scotland'); await add('Trainer Late', 'PH1 5AA'); for (let i = 0; i < 50 && !answer; i++) await p.waitForTimeout(50); await wipe(); answer(); await p.waitForTimeout(400); t.ok(!(await saved()).includes('Trainer Late'), 'a slow lookup does not bring a trainer back');
  }],
  'dentistry': [{}, async t => {
    const p = t.page; await stage(t, 'dentistry', 'applied'); await t.go('#/dentistry/explore?kind=schemes'); t.ok(/70 schemes/.test(await p.textContent('.found')), 'schemes are listed'); await p.selectOption('[name=sort]', 'filled'); await p.waitForTimeout(100); await p.locator('.card h2 a').first().click(); await p.waitForSelector('.ranks');
    const text = await p.textContent('main'); t.ok(/not your chance this year/.test(text) && /1\. Scheme/.test(text) && /do not hold a practice list/.test(text), 'scheme page keeps scheme and practice apart');
    await t.go('#/dentistry/explore?kind=practices'); await p.getByRole('button', { name: 'Try it with sample data' }).click(); await p.waitForSelector('.card'); const locked = p.locator('.card', { hasNot: p.getByRole('button', { name: 'Add to ranking' }) }); t.ok(await locked.count() >= 1, 'practices outside general allocation cannot be ranked'); await p.locator('.card h2 a').first().click(); await p.waitForSelector('.have'); t.ok(/It does not mean no/.test(await p.textContent('main')), 'missing facilities read as unknown');
    await t.go('#/dentistry/scotland'); for (let i = 1; i <= 8; i++) { await p.fill('[name=trainer]', `Trainer ${i}`); await p.fill('[name=place]', 'Perth'); await p.getByRole('button', { name: 'Add', exact: true }).click(); await p.waitForFunction(n => document.querySelectorAll('.visit').length === n, i); }
    for (let i = 0; i < 8; i++) await p.locator('[data-act=trainer-rank]').nth(i).click(); await p.waitForSelector('[role=alert]'); t.ok(/7 of 7/.test(await p.textContent('main')) && await p.locator('.ranked li').count() === 7, 'Scotland stops at seven trainers');
    await t.go('#/dentistry/allocation'); const outcome = () => p.textContent('.outcome'), first = await outcome(); await p.locator('[name=trialrank]').fill('80'); await p.waitForTimeout(50); t.ok(first !== await outcome(), 'the teaching example responds');
  }],
  'backup': [{}, async t => {
    const p = t.page; await stage(t, 'medicine', 'applied'); await t.go('#/medicine/explore'); await p.locator('.card').first().getByRole('button', { name: 'Add to ranking' }).click(); await t.go('#/medicine/data'); const file = await save(p, () => p.getByRole('button', { name: 'Download a copy' }).click()); p.on('dialog', d => d.accept());
    await p.getByRole('button', { name: 'Delete everything' }).click(); await p.getByText('Where are you up to?').waitFor(); await t.go('#/medicine/data'); await p.setInputFiles('[name=restore]', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(file) }); await p.getByRole('alert').getByText('Backup restored').waitFor(); await t.go('#/medicine/ranking?kind=schools'); t.ok(await p.locator('.ranked li').count() === 1, 'backup, delete and restore');
    await stage(t, 'dentistry', 'applied'); await t.go('#/dentistry/data'); await p.setInputFiles('[name=restore]', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(file) }); await p.getByRole('alert').getByText('That backup is for medicine').waitFor(); t.ok(true, 'a medicine backup is refused in dentistry');
  }],
  'on a phone': [{ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, async t => {
    const p = t.page, inView = async sel => { const b = await p.locator(sel).boundingBox(); return b && b.x >= 0 && b.x + b.width <= 391 && b.y >= 0 && b.y + b.height <= 845; }, add = p.locator('.card').getByRole('button', { name: 'Compare', exact: true });
    await stage(t, 'medicine', 'applied'); await t.go('#/medicine/explore'); for (let i = 0; i < 4; i++) { await add.first().click(); await p.waitForFunction(n => document.querySelectorAll('.card [data-act=compare][aria-pressed=true]').length === n, i + 1); }
    await add.last().click(); await p.locator('.toast').waitFor(); t.ok(await inView('.toast'), 'a message is on screen wherever the page is scrolled to'); await p.getByRole('button', { name: 'Close' }).click(); t.ok(await p.locator('.toast').count() === 0, 'and can be closed');
    await t.go('#/medicine/compare'); const table = await p.textContent('.compare'); t.ok((table.match(/\(2026\)/g) || []).length === 8, 'past figures carry their year'); await p.evaluate(() => { document.querySelector('.scroll').scrollLeft = 200; }); t.ok(await inView('.compare tbody tr:first-child th'), 'row names stay in view'); await t.go('#/medicine/data'); t.ok(await inView('.tabs [aria-current]'), 'the current tab is in view');
    await stage(t, 'dentistry', 'scotland'); await t.go('#/dentistry/scotland'); await p.fill('[name=trainer]', 'Trainer One'); await p.getByRole('button', { name: 'Add', exact: true }).click(); await p.locator('.visit').waitFor(); const [a, b] = [await p.locator('.visit [name=when]').boundingBox(), await p.locator('.visit [name=state]').boundingBox()];
    t.ok(a.x + a.width <= b.x || a.y + a.height <= b.y, 'the visit date is not covered'); await p.fill('.visit [name=when]', '2027-05-24T10:00'); await p.locator('.visit [name=when]').blur(); t.ok(await p.getByRole('button', { name: 'Add visits to my calendar' }).count() === 1, 'a Scottish visit can go in a calendar'); await t.go('#/dentistry/visits'); t.ok(/Trainer One/.test(await p.textContent('.visits')), 'and is on the Visits page');
  }],
  'nothing misleading': [{}, async t => {
    const p = t.page; await p.goto(`${t.base}/pathways/`); await p.evaluate(() => localStorage.setItem('atlas-pathways-v1:medicine', JSON.stringify({ stage: 'school', schoolId: 'med:ukfp:2027:northern-ireland' })));
    await p.goto(`${t.base}/pathways/?ni#/medicine/explore`); await p.waitForSelector('.empty'); t.ok(/Northern Ireland you rank programmes from midday on 25 February/.test(await p.textContent('.empty')) && await p.locator('.segments').getByText('Groups').count() === 0, 'Northern Ireland is not sent to groups');
    await p.evaluate(() => localStorage.clear()); await p.goto(`${t.base}/pathways/?fresh`);
    await stage(t, 'medicine', 'applied'); await t.go('#/medicine/explore?kind=groups'); t.ok(/25 February to midday on 10 March 2027/.test(await p.textContent('.empty')), 'groups have their own dates'); await t.go('#/medicine/ranking?kind=schools'); t.ok(/Put all 18 in order/.test(await p.textContent('.page-head')), 'every school has to be ranked');
    await p.goto(`${t.base}/pathways/#/medicine/explore?kind=programmes`); await p.getByRole('button', { name: 'Try it with sample data' }).click(); await p.waitForSelector('.sample-bar'); await p.locator('.segments').getByText('Foundation schools').click(); await p.locator('.sample-bar').waitFor({ state: 'detached' }); t.ok(await p.locator('.sample-bar').count() === 0 && await p.locator('.card').count() === 18, 'real schools are never under the sample banner');
    await stage(t, 'dentistry', 'applied'); await t.go('#/dentistry/preferences'); t.ok(await p.locator('[name=postcode]').count() === 0 && !/How far from home/.test(await p.textContent('main')), 'no postcode is asked for while it cannot be used');
  }],
  'storage': [{}, async t => {
    const p = t.page, note = p.getByText('This browser is not letting the page save'), live = 'http://placementatlas.co.uk/pathways/';
    await p.goto(`${live}?beta=on#/medicine/overview`); await p.locator('.stages button').first().click(); await p.getByText('Next date').waitFor(); await p.evaluate(() => { let n = 1e6; for (let i = 0; n > 0; i++) try { localStorage.setItem(`fill${i}`, 'x'.repeat(n)); } catch { n = Math.floor(n / 2); } });
    await p.goto(`${live}?full#/medicine/explore`); await p.locator('.card').first().getByRole('button', { name: 'Add to ranking' }).click(); await note.waitFor(); t.ok(true, 'when storage is full, saved choices and the invite still work and the page says it cannot save'); await p.goto(`${live}?beta=off`); await p.getByText('Not open yet.').first().waitFor(); t.ok(await p.evaluate(() => localStorage.getItem('atlas-pathways-beta')) === null, 'and the invite can be removed');
    await p.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } })); await p.goto(`${live}?beta=on&blocked#/medicine/overview`); await p.locator('.stages button').first().click(); await note.waitFor(); t.ok(await p.getByText('Next date').count() === 1, 'when storage is blocked, the page works for the visit and says so');
  }],
  'live site': [{}, async t => {
    const p = t.page, at = 'http://placementatlas.co.uk/pathways/', closed = async (hash, name) => { await p.goto(at + hash); await p.getByRole('heading', { name: `${name} is not open yet` }).waitFor(); }; p.on('dialog', d => d.accept());
    await closed('#/medicine/overview', 'Medicine'); await closed('#/dentistry/explore', 'Dentistry'); t.ok(await p.locator('.tabs, .test-bar, [data-act=wipe]').count() === 0, 'without an invite link both are closed'); await p.goto(`${at}#/`); await p.waitForSelector('.choices'); t.ok(await p.getByText('Not open yet.').count() === 2, 'the front page says so too');
    await p.goto(`${at}?beta=on`); await p.waitForSelector('.choices'); t.ok(await p.getByText('Not open yet.').count() === 0, 'the invite link opens both'); await p.getByRole('link', { name: /^Medicine Foundation/ }).click(); await p.locator('.stages button').first().click(); await p.getByText('Test version.').waitFor();
    await p.goto(`${at}#/dentistry/overview`); await p.waitForFunction(() => document.querySelector('.stages')?.textContent.includes('DFT')); t.ok((await p.getAttribute('.test-bar a', 'href')).startsWith('mailto:'), 'later visits need no link, and testers can report back');
    await p.goto(`${at}?beta=off#/medicine/overview`); await p.getByRole('heading', { name: 'Medicine is not open yet' }).waitFor(); const file = await save(p, () => p.getByRole('button', { name: 'Download a copy' }).click()); t.ok(JSON.parse(file).state.stage, 'after closing, saved choices can still be downloaded');
    await p.getByRole('button', { name: 'Delete everything' }).click(); await p.locator('[data-act=wipe]').waitFor({ state: 'detached' }); t.ok(await p.evaluate(() => localStorage.getItem('atlas-pathways-v1:medicine')) === null && await p.getByRole('alert').count() === 0, 'and deleted');
  }],
  'versions': [{}, async t => {
    const p = t.page, asked = []; p.on('request', r => { const u = new URL(r.url()); if (/^\/pathways\/.+\.(js|css|json)$/.test(u.pathname) && !u.pathname.includes('/held/')) asked.push(u); });
    await t.go('#/medicine/overview', '.stages'); await t.go('#/dentistry/overview'); await p.waitForFunction(() => document.querySelector('.stages')?.textContent.includes('DFT'));
    const plain = asked.filter(u => !u.searchParams.get('v')).map(u => u.pathname), versions = new Set(asked.map(u => u.searchParams.get('v')));
    t.ok(asked.some(u => u.pathname.endsWith('/dentistry.json')) && asked.length > 25, 'code, styles and data were all asked for'); assert.deepEqual(plain, []); t.ok(versions.size === 1, 'every file is asked for with the same version');
  }],
  'offline': [{ serviceWorkers: 'allow' }, async t => {
    const p = t.page; await stage(t, 'medicine', 'applied'); await t.go('#/medicine/explore'); await p.waitForFunction(() => navigator.serviceWorker.controller); await p.reload(); await p.waitForSelector('.card'); await t.offline(true); await p.reload(); await p.waitForSelector('.card'); t.ok(await p.locator('.card').count() === 18, 'works offline, and does not fall back to the pharmacy page');
    t.ok((await p.evaluate(async () => (await navigator.serviceWorker.getRegistration()).scope)).endsWith('/pathways/'), 'its worker covers this folder only');
  }],
  'update': [{ serviceWorkers: 'allow', browserCache: true }, async t => {
    const p = t.page, { release } = t; p.setDefaultTimeout(30000);
    const names = () => p.evaluate(() => caches.keys()), cdp = await t.context.newCDPSession(p), open = async (hash, base = t.base) => { await p.goto('about:blank'); await cdp.send('ServiceWorker.stopAllWorkers'); /* as after closing the browser */ await p.goto(`${base}/pathways/${hash}`); }, app = () => p.evaluate(() => document.querySelector('script[type=module]').src);
    await cdp.send('ServiceWorker.enable'); const mixed = serve({ version: 'next', old: url => url.includes('/sw.js') });
    try {
      await open('#/medicine/overview', await listen(mixed)); await p.waitForSelector('.stages');
      t.ok(await p.evaluate(async () => { const r = await navigator.serviceWorker.register('sw.js'), w = r.installing || r.waiting || r.active; if (!w) return false; while (!['redundant', 'activated'].includes(w.state)) await new Promise(f => setTimeout(f, 50)); return w.state === 'redundant'; }) && (await names()).length === 0, 'an old worker beside a new page is not installed');
    } finally { mixed.closeAllConnections(); mixed.close(); }
    await open('#/medicine/overview'); await p.waitForFunction(() => navigator.serviceWorker.controller); t.ok((await names()).join() === `atlas-pathways-${VERSION}`, 'the first version is saved');
    release.version = 'next'; release.refuse = url => !/\/pathways\/$/.test(url); await open('#/medicine/overview'); t.ok((await app()).endsWith('v=next'), 'a saved page does not hide the new one, and then the connection drops');
    await t.offline(true); await open('#/medicine/overview'); await p.waitForSelector('.stages'); t.ok((await app()).endsWith(VERSION), 'the complete older copy still opens offline');
    await t.offline(false); delete release.refuse; await open('#/medicine/overview'); for (let i = 0; i < 100 && (await names()).join() !== 'atlas-pathways-next'; i++) await p.waitForTimeout(100); t.ok((await names()).join() === 'atlas-pathways-next', 'back online, the new version replaces the old one');
    await t.offline(true); await open('#/dentistry/overview'); await p.waitForSelector('.stages'); t.ok((await app()).endsWith('v=next') && /DFT/.test(await p.textContent('.stages')), 'and opens offline');
  }],
  'offline after pharmacy': [{ serviceWorkers: 'allow' }, async t => {
    // Someone who already uses pharmacy has its worker, which answers for the whole site until ours is installed.
    const p = t.page, cached = () => p.evaluate(async () => (await Promise.all((await caches.keys()).filter(k => k.startsWith('placement-atlas-')).map(async k => (await (await caches.open(k)).keys()).map(r => r.url)))).flat().filter(u => u.includes('/pathways/')));
    p.setDefaultTimeout(30000); await p.goto(`${t.base}/index.html`); await p.waitForFunction(() => navigator.serviceWorker.controller); await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); for (let i = 0; i < 300 && r.installing; i++) await new Promise(f => setTimeout(f, 50)); });
    await t.offline(true); const opened = await p.goto(`${t.base}/pathways/`).then(() => true, () => false); t.ok(!opened, 'never visited and offline: the pharmacy page is not shown in its place'); await t.offline(false); await p.goto('about:blank');
    await t.go('#/medicine/overview', '.stages'); await p.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.endsWith('/pathways/sw.js'));
    await t.offline(true); await p.reload(); await p.waitForSelector('.stages'); t.ok(true, 'visited once: medicine opens offline'); await p.goto(`${t.base}/pathways/#/dentistry/overview`); await p.waitForFunction(() => document.documentElement.dataset.profession === 'dentistry' && document.querySelector('.stages')?.textContent.includes('DFT')); await p.reload(); await p.waitForSelector('.stages'); t.ok(true, 'visited once: so does dentistry');
    t.ok((await cached()).length === 0, 'the pharmacy worker keeps no copy of these pages'); await p.goto(`${t.base}/index.html`); await p.waitForFunction(() => document.body.innerText.length > 500); t.ok(/Placement Atlas/.test(await p.title()), 'pharmacy still opens offline');
  }],
  'pharmacy': [{}, async t => {
    const p = t.page; await p.goto(`${t.base}/index.html`); await p.waitForFunction(() => document.body.innerText.length > 500); const keys = await p.evaluate(() => Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]).filter(([k]) => /phivos-desk|oriel/.test(k)));
    await stage(t, 'medicine', 'applied'); await t.go('#/medicine/explore'); await p.locator('.card').first().getByRole('button', { name: 'Add to ranking' }).click(); await t.go('#/medicine/data'); p.on('dialog', d => d.accept()); await p.getByRole('button', { name: 'Delete everything' }).click(); await p.waitForTimeout(100);
    t.ok(JSON.stringify(await p.evaluate(() => Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]).filter(([k]) => /phivos-desk|oriel/.test(k)))) === JSON.stringify(keys), 'using and wiping medicine leaves pharmacy storage as it was'); t.ok(!(await fs.promises.readFile(path.join(ROOT, 'index.html'), 'utf8')).includes('pathways/'), 'the pharmacy page does not mention the preview');
  }]
};
const screens = ['#/', '#/medicine/overview', '#/medicine/explore?kind=schools', '#/medicine/school', '#/medicine/preferences?kind=programmes', '#/medicine/ranking?kind=schools', '#/medicine/compare', '#/medicine/allocation', '#/medicine/import', '#/medicine/data', '#/dentistry/overview', '#/dentistry/explore?kind=schemes', '#/dentistry/scheme', '#/dentistry/scotland', '#/dentistry/visits', '#/dentistry/allocation'];
for (const [label, options] of [['phone light', { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true }], ['phone dark', { viewport: { width: 390, height: 844 }, colorScheme: 'dark', hasTouch: true, isMobile: true }], ['desktop light', {}], ['desktop dark', { colorScheme: 'dark' }]]) groups[label] = [options, async t => {
  const p = t.page, bad = []; await p.goto(`${t.base}/pathways/`); await p.evaluate(async () => { const m = (await (await fetch('data/medicine.json')).json()).schools.slice(0, 3).map(s => s.id), d = (await (await fetch('data/dentistry.json')).json()).schemes.slice(0, 2).map(s => s.id); const prefs = { schools: { weights: { nation: 3, settled: 3 }, answers: { nation: ['England'], settled: 'yes' }, hard: [] } };
    localStorage.setItem('atlas-pathways-v1:medicine', JSON.stringify({ stage: 'applied', compare: m, prefs, lists: { 'ukfp:2027:schools': { order: m, manual: { [m[1]]: true }, notes: {} } } })); localStorage.setItem('atlas-pathways-v1:dentistry', JSON.stringify({ stage: 'applied', compare: d, trainers: [{ id: 'trainer:1', name: 'A', place: 'Perth' }], visits: { 'trainer:1': {} } })); window.name = JSON.stringify({ m, d }); });
  const ids = JSON.parse(await p.evaluate(() => window.name)); await p.reload();
  for (let s of screens) {
    if (s.endsWith('/school')) s += `/${encodeURIComponent(ids.m[0])}`; if (s.endsWith('/scheme')) s += `/${encodeURIComponent(ids.d[0])}`;
    await p.goto(`${t.base}/pathways/${s}`); await p.waitForFunction(h => document.querySelector('h1') && location.hash === h, s); await p.waitForTimeout(60);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (wide > 0) bad.push(`${s} is ${wide}px too wide`);
    if (process.env.AXE) { if (!await p.evaluate(() => !!window.axe)) await p.evaluate(fs.readFileSync(process.env.AXE, 'utf8')); const r = await p.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] })); for (const v of r.violations) bad.push(`${s} ${v.id} (${v.impact}): ${v.nodes.slice(0, 2).map(n => `${n.target} ${n.any[0]?.message || ''}`).join(' | ')}`); }
  }
  assert.deepEqual(bad, []); t.ok(true, `${screens.length} screens fit${process.env.AXE ? ' and pass automated accessibility checks' : ''}`);
}];
(async () => {
  const { port } = new URL(await listen(server));
  browser = await chromium.launch({ args: [`--host-resolver-rules=MAP placementatlas.co.uk 127.0.0.1:${port}`] });
  const only = process.argv[2], all = Object.entries(groups).filter(([n]) => !only || n.includes(only)), failed = []; let at = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { while (at < all.length) { const [name, [options, work]] = all[at++]; try { await group(name, options, work); } catch (e) { failed.push(e); } } }));
  await browser.close(); server.close(); passed.forEach(p => console.log('ok  ', p)); failed.forEach(e => console.error('FAIL', e.message.slice(0, 2500)));
  console.log(`${passed.length} checks passed, ${failed.length} groups failed`); process.exitCode = failed.length ? 1 : 0;
})();
