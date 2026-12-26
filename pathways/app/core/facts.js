/* Facts to read beside an option: rent around the places a school lists, and across whole dental regions.
 *
 * None of this is part of the match. The engine cannot see it (FORBIDDEN_INPUTS in recommend.js), and nothing here sorts
 * or hides anything. The rules for showing rent are the research's (22-cost-of-living.md): always the month and the area,
 * one and two bedrooms, "not known" for a town that was not matched, and never one figure for a whole school. */
export const money = n => `£${n.toLocaleString('en-GB')}`;
const NAMES = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
/** "2026-11" as "November 2026". */
export const monthOf = text => NAMES.format(new Date(`${text}-01T00:00Z`));
/** What every rent figure is, word for word from the research. */
export const RENT_IS = 'Average for existing and new tenancies in the whole area, not the asking rent for a new home.';

const amount = n => Number.isFinite(n) && n > 0 ? n : null;
/** A row with a figure has a match, a month and an area. Without all three it is not known, and never nought. */
function figure(f) {
  const known = !!f && ['firm', 'approximate'].includes(f.matchKind) && /^\d{4}-\d\d$/.test(f.period || '') && (amount(f.rentOneBed) || amount(f.rentTwoBed));
  return known ? { known: true, area: f.areaName, areaType: f.areaType || null, approximate: f.matchKind === 'approximate', wide: f.matchKind === 'approximate' || /rental market/.test(f.areaType || ''), period: f.period, month: monthOf(f.period), one: amount(f.rentOneBed), two: amount(f.rentTwoBed), src: f.src } : { known: false };
}
/** Each town a school lists, in the school's own order. Nothing if we hold no rent for this school at all. */
export function townRents(school, areaFacts = []) {
  const mine = areaFacts.filter(f => f.subject === 'school' && f.key === school.key); if (!mine.length) return [];
  return school.towns.map(t => { const f = mine.find(x => x.town === t.name), row = figure(f); return { town: t.name, ...row, ...(!row.known && { why: f?.matchKind === 'no-position' ? 'we do not have a position for this town' : 'this town was not matched to an area' }) }; });
}
/** The cheapest and dearest listed town for one bedroom, in the newest month. null when there are not two different
 * figures, because one figure must never stand for a school. */
export function rentRange(rows) {
  const priced = rows.filter(r => r.known && r.one), period = priced.map(r => r.period).sort().at(-1), same = priced.filter(r => r.period === period).sort((a, b) => a.one - b.one);
  if (!same.length || same[0].one === same.at(-1).one) return null;
  return { low: same[0], high: same.at(-1), month: same[0].month, towns: same.length, of: rows.length };
}
/** Whole dental regions. A region the release does not match is not known. */
export function regionRents(regions, areaFacts = []) {
  const mine = areaFacts.filter(f => f.subject === 'region'); if (!mine.length) return [];
  return regions.map(name => { const row = figure(mine.find(f => f.key === name)); return { region: name, ...row, ...(!row.known && { why: 'this region does not match one that has a figure' }) }; });
}
