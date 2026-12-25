/* One at a time: the list on the Explore page, one option on each screen, with three decisions.
 *
 *   decisions: { id: 'yes' | 'maybe' | 'no' }        Save, Later and Hide
 * Saving and hiding are the ones the rest of the site has, so what counts is what is saved and hidden now. If someone takes a
 * thing out of Saved, or shows it again, the decision no longer stands and the walk asks about it again. "Later" is not a
 * decision about the option: it only lets the walk move on. Nothing here reads or changes a ranking. */
import { LIMITS } from './extras.js?v=20261225143515-81b1cda715';

/** What the person decided, if it still stands. `marks` is { decisions, saved, hidden }. */
export function decisionOf(id, { decisions, saved, hidden }) {
  const d = Object.hasOwn(decisions, id) ? decisions[id] : null;
  return d === 'yes' ? saved[id] ? d : null : d === 'no' ? hidden[id] ? d : null : d;
}
/** The options to walk through, from the ids of the list with nothing hidden left out. What was hidden here stays in the count,
 * or the numbers would shrink with every Hide. What was hidden elsewhere is left out, as it is in the list. */
export const walkOf = (ids, marks, showHidden = false) => ids.filter(id => showHidden || !marks.hidden[id] || decisionOf(id, marks) === 'no');
/** Where they are. The place is not stored: it is the first option they have not answered, so it is right after a reload and
 * after a change of filters or order. `state` is 'empty', 'asking', 'later' (some were left) or 'decided'. */
export function progress(ids, marks) {
  const by = { yes: 0, maybe: 0, no: 0 }; let at = -1;
  ids.forEach((id, i) => { const d = decisionOf(id, marks); if (d) by[d]++; else if (at < 0) at = i; });
  return { total: ids.length, at, id: at < 0 ? null : ids[at], saved: by.yes, hidden: by.no, later: by.maybe, decided: by.yes + by.no, state: !ids.length ? 'empty' : at >= 0 ? 'asking' : by.maybe ? 'later' : 'decided' };
}
/** The newest decision goes last, and if the store is full the oldest makes room. */
export function decide(decisions, id, value) {
  const { [id]: old, ...rest } = decisions, kept = Object.entries(rest).slice(-(LIMITS.decisions - 1)); return { ...Object.fromEntries(kept), [id]: value };
}
/** Ask again about the ones that were left for later. */
export const askAgain = (decisions, ids) => { const now = new Set(ids); return Object.fromEntries(Object.entries(decisions).filter(([id, d]) => d !== 'maybe' || !now.has(id))); };

/* Undo. Each step is { id, value, before, saved, hid }: `before` is the earlier decision, and `saved` and `hid` say whether this
 * step did the saving or the hiding. Something that was saved already must not be taken out by an Undo here. */
export const TRAIL = 50;
export const follow = (trail, step) => [...trail, step].slice(-TRAIL);
/** The last step that still stands and belongs to this list. */
export const lastStep = (trail, ids, marks) => { const now = new Set(ids); return trail.findLast(s => now.has(s.id) && decisionOf(s.id, marks) === s.value) || null; };
/** The decisions without that step, and whether to take the thing out of Saved: not if a note has been written about it since. */
export function undone(step, { decisions, saved }) {
  const { [step.id]: now, ...rest } = decisions; return { decisions: step.before ? { ...rest, [step.id]: step.before } : rest, unsave: step.saved && !!saved[step.id] && !saved[step.id].note, unhide: step.hid };
}

/* Shortcuts for the buttons ----------------------------------------------------------------------------------------- */
export const KEYS = [['S', 'yes', 'Save'], ['L', 'maybe', 'Later'], ['H', 'no', 'Hide'], ['U', 'undo', 'Undo']];
/** What a key press asks for, or null. Never while someone types, never with Ctrl, Alt or Cmd, and once for each press. */
export function keyFor({ key, typing, ctrlKey, altKey, metaKey, repeat, isComposing }) {
  if (typing || ctrlKey || altKey || metaKey || repeat || isComposing) return null;
  return KEYS.find(([k]) => k === String(key).toUpperCase())?.[1] ?? null;
}
/** What letting go here would do. Right is Save. Left is Later, not Hide, so that a slip of the thumb hides nothing. It has to be
 * a third of the way across, and clearly sideways. Moving back before letting go gives null. */
export function swipe(dx, dy, width) {
  const far = Math.min(140, Math.max(80, width / 3));
  return Math.abs(dx) < far || Math.abs(dx) < Math.abs(dy) * 1.5 ? null : dx > 0 ? 'yes' : 'maybe';
}
