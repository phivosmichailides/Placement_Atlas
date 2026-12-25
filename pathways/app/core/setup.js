/* Guided set-up: the questions of the preferences page, one on each screen. The questions, their order and what can be a
 * must-have all come from the profession's own criteria (professions/*.js), so nothing is asked here that is not asked there.
 * It has no answers of its own: every screen writes the same saved preferences. */
export const MUSTS = 'must-haves', WEIGHTS = 'how-much';
export const answered = (criterion, prefs) => { const a = prefs.answers?.[criterion.id]; return Array.isArray(a) ? a.length > 0 : a !== undefined && a !== null && a !== ''; };
/** One step for each question, then the must-haves if there can be any, then how much each thing matters. */
export const stepsFor = criteria => [
  ...criteria.filter(c => !c.ruleOnly).map(c => ({ id: c.id, label: c.label, criterion: c })),
  ...(criteria.some(c => c.must) ? [{ id: MUSTS, label: 'Must-haves' }] : []),
  { id: WEIGHTS, label: 'How much each thing matters' }
];
/** Where the address points, with what is on each side. An address we do not know starts at the beginning. */
export function stepAt(steps, id) {
  const i = Math.max(0, steps.findIndex(s => s.id === id)); return { step: steps[i], number: i + 1, of: steps.length, back: steps[i - 1] ?? null, next: steps[i + 1] ?? null };
}
/** What there is to weigh: only what has an answer. */
export const toWeigh = (criteria, prefs) => criteria.filter(c => !c.ruleOnly && answered(c, prefs));
/** One more must-have. The same one twice changes nothing. */
export const addMust = (hard, rule) => [...hard.filter(r => r.id !== rule.id || r.value !== rule.value), rule];
