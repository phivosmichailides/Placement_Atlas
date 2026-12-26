/* What the app adds to the website: saving files through the share sheet, links in a browser sheet, reminders and
 * account deletion. Loaded in place of atlas-turnstile.js, before the site's own account scripts. */
import { App } from '@capacitor/app';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { create } from './security-check.js';
import { accountCard } from './account.js';
import { remindersCard } from './reminders-ui.js';
import { followTextSize } from './text-size.js';

const SITE = 'https://placementatlas.co.uk';
window.PlacementAtlasTurnstile = { create };

const say = message => { const node = document.getElementById('toast'); if (!node) return; node.textContent = message; node.classList.add('show'); clearTimeout(node._appTimer); node._appTimer = setTimeout(() => node.classList.remove('show'), 3600); };

/* Files: a web view cannot download, so write the file and offer the share sheet, which includes Save to Files and Print. */
async function saveFile(name, text) {
  try {
    const { uri } = await Filesystem.writeFile({ path: name.replace(/[^\w. -]/g, '-'), data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: name, files: [uri] });
  } catch (error) { if (!/cancel/i.test(error?.message || '')) say('The file could not be saved. Try again.'); }
}
const click = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function () {
  if (this.download && this.href.startsWith('blob:')) { const name = this.download; fetch(this.href).then(r => r.text()).then(text => saveFile(name, text), () => say('The file could not be saved. Try again.')); return; }
  click.call(this);
};
/* The printable shortlist is written into a new window on the website. Here it becomes a file to share or print. */
const openWindow = window.open.bind(window);
window.open = (url = '', ...rest) => {
  if (Capacitor.isNativePlatform() && /^https?:/.test(url)) { Browser.open({ url }); return null; }
  if (url) return openWindow(url, ...rest);
  let html = '';
  return { document: { open() {}, write(part) { html += part; }, close() {} }, focus() {}, print() { saveFile('Placement Atlas shortlist.html', html); } };
};

/* Links: other sites, and the website's reading pages, open in a browser sheet over the app. */
document.addEventListener('click', event => {
  const link = event.target.closest?.('a[href]'); if (!link || link.download) return;
  const url = new URL(link.getAttribute('href'), location.href), local = url.origin === location.origin;
  if (local ? !/\.html$/.test(url.pathname) || url.pathname === '/index.html' : !/^https?:$/.test(url.protocol)) return;
  if (local) url.searchParams.set('from', 'app');   // our pages then leave out the LinkedIn notice and tag
  event.preventDefault(); Browser.open({ url: local ? SITE + url.pathname + url.search + url.hash : url.href }).catch(() => say('The page could not be opened.'));
}, true);

/* The clock and battery follow the phone's light or dark setting by themselves. The app has its own switch, so tell
 * the phone which one is showing, or the clock can be white on white. */
const root = document.documentElement, matchClock = () => SystemBars.setStyle({ style: root.getAttribute('data-theme') === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
if (Capacitor.getPlatform() === 'ios') { matchClock(); new MutationObserver(matchClock).observe(root, { attributeFilter: ['data-theme'] }); }

/* Text size can also be changed from Control Centre, which never hides the app. */
App.addListener('appStateChange', ({ isActive }) => { if (isActive) { followTextSize(); setTimeout(followTextSize, 600); } });

App.addListener('backButton', ({ canGoBack }) => { if (canGoBack) history.back(); else App.minimizeApp(); });

document.addEventListener('DOMContentLoaded', () => {
  const offline = document.getElementById('pwaOfflineNotice'), sync = () => { if (offline) offline.hidden = navigator.onLine !== false; };
  addEventListener('online', sync); addEventListener('offline', sync); sync();
  const panel = document.getElementById('prefs');
  if (panel) panel.append(remindersCard(), accountCard(say));
});
