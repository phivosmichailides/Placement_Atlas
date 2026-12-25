/* Which professions are open, and to whom.
 *   off  - not listed; the page says it is not open yet
 *   beta - open to people who follow an invite link (?beta=on), remembered on this device
 *   on   - open to everyone
 * Both are in beta so that a few invited students can test them. Set them back to off to close them again.
 * This only controls what the page shows. It is not access control: anything private has to be protected by the database. */
export const PRODUCTION = { medicine: 'beta', dentistry: 'beta' };
const LIVE = /(^|\.)(placementatlas\.co\.uk|github\.io)$/;
const KEY = 'atlas-pathways-beta';

export function flagsFor(hostname, search = '', storage = null, production = PRODUCTION) {
  const live = LIVE.test(hostname);
  const asked = new URLSearchParams(search).get('beta');
  try {
    if (storage && asked === 'on') storage.setItem(KEY, 'on');
    if (storage && asked === 'off') storage.removeItem(KEY);
  } catch { /* private browsing: the link still works for this visit */ }
  let member = asked === 'on';
  try { member = member || (asked !== 'off' && storage?.getItem(KEY) === 'on'); } catch { /* as above */ }
  const open = state => !live || state === 'on' || (state === 'beta' && member), invited = state => live && member && state === 'beta';
  return { live, medicine: open(production.medicine), dentistry: open(production.dentistry), invites: { medicine: production.medicine === 'beta', dentistry: production.dentistry === 'beta' }, testing: { medicine: invited(production.medicine), dentistry: invited(production.dentistry) }, held: !live && /^(localhost|127\.0\.0\.1)$/.test(hostname) };
}
