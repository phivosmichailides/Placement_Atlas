/* Which professions are open, and to whom.
 *   off  - not listed; the page says it is not open yet
 *   beta - open to people who follow an invite link (?beta=on), remembered on this device
 *   on   - open to everyone
 * Both are in beta so that a few invited students can test them. Set them back to off to close them again.
 * Staging is a third level above both: unfinished features and unpublished data, for someone who asks for them (?stage=on).
 * It opens nothing that is closed. On the live site it is off until asked for; on a developer's computer it is on until turned off.
 * This only controls what the page shows. It is not access control: anything private has to be protected by the database. */
export const PRODUCTION = { medicine: 'beta', dentistry: 'beta' };
/** The live site, also when its name is written with a dot at the end, which browsers keep. */
const LIVE = /(^|\.)(placementatlas\.co\.uk|github\.io)\.?$/;
const KEY = 'atlas-pathways-beta', STAGE = 'atlas-pathways-stage';

/** Remembered on this device, like the invite. Turning it off is remembered too, or it would come back at the next link on a developer's computer. */
function stagingFor(live, asked, storage) {
  if (asked === 'on' || asked === 'off') {
    try { if (asked === 'off' && live) storage?.removeItem(STAGE); else storage?.setItem(STAGE, asked); } catch { /* the link still works for this visit */ }
    return asked === 'on';
  }
  let kept = null; try { kept = storage?.getItem(STAGE) ?? null; } catch { /* as above */ }
  return live ? kept === 'on' : kept !== 'off';
}

export function flagsFor(hostname, search = '', storage = null, production = PRODUCTION) {
  const live = LIVE.test(hostname);
  const query = new URLSearchParams(search), asked = query.get('beta');
  try {
    if (storage && asked === 'on') storage.setItem(KEY, 'on');
    if (storage && asked === 'off') storage.removeItem(KEY);
  } catch { /* private browsing: the link still works for this visit */ }
  let member = asked === 'on';
  try { member = member || (asked !== 'off' && storage?.getItem(KEY) === 'on'); } catch { /* as above */ }
  const open = state => !live || state === 'on' || (state === 'beta' && member), invited = state => live && member && state === 'beta';
  return { live, medicine: open(production.medicine), dentistry: open(production.dentistry), invites: { medicine: production.medicine === 'beta', dentistry: production.dentistry === 'beta' }, testing: { medicine: invited(production.medicine), dentistry: invited(production.dentistry) }, held: !live && /^(localhost|127\.0\.0\.1)$/.test(hostname), staging: stagingFor(live, query.get('stage'), storage) };
}
