/* A ranked list is the applicant's own decision. Scores can suggest an order, but nothing here reorders an item the
 * applicant placed by hand, and nothing silently drops an item that has left the catalogue. */

export const emptyList = () => ({ order: [], manual: {}, notes: {} });

const copy = list => ({ order: [...list.order], manual: { ...list.manual }, notes: { ...list.notes } });

export function add(list, id) {
  if (list.order.includes(id)) return list;
  const next = copy(list); next.order.push(id); return next;
}

export function remove(list, id) {
  const next = copy(list);
  next.order = next.order.filter(x => x !== id); delete next.manual[id]; delete next.notes[id];
  return next;
}

/** Move to a 1-based rank; out-of-range values are clamped. The item is then treated as placed by hand. */
export function moveTo(list, id, rank) {
  const from = list.order.indexOf(id);
  if (from < 0 || rank === '') return list;
  const next = copy(list);
  next.order.splice(from, 1);
  const wanted = Number.isFinite(Number(rank)) ? Math.trunc(Number(rank)) : from + 1;
  next.order.splice(Math.max(0, Math.min(next.order.length, wanted - 1)), 0, id);
  next.manual[id] = true;
  return next;
}

export const step = (list, id, delta) => moveTo(list, id, list.order.indexOf(id) + 1 + delta);

export function note(list, id, text) {
  const next = copy(list);
  if (text) next.notes[id] = String(text).slice(0, 2000); else delete next.notes[id];
  return next;
}

export function release(list, id) { const next = copy(list); delete next.manual[id]; return next; }

/** Add choices from another list, with their notes and hand-placed marks. What is already here stays as it is. */
export function bring(list, from, ids) {
  const next = copy(list);
  for (const id of ids) if (from.order.includes(id) && !next.order.includes(id)) { next.order.push(id); if (from.notes[id]) next.notes[id] = from.notes[id]; if (from.manual[id]) next.manual[id] = true; }
  return next;
}

/** Go back to an earlier order. Notes are not part of the move, so what is written now stays. */
export function undo(before, now) {
  const next = copy(before);
  for (const id of next.order) if (now.order.includes(id)) { if (now.notes[id]) next.notes[id] = now.notes[id]; else delete next.notes[id]; }
  return next;
}

/** Reorder only the items the applicant has not placed by hand. `suggested` is a list of ids, best first. */
export function applySuggestion(list, suggested) {
  const position = new Map(suggested.map((id, i) => [id, i]));
  const free = list.order.filter(id => !list.manual[id])
    .map((id, i) => ({ id, i, p: position.has(id) ? position.get(id) : Infinity }))
    .sort((a, b) => (a.p === b.p ? a.i - b.i : a.p - b.p)).map(x => x.id);
  const next = copy(list);
  next.order = list.order.map(id => list.manual[id] ? id : free.shift());
  return next;
}

/** After a catalogue update: what is still there, and what is not. The saved order itself is left alone. */
export function reconcile(list, knownIds) {
  const known = knownIds instanceof Set ? knownIds : new Set(knownIds);
  return { present: list.order.filter(id => known.has(id)), missing: list.order.filter(id => !known.has(id)) };
}
