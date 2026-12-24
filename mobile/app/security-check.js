/* Cloudflare's security check only runs on the real website. The app opens it there in a browser sheet, and the
 * website hands the one-time result back through the app's own link. Same interface as atlas-turnstile.js. */
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';

export const SCHEME = 'uk.co.placementatlas.app';
export const PAGE = 'https://placementatlas.co.uk/app-check.html';

/** Returns the token, or null when the link is not the answer to this request. */
export function readAnswer(link, state) {
  let url; try { url = new URL(link); } catch { return null; }
  if (url.protocol !== `${SCHEME}:` || url.host !== 'check' || !state || url.searchParams.get('state') !== state) return null;
  const token = url.searchParams.get('token') || '';
  return /^[\w.-]{20,2048}$/.test(token) ? token : null;
}

export async function runCheck(action) {
  const state = crypto.randomUUID(), theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light', handles = [];
  try {
    return await new Promise((resolve, reject) => {
      App.addListener('appUrlOpen', ({ url }) => { const token = readAnswer(url, state); if (token) resolve(token); }).then(h => handles.push(h));
      // The sheet can report that it closed just before the answer arrives, so give the answer a moment.
      Browser.addListener('browserFinished', () => setTimeout(() => reject(new Error('The security check was closed. Try again.')), 1500)).then(h => handles.push(h));
      Browser.open({ url: `${PAGE}?${new URLSearchParams({ action, theme, state })}`, presentationStyle: 'popover' }).catch(() => reject(new Error('The security check could not open. Check your connection and try again.')));
    });
  } finally { handles.forEach(h => h.remove()); Browser.close().catch(() => {}); }
}

export function create(container, action = 'login') {
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(action)) throw new Error('Invalid security action.');
  const note = document.createElement('p'); note.className = 'atlasAppNote'; note.textContent = 'A quick security check opens when you continue.'; container.append(note);
  let running = null;
  return {
    ready: Promise.resolve(),
    getToken() { running ||= runCheck(action).finally(() => { running = null; }); return running; },   // each result works once
    reset() {}, destroy() { note.remove(); },
  };
}
