/* The explanation in words. recommend.js works everything out; this only says it, so a page never makes up a reason.
 *
 * Every number is rounded the way the match itself is (display in score.js, to the nearest 5), or is one the engine has
 * already put in words. A gap is always called a gap: "not published" is never written as a bad answer. */
import { DIMENSIONS, percent } from './recommend.js?v=20261225143515-81b1cda715';
import { display } from './score.js?v=20261225143515-81b1cda715';

/** How much an answer matters, for the marks 0 to 5. The same words as the buttons on the preferences page. */
export const MATTERS = ['not at all', 'a little', 'a little', 'quite a bit', 'quite a bit', 'a lot'];
/** The five settings for a whole area, and what each is called. */
export const TURNED = [[0, 'Leave out'], [0.5, 'Less'], [1, 'As it is'], [1.5, 'More'], [2, 'Most']];
const turnedTo = e => TURNED.find(t => t[0] === e)?.[1] ?? 'As it is';
const areaName = id => DIMENSIONS.find(d => d.id === id)?.label || '';
const list = names => names.length < 2 ? names[0] || '' : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const capital = text => String(text).replace(/^[a-z]/, c => c.toUpperCase());

/** An amount of the match, to the nearest 5 points. A small one is called small, not nought. */
export const points = value => { const n = display(Math.abs(value) / 100); return n ? `about ${n} points` : 'less than 5 points'; };
/** Which way one answer moved the option, and how far. Every option starts in the middle, at 50. */
export function moved({ known, contribution, published = known }) {
  if (!known) return published ? 'Did not move it, because what is published does not settle it' : 'Did not move it, because this is not known';
  return Math.abs(contribution) < 1e-9 ? 'Did not move it' : `Moved it ${contribution > 0 ? 'up' : 'down'} by ${points(contribution)}`;
}
/** How much of one fact there is. A gap that is the person's to fill is not called unpublished. */
export const published = ({ known, waiting, published: share = known }) => waiting && !known ? 'Not known until you add your postcode' : !share ? 'Not published' : share < 1 ? `${percent(share)}% of this is published` : known < 1 ? 'This is published, but it does not settle it' : 'All of this is published';
export const mustStatus = ({ status, waiting }) => status === 'pass' ? 'Met' : status === 'fail' ? 'Not met' : waiting ? 'Not known until you add your postcode, so it does not rule this out' : 'Not published, so it does not rule this out';

function rangeWords(r) {
  if (!r.range) return 'You have not said what matters to you yet, so there is no range.';
  const { low, high } = r.range.display, span = low === high ? `about ${low} of 100` : `from ${low} to ${high} of 100`, gaps = r.unknowns.length > 0;
  if (r.state === 'excluded') return `Ruled out by your own must-have. Without that it would be ${span}.`;
  if (r.state === 'insufficient') return `Less than half of what you asked about is known, so we do not score it. It could be anywhere ${span}.`;
  return `${capital(span)}.${low !== high ? ' Part of this is not known, so we placed it at the middle of its possible range.' : gaps ? ' A small part of this is not known.' : ''}`;
}
/** Everything there is to say about one option, from recommend(). */
export function explanation(r) {
  const widens = r.factors.filter(f => f.missing).map(f => ({ label: f.label, by: 100 * f.share * (1 - f.known) })).sort((a, b) => b.by - a.by || a.label.localeCompare(b.label));
  return {
    summary: r.summary, range: rangeWords(r),
    widens: widens.map(w => `${w.label}, by ${points(w.by)}`), steady: r.factors.length > 0 && !widens.length ? 'Everything you asked about is known, so nothing widens it.' : '',
    musts: r.constraints.map(c => ({ label: c.label, status: c.status, words: mustStatus(c), text: capital(c.text) })),
    factors: r.factors.map(f => ({ id: f.id, label: f.label, area: areaName(f.dimension), src: f.src, text: capital(f.text), published: published(f), moved: moved(f), shift: f.known ? f.contribution : 0,
      matters: `You said this matters ${MATTERS[Math.round(f.weight)] || 'a little'}${f.emphasis !== 1 ? `, and set ${areaName(f.dimension)} to “${turnedTo(f.emphasis)}”` : ''}` })),
    unknowns: [...r.unknowns.map(({ label, text }) => ({ label, text: capital(text) })), ...r.dimensions.filter(d => d.state === 'not-published').map(({ label, text }) => ({ label, text }))],
    caveats: r.caveats
  };
}

/** The two marks beside a row of the list, in words. `nameOf` gives an option's name from its id. */
export function markWords({ needsDecision, tooCloseTo = [] }, nameOf) {
  return [tooCloseTo.length > 0 && `Too close to call with ${list(tooCloseTo.map(nameOf))}`, needsDecision && 'Needs your decision: too much of this is not known for the order to settle it'].filter(Boolean);
}

/** What would change the top choice, from sensitivity(). In short sentences, the present one first. */
export function topChoice(s, nameOf) {
  if (!s.top) return ['Nothing here can be scored yet, so there is no top choice to change.'];
  if (s.level.length > 1) return [`${s.level.length} options share the top place${s.level.length <= 4 ? `: ${list(s.level.map(nameOf))}` : ''}. Answer more questions, or change how much each matters, to tell them apart.`];
  // A draw counts as a change even where the same option is still listed first: only its id puts it there.
  const first = `Your top choice now is ${nameOf(s.top)}.`, turns = s.changes.filter(c => c.changesTop || c.level.length > 1); if (!turns.length) return [first, 'We tried each answer one step more and one step less, and each area one setting up and down. None of these changes it.'];
  const then = c => {
    if (!c.top) return 'nothing would have enough known to be scored';
    const others = c.level.length - 1; if (!others) return `${nameOf(c.top)} would come first`;
    return c.level.includes(s.top) ? `${others === 1 ? nameOf(c.level.find(id => id !== s.top)) : `${others} others`} would draw level with it` : `${nameOf(c.top)} and ${others === 1 ? nameOf(c.level.find(id => id !== c.top)) : `${others} others`} would come first together`;
  };
  return [first, ...turns.map(c => c.type === 'dimension' ? `If you set the area “${c.label}” to “${turnedTo(c.to)}”, ${then(c)}.` : `If “${c.label}” ${c.to === 0 ? 'did not matter to you' : `mattered a step ${c.direction === 'up' ? 'more' : 'less'}`}, ${then(c)}.`)];
}

/** One of the seven areas on the preferences page. `many` is what the list is of, such as "schemes". */
export const areaWords = ({ state, text }, many) => ({
  active: 'Counts in your match.', off: 'You have left this out. Nothing in it moves anything.', 'not-set': 'You have not answered anything about this, so it moves nothing.',
  'no-question': `We have no question about this for ${many}, so it moves nothing.`, 'not-published': `Not published. ${text} It cannot move anything.`
})[state];
