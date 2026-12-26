/* Redraws the app icons and launch screens from the site's globe. Run by hand after changing the logo: node artwork.cjs */
const { chromium } = require('playwright'); const { execFileSync } = require('node:child_process'); const { readFileSync } = require('node:fs'); const path = require('node:path');
const svg = readFileSync(path.join(__dirname, '../placement-atlas-globe.svg'), 'utf8').replace(/<title>.*?<\/title>/, '');
const size = f => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
(async () => {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'ios/App/App/Assets.xcassets', 'android/app/src/main/res'], { cwd: __dirname }).toString().split('\n').filter(f => f.endsWith('.png'));
  const browser = await chromium.launch(), page = await browser.newPage();
  for (const f of files) {
    const file = path.join(__dirname, f), [width, height] = size(file), splash = /splash/.test(f), front = /foreground/.test(f), dark = /-dark\.png$/.test(f), round = /round/.test(f);
    // Android crops the foreground layer to its middle two thirds. Launch screens keep the globe small. The dark ones match the page's dark background, for phones set to dark.
    const globe = Math.round(Math.min(width, height) * (splash ? (/ios/.test(f) ? .14 : .3) : front ? .46 : .74));
    await page.setViewportSize({ width, height });
    await page.setContent(`<style>*{margin:0}html{background:transparent}body{width:${width}px;height:${height}px;display:grid;place-content:center;background:${front ? 'transparent' : dark ? '#17191b' : splash ? '#f5f5f2' : '#fff'};border-radius:${round ? '50%' : 0}}svg{width:${globe}px;height:${globe}px;display:block}svg *{stroke:${dark ? '#e9ece9' : '#23362b'}}</style>${svg}`);
    await page.screenshot({ path: file, omitBackground: front || round });
  }
  await browser.close(); console.log(`Drew ${files.length} images`);
})();
