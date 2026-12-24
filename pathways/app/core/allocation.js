/* Preference Informed Allocation, as UKFPO describes it for UKFP 2027:
 *   pass 1 - work through everyone in computer-generated rank order; give a place only if their FIRST choice has one;
 *   pass 2 - work through the unplaced in the same order; give the highest remaining preference that has a place.
 * Source: foundationprogramme.nhs.uk, "Allocation to a Foundation School".
 * This runs on small made-up examples to teach the rule. It must never be presented as a prediction. */
export function runPIA(applicants, capacity) {
  const left = { ...capacity }, placed = {}, log = [];
  const ordered = [...applicants].sort((a, b) => a.rank - b.rank);
  const place = (a, option, pass) => {
    left[option]--; placed[a.id] = { option, pass, choice: a.preferences.indexOf(option) + 1 };
    log.push({ pass, id: a.id, option, choice: a.preferences.indexOf(option) + 1 });
  };
  for (const a of ordered) {
    const first = a.preferences[0];
    if (left[first] > 0) place(a, first, 1); else log.push({ pass: 1, id: a.id, option: null, skipped: first });
  }
  for (const a of ordered) {
    if (placed[a.id]) continue;
    const option = a.preferences.find(p => left[p] > 0);
    if (option) place(a, option, 2); else log.push({ pass: 2, id: a.id, option: null });
  }
  return { placed, log, left };
}

/* Dental Foundation Training: one national rank from the SJT; in rank order, each applicant is offered their highest
 * ranked preference that still has a place. Options marked "Not wanted" (absent here) are never offered.
 * Source: dental.hee.nhs.uk, DFT applicant guide, "Ranking and offers" and "Posts and preferencing". */
export function runRankOrder(applicants, capacity) {
  const left = { ...capacity }, placed = {}, log = [];
  for (const a of [...applicants].sort((x, y) => x.rank - y.rank)) {
    const option = a.preferences.find(p => left[p] > 0);
    if (option) { left[option]--; placed[a.id] = { option, pass: 1, choice: a.preferences.indexOf(option) + 1 }; }
    log.push({ pass: 1, id: a.id, option: option || null, choice: option ? a.preferences.indexOf(option) + 1 : null });
  }
  return { placed, log, left };
}
