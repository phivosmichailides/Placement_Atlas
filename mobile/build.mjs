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

const EMAIL = 'placementatlas@hotmail.com';
const REOPEN = 'Close the app, open it and try again.', SHARE = 'Share your ranked shortlist as a file to open, save or send';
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
  // Descriptions for search engines, and links that suit the project's web page rather than an app.
  [/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/, ''],
  [/\s*<a href="https:\/\/github\.com\/phivosmichailides\/Placement_Atlas" [^>]*>[^<]*<\/a>/, ''],
  [/\s*<a href="https:\/\/www\.linkedin\.com\/[^>]*>About the creator<\/a>/, ''],
  // The address is shown as well, because the link does nothing on a phone with no email app set up.
  [/<a href="https:\/\/github\.com\/phivosmichailides\/Placement_Atlas\/discussions" [^>]*>(Feedback &amp; ideas)<\/a>/, `<a href="mailto:${EMAIL}"><span>$1</span> <small>${EMAIL}</small></a>`],
  ['Saved in this browser; route', 'Saved on this device; route'],
  ['CSV on this browser only.', 'CSV on this device only.'],
  ['<meta charset="utf-8">', '<meta charset="utf-8">\n<script src="atlas-app-early.js"></script>'],
  ['</head>', '<link rel="stylesheet" href="atlas-app.css">\n</head>'],
]);
edit('map-basemap.js', [
  [`${cdn}maplibre-gl@5.0.0/dist/maplibre-gl.js`, 'vendor/maplibre-gl.js'],
  [`${cdn}maplibre-gl@5.0.0/dist/maplibre-gl.css`, 'vendor/maplibre-gl.css'],
  [`${cdn}@maplibre/maplibre-gl-leaflet@0.1.4/leaflet-maplibre-gl.js`, 'vendor/leaflet-maplibre-gl.js'],
  ['This browser reports WebGL as unavailable.', 'This device cannot draw this map style.'],
  ['The browser is offline.', 'You are offline.'],
]);
edit('supabase-cloud.js', [
  [`${cdn}@supabase/supabase-js@2.119.0`, 'vendor/supabase.js'],
  // The app itself runs on "localhost". Links in account emails still have to open the website.
  [/const redirectUrl=\(\)=>[^;]*?'https:\/\/placementatlas\.co\.uk\/';/, "const redirectUrl=()=>'https://placementatlas.co.uk/';"],
  ['Import this browser’s saved choices?', 'Import the choices saved on this device?'],
  ['We found existing Placement Desk preferences and decisions on this browser.', 'We found existing Placement Atlas preferences and decisions on this device.'],
  ['Import my browser choices', 'Import my saved choices'],
  ['This browser already has applicant data', 'This device already has applicant data'],
  ['Keep this browser’s workspace', 'Keep this device’s workspace'],
  ['This browser’s workspace is now saved', 'This device’s workspace is now saved'],
  ['Your browser copy is safe.', 'The copy on this device is safe.'],
  ['Refresh the page and try again.', REOPEN],
]);
edit('onboarding.js', [['Sign in with Google or email', 'Sign in with email'], ['Continue with Google or email', 'Continue with email'], ['Saved in this browser; shared', 'Saved on this device; shared']]);

/* Words that only make sense on a website. The meaning stays the same, and only text a person reads is changed: the
 * names things are saved under must not change, or people would lose their shortlist and old backups. */
