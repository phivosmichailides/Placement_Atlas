/* Personal compatibility scoring.
 *
 * Three things this module deliberately does not do:
 *  - it does not rate training quality;
 *  - it does not estimate the chance of being allocated;
 *  - it does not treat missing information as a mark against an option.
 *
 * Each criterion returns how much of the answer is known (0..1) and, for the known part, how well it fits (0..1).
 * The unknown part counts as neither for nor against: it sits in the middle, and widens the range that is shown. So a gap
 * is not a mark against an option, and an option we know little about cannot lead the list on one good fact.
 */

export const MIN_COVERAGE = 0.5;

const clamp = value => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));

export const unknown = text => ({ known: 0, fit: 0, text });
/** `known` is how far the answer is settled. Where that is not the same as how much is published, `published` says the second:
 * two named days are all published, and still do not say which one it would be. Only the words use it, never the score. */
export const fact = (fit, text, known = 1) => ({ known: clamp(known), fit: clamp(fit), text });

export function band(value) {
  if (value >= 0.75) return 'Strong match';
  if (value >= 0.55) return 'Good match';
  if (value >= 0.35) return 'Mixed match';
  return 'Weak match';
}

/** Round to the nearest 5 so the display never claims more precision than the inputs support. */
export const display = value => Math.round(clamp(value) * 20) * 5;

export function activeCriteria(criteria, prefs) {
  return criteria.filter(c => Number(prefs?.weights?.[c.id]) > 0 && hasAnswer(prefs.answers?.[c.id], c));
}

function hasAnswer(answer, criterion) {
  if (criterion.needsAnswer === false) return true;
  if (Array.isArray(answer)) return answer.length > 0;
  return answer !== undefined && answer !== null && answer !== '';
}

export function scoreItem(item, criteria, prefs, ctx = {}) {
  const active = activeCriteria(criteria, prefs);
  const hard = (prefs?.hard || []).map(rule => {
    const criterion = criteria.find(c => c.id === rule.id);
    if (!criterion?.must) return null;
    const outcome = criterion.must(item, rule.value, ctx);
    return { id: rule.id, label: criterion.label, ...outcome };
  }).filter(Boolean);
  const failed = hard.filter(h => h.status === 'fail');

  let total = 0, known = 0, sum = 0;
  const reasons = [];
  for (const criterion of active) {
    const weight = Number(prefs.weights[criterion.id]);
    const result = criterion.evaluate(item, prefs.answers?.[criterion.id], ctx);
    total += weight;
    known += weight * result.known;
    sum += weight * result.known * result.fit;
    reasons.push({
      id: criterion.id, label: criterion.label, weight, text: result.text,
      known: result.known, fit: result.fit, ...(result.published !== undefined && { published: result.published }),
      direction: result.known === 0 ? 'unknown' : result.fit >= 0.6 ? 'for' : result.fit <= 0.35 ? 'against' : 'neutral'
    });
  }
  reasons.sort((a, b) => b.weight * Math.abs(b.fit - 0.5) * b.known - a.weight * Math.abs(a.fit - 0.5) * a.known || a.id.localeCompare(b.id));

  const base = { reasons, hard, failed, coverage: total ? known / total : 0, active: active.length };
  if (!total) return { ...base, state: failed.length ? 'excluded' : 'not-personalised' };
  const low = sum / total, high = (sum + (total - known)) / total, mid = (low + high) / 2;
  const state = failed.length ? 'excluded' : base.coverage < MIN_COVERAGE ? 'insufficient' : 'scored';
  return { ...base, state, mid, low, high, band: state === 'scored' ? band(mid) : null };
}

const STATE_ORDER = { scored: 0, 'not-personalised': 1, insufficient: 1, excluded: 2 };

/** Which of two results goes first, or 0. The one place this is decided, so that a page cannot order a list in a way of its own. */
export const compareResults = (a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state] ||
  (a.state === 'scored' && b.state === 'scored' ? b.mid - a.mid || b.coverage - a.coverage : 0);

/** Best match first. Options we cannot score are kept as their own group, not pushed below weak matches as if they were bad. */
export function scoreAll(items, criteria, prefs, ctx = {}) {
  return items.map(item => ({ item, result: scoreItem(item, criteria, prefs, ctx) }))
    .sort((a, b) => compareResults(a.result, b.result) || String(a.item.id).localeCompare(String(b.item.id)));
}

/** One or two plain sentences saying why an option sits where it does. */
export function explain(result) {
  if (result.state === 'not-personalised') return 'Set your preferences to see how this compares with what you want.';
  if (result.state === 'excluded') return `Ruled out by your own must-have: ${result.failed.map(f => f.text).join('; ')}.`;
  const list = direction => result.reasons.filter(r => r.direction === direction).slice(0, 3).map(r => r.text);
  const parts = [];
  const pros = list('for'), cons = list('against'), gaps = result.reasons.filter(r => r.known < 1);
  if (result.state === 'insufficient') parts.push('Too little is published to score this fairly.');
  if (pros.length) parts.push(`For you: ${pros.join('; ')}.`);
  if (cons.length) parts.push(`Against: ${cons.join('; ')}.`);
  if (gaps.length) parts.push(`Not fully known: ${gaps.map(g => g.label.toLowerCase()).join(', ')}.`);
  return parts.join(' ') || 'Nothing here stands out for or against your preferences.';
}

/** Compare how the same options rank under several named preference sets. */
export function compareScenarios(items, criteria, scenarios, ctx = {}, limit = 10) {
  const runs = scenarios.map(s => ({ id: s.id, name: s.name, ranked: scoreAll(items, criteria, s.prefs, ctx).filter(r => r.result.state === 'scored') }));
  const ids = new Set(runs.flatMap(r => r.ranked.slice(0, limit).map(x => x.item.id)));
  return [...ids].map(id => ({
    id, item: items.find(i => i.id === id),
    positions: runs.map(r => { const i = r.ranked.findIndex(x => x.item.id === id); return i < 0 ? null : i + 1; })
  })).sort((a, b) => (a.positions[0] ?? 1e9) - (b.positions[0] ?? 1e9) || a.id.localeCompare(b.id));
}
