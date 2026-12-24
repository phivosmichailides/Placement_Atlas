/* Apple and Google both require account deletion inside the app. */
import { card, el } from './dom.js';

const PHOTOS = 'placement-profile-photos';
export const outcome = error => !error ? 'done' : ['PGRST202', '42883'].includes(error.code) ? 'unavailable' : 'failed';

/** The photo goes first, because only its signed-in owner may remove it. */
export async function deleteAccount(client, userId) {
  const photo = await client.storage.from(PHOTOS).remove([`${userId}/avatar.webp`]);
  if (photo.error) return 'failed';
  const { error } = await client.rpc('atlas_delete_my_account');
  return outcome(error);
}

export function accountCard(say) {
  const account = () => window.PlacementAtlasAccount || {}, message = el('p', { className: 'atlasAppNote' }); message.setAttribute('role', 'alert');
  const start = el('button', { type: 'button', className: 'btn atlasAppDanger' }, 'Delete my account'), confirm = el('button', { type: 'button', className: 'btn atlasAppDanger' }, 'Delete permanently'), keep = el('button', { type: 'button', className: 'btn' }, 'Keep my account');
  const ask = el('div', { className: 'atlasAppActions', hidden: true }, confirm, keep);
  const section = card('ACCOUNT', 'Delete your account', 'atlasAppAccount', el('p', { className: 'muted' }, 'This permanently removes your account, profile, photo and everything saved to it. It can’t be undone.'), start, ask, message);
  const reset = () => { ask.hidden = true; start.hidden = false; confirm.disabled = keep.disabled = false; };
  const sync = () => { section.hidden = !account().getUser?.(); reset(); message.textContent = ''; };
  start.onclick = () => { start.hidden = true; ask.hidden = false; message.textContent = ''; keep.focus(); };
  keep.onclick = () => { reset(); start.focus(); };
  confirm.onclick = async () => {
    const client = account().getClient?.(), user = account().getUser?.(); if (!client || !user) return;
    confirm.disabled = keep.disabled = true; message.textContent = 'Deleting your account…';
    const result = await deleteAccount(client, user.id).catch(() => 'failed');
    if (result === 'done') { say('Your account has been deleted.'); await client.auth.signOut({ scope: 'local' }); return; }
    reset(); message.textContent = result === 'unavailable' ? 'Account deletion isn’t switched on yet. Email placementatlas@hotmail.com and we’ll delete it for you.' : 'Your account was not deleted. Check your connection and try again.';
  };
  document.addEventListener('placement:auth-changed', sync); sync();
  return section;
}