edit('app-base.js', [
  ['Refresh the page or upload your Oriel CSV.', 'Close the app and open it again, or upload your Oriel CSV.'],
  ['Clear your saved Placement Desk data on this browser?', 'Clear your saved Placement Atlas data on this device?'],
  ['Browser storage is unavailable.', 'This device’s storage is unavailable.'],
  ["download('phivos-oriel-decisions.csv'", "download('placement-atlas-decisions.csv'"],
  ["download('phivos-placement-desk-backup.json'", "download('placement-atlas-backup.json'"],
  ["download('phivos-ranked-shortlist.csv'", "download('placement-atlas-ranked-shortlist.csv'"],
]);
edit('atlas-navigation.js', [
  ['Export or back up your shortlist. Install the app or import an updated programme list.', 'Export or back up your shortlist, or import an updated programme list.'],
]);
edit('app.js', [['Refresh the page and try again.', REOPEN]]);
edit('app-product.js', [['Please check your connection and reload the page.', 'Please check your connection, then close the app and open it again.']]);
edit('cloud-password-auth.js', [['Refresh the page and try again.', REOPEN], ['Refresh the page.', 'Close the app and open it again.']]);
edit('commute-profile.js', [['This browser could not save', 'This device could not save']]);
edit('placement-profile.js', [['This browser cannot prepare the image.', 'This device could not prepare the image.']]);
edit('desk-enhancements.js', [['is kept in this browser tab for the current session and is not included in study exports.', 'is kept only until you close the app.']]);
edit('theme-outcome.js', [
  ['Saved in this browser.', 'Saved on this device.'], ['Browser storage is unavailable.', 'This device’s storage is unavailable.'], ['to retain it in this browser.', 'to keep it on this device.'],
  ['Outcome cleared on this browser.', 'Outcome cleared on this device.'], ['Your Placement Desk shortlist', 'Your Placement Atlas shortlist'],
]);
edit('simulator.js', [
  ['Browser storage unavailable.', 'This device’s storage is unavailable.'], ['main Placement Desk', 'main Placement Atlas shortlist'],
  [/ data will not change\.'\)\)return;/, " will not change.'))return;"],
  // An iPhone cannot show two pages side by side.
  [/<details class="simSplitTip">.*?<\/details>/, ''],
]);
edit('workspace-ux.js', [["selected.pc+' in a new tab'", 'selected.pc']]);
// The printable shortlist is a web page. The website turns it into a PDF through the browser's print window, which an
// app does not have, so say what it really does: hand over a file.
edit('shortlist-refinement.js', [
  ['Make it a PDF', 'Share my shortlist'], ['Open a print-ready shortlist, then choose Save as PDF.', SHARE], ['Make a PDF of your ranked shortlist', SHARE],
  ['Allow pop-ups for Placement Atlas to create your PDF.', 'The file could not be made. Try again.'], ['Independent Oriel placement desk', 'Independent Oriel placement tool'],
]);
// The paused button study and its researcher tools. The rest of the file looks after the Shortlist buttons and stays.
edit('research.js', [
  [/function updateSummary\(\)\{[\s\S]*?(?=function applyVariant\(\))/, ''],
  [/panel=document\.createElement\('details'\)[\s\S]*?(?=const observer=)/, 'panel=true;\n    '],
  [/updateSummary\(\);applyVariant\(\);[\s\S]*?(?=\n  \}\n  document\.addEventListener)/, 'applyVariant();'],
  [/ {2}const persist=.*\n/, ''],
]);
edit('research-core.js', [['Placement Desk study', 'Placement Atlas study']]);
// Translations are looked up by the English text, so a changed sentence needs its entry changed too. Only Greek has these.
edit('atlas-i18n.js', [
  ['CSV on this browser only.": "Διαγράφει αξιολογήσεις, σημειώσεις και αρχεία CSV μόνο από αυτό το πρόγραμμα περιήγησης."', 'CSV on this device only.": "Διαγράφει αξιολογήσεις, σημειώσεις και αρχεία CSV μόνο από αυτή τη συσκευή."'],
  [/"Export or back up your shortlist\. Install the app or import[^"]*": "[^"]*"/, '"Export or back up your shortlist, or import an updated programme list.": "Εξήγαγε τη λίστα σου, αποθήκευσε αντίγραφο ή εισήγαγε νέο αρχείο προγραμμάτων."'],
  [/"Make it a PDF": "[^"]*"/, '"Share my shortlist": "Κοινοποίηση της λίστας μου"'],
  [/"Make a PDF of your ranked shortlist": "[^"]*"/, `"${SHARE}": "Κοινοποίηση της κατάταξής σου ως αρχείο που μπορείς να ανοίξεις, να αποθηκεύσεις ή να στείλεις"`],
  [/\n[^\n]*"Open a print-ready shortlist, then choose Save as PDF\.": "[^"]*",?/, ''],
  ['Choose website language', 'Choose language'], ["'Website language: '", "'Language: '"],
]);

for (const [from, to] of [['maplibre-gl/dist/maplibre-gl.js', 'maplibre-gl.js'], ['maplibre-gl/dist/maplibre-gl.css', 'maplibre-gl.css'], ['@maplibre/maplibre-gl-leaflet/leaflet-maplibre-gl.js', 'leaflet-maplibre-gl.js'], ['@supabase/supabase-js/dist/umd/supabase.js', 'supabase.js']])
  cpSync(join(modules, from), join(out, 'vendor', to));
for (const [from, to] of [['main', 'atlas-app'], ['early', 'atlas-app-early']])
  await build({ entryPoints: [join(here, `app/${from}.js`)], bundle: true, format: 'iife', target: ['safari16', 'chrome111'], minify: true, outfile: join(out, `${to}.js`), logLevel: 'warning' });
cpSync(join(here, 'app/app.css'), join(out, 'atlas-app.css'));
console.log(`Built ${files.length} site files into mobile/www`);
