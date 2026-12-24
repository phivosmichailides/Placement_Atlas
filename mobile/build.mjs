/* Builds the app's copy of Placement Atlas in www/ from the website's own files, so there is one codebase.
 * Every edit to a site file must match, or the build stops: a changed site file can never ship half-converted. */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url)), site = join(here, '..'), out = join(here, 'www'), modules = join(here, 'node_modules');

// Website-only: offline worker and install button, advert consent, Google sign-in, crash reporting, search-engine files.
const LEAVE_OUT = /^(sw|pwa|linkedin-consent|google-identity|atlas-turnstile|atlas-static-pages)\.(js|css)$|^asset-versions\.lock\.json$/;
const FOLDERS = /^(assets|bundles|data|fonts|icons|vendor|map-styles)\//;
const files = execFileSync('git', ['ls-files'], { cwd: site }).toString().trim().split('\n')
  .filter(f => f === 'index.html' || FOLDERS.test(f) || /^[^/]+\.(js|css|json|svg|webp|png)$/.test(f)).filter(f => !LEAVE_OUT.test(f));

rmSync(out, { recursive: true, force: true });
for (const f of files) { mkdirSync(dirname(join(out, f)), { recursive: true }); cpSync(join(site, f), join(out, f)); }

function edit(file, changes) {
  let text = readFileSync(join(out, file), 'utf8');
  for (const [from, to] of changes) {
    const found = typeof from === 'string' ? text.split(from).length - 1 : (text.match(new RegExp(from.source, `g${from.flags.replace('g', '')}`)) || []).length;
    if (!found) throw new Error(`${file} no longer contains: ${from}. Update mobile/build.mjs to match the site.`);
    text = typeof from === 'string' ? text.split(from).join(to) : text.replace(new RegExp(from.source, `g${from.flags.replace('g', '')}`), to);
  }
  writeFileSync(join(out, file), text);
}

const cdn = 'https://cdn.jsdelivr.net/npm/';
edit('index.html', [
  [/<script async\s+src="https:\/\/js-de\.sentry-cdn\.com[^>]*><\/script>\s*/, ''],
  ['<html lang="en"', '<html lang="en" data-atlas-app'],
  [/<link rel="manifest"[^>]*>\s*/, ''],
  [/<link rel="preconnect"[^>]*jsdelivr[^>]*>\s*/, ''],
  [`${cdn}maplibre-gl@5.0.0/dist/maplibre-gl.css`, 'vendor/maplibre-gl.css'],
  [/<script src="\/?(pwa|google-identity|linkedin-consent)\.js[^>]*><\/script>\s*/, ''],
  [/<script src="atlas-turnstile\.js[^>]*><\/script>/, '<script src="atlas-app.js" defer></script>'],
  [/<div class="atlasSupportFooter">.*?<\/div>/, ''],
  [/<a [^>]*buymeacoffee\.com[^>]*>.*?<\/a>/, ''],
  [/\s*<a [^>]*data-atlas-cookie-settings>[^<]*<\/a>/, ''],
  ['</head>', '<link rel="stylesheet" href="atlas-app.css">\n</head>'],
]);
edit('map-basemap.js', [
  [`${cdn}maplibre-gl@5.0.0/dist/maplibre-gl.js`, 'vendor/maplibre-gl.js'],
  [`${cdn}maplibre-gl@5.0.0/dist/maplibre-gl.css`, 'vendor/maplibre-gl.css'],
  [`${cdn}@maplibre/maplibre-gl-leaflet@0.1.4/leaflet-maplibre-gl.js`, 'vendor/leaflet-maplibre-gl.js'],
]);
edit('supabase-cloud.js', [
  [`${cdn}@supabase/supabase-js@2.119.0`, 'vendor/supabase.js'],
  // The app itself runs on "localhost". Links in account emails still have to open the website.
  [/const redirectUrl=\(\)=>[^;]*?'https:\/\/placementatlas\.co\.uk\/';/, "const redirectUrl=()=>'https://placementatlas.co.uk/';"],
]);
edit('onboarding.js', [['Sign in with Google or email', 'Sign in with email'], ['Continue with Google or email', 'Continue with email']]);

for (const [from, to] of [['maplibre-gl/dist/maplibre-gl.js', 'maplibre-gl.js'], ['maplibre-gl/dist/maplibre-gl.css', 'maplibre-gl.css'], ['@maplibre/maplibre-gl-leaflet/leaflet-maplibre-gl.js', 'leaflet-maplibre-gl.js'], ['@supabase/supabase-js/dist/umd/supabase.js', 'supabase.js']])
  cpSync(join(modules, from), join(out, 'vendor', to));
await build({ entryPoints: [join(here, 'app/main.js')], bundle: true, format: 'iife', target: ['safari16', 'chrome111'], minify: true, outfile: join(out, 'atlas-app.js'), logLevel: 'warning' });
cpSync(join(here, 'app/app.css'), join(out, 'atlas-app.css'));
console.log(`Built ${files.length} site files into mobile/www`);
