/* The match, explained. score.js does the sums; this says what went into them, and what would change them.
 *
 * What it adds:
 *  - seven dimensions, each of which a person can turn up or down as a whole;
 *  - must-haves kept apart from preferences, because only a must-have can rule an option out;
 *  - for every factor: how much is published, what it added or took away, and where the fact came from;
 *  - which single change of weight would change the top choice.
 *
 * What it never does: use how popular something was, or who the person is; estimate what they will be allocated; or
 * reorder the list because of its own warnings. */
import { activeCriteria, display, explain, scoreAll, scoreItem } from './score.js?v=20261225165446-6390424edc';

export const DIMENSIONS = [
  { id: 'geography', label: 'Geography', text: 'Which part of the UK it is in, and how far that area is from home.' },
  { id: 'commute', label: 'Commute', text: 'How far each place you would work in is from home.' },
  { id: 'salary', label: 'Salary', text: 'What the post pays, against the least you would be comfortable with.' },
  { id: 'lifestyle', label: 'Lifestyle', text: 'Working hours and when you would work them.' },
  { id: 'specialty', label: 'Specialty exposure', text: 'The kinds of work you would see, and how wide the mix is.' },
  { id: 'environment', label: 'Training environment', text: 'The places you would train in: how many, how big, what they have and how they are arranged.' },
  { id: 'career', label: 'Career goals', text: 'Length, core training and options that fit where you want to go next.' }
];
/** Off, turned down, as it is, turned up, and turned up a lot. */
export const EMPHASIS = [0, 0.5, 1, 1.5, 2];
/** Shown with every result, whatever it says. */
export const CAVEATS = {
  order: 'This is an order made from your own answers and published facts.',
  allocation: 'It is not a chance of being allocated.',
  quality: 'It is not a judgement of training quality.',
  gaps: 'Missing information widens the range. It does not count against an option.'
};
/** Fields no criterion may read. What other people chose in other years says nothing about what suits this person, and
 * nothing about the person, or about money changing hands, may move an option. A test watches every read. */
export const FORBIDDEN_INPUTS = [
  'firstPreferences', 'firstChoices', 'history', 'ratio', 'median', 'last', 'accepted', 'applicants', 'rank', 'sjt',
  'age', 'dateOfBirth', 'sex', 'gender', 'ethnicity', 'race', 'religion', 'disability', 'health', 'pregnancy', 'orientation', 'maritalStatus', 'nationality', 'immigration',
  'medicalSchool', 'medicalSchools', 'dentalSchool', 'schoolType', 'deprivation', 'eligible', 'eligibility', 'priorityProgrammes',
  'trainer', 'supervisor', 'rating', 'ratings', 'reviews', 'sponsored', 'sponsor', 'promoted', 'paid', 'payment',
  // Facts shown beside an option, to read: last year's scheme packs, and rent for an area far wider than any one post.
  'facts', 'schemeFacts', 'statedPlaces', 'areaFacts', 'rent', 'rentAll', 'rentOneBed', 'rentTwoBed', 'annualChangePct'
];
/** The research's rule: a range wider than this "needs your decision". Neighbours whose ranges overlap at all are "too close to call". */
export const TOO_WIDE = 0.4;
const EPS = 1e-9;

/** The questions to ask at this level. The beta pages never see one marked for staging. At staging, a question that a newer
 * one `replaces` (an id, or a list of ids) is left out, so that nothing is asked or counted twice. */
export function criteriaFor(criteria, { staging = false } = {}) {
  const open = (criteria || []).filter(c => !c.stage || (staging && c.stage === 'staging')), old = new Set(open.flatMap(c => c.replaces || []));
  return open.filter(c => !old.has(c.id));
}
/** Saved choices, read with these questions. An answer to a question that has been replaced is handed to the newer one,
 * unless the newer one has been answered, or cleared, itself: then the newer answer wins. A must-have moves the same way.
 * An older answer set to Ignore is not mixed with one that counts. If all of them are ignored, they are read, and still ignored.
 * Older questions and the newer ones that take over from them do not always come one to one. `shared` keeps the older answers
 * counting for as much together as they did: it is worked into the sums (prepare), and the weight shown stays the one they chose.
 * Nothing saved is changed, so the older pages still find the older answers. Must-haves keep their places in the list. */
export function carryOver(criteria, prefs) {
  const saved = prefs?.answers || {}, answers = { ...saved }, weights = { ...prefs?.weights }, shared = {}, now = new Set(criteria.map(c => c.id));
  for (const c of criteria) if (c.carry && !Object.hasOwn(answers, c.id)) {
    const old = [].concat(c.replaces).filter(id => Object.hasOwn(saved, id)), counted = old.filter(id => Number(weights[id]) > 0 && (Array.isArray(saved[id]) ? saved[id].length : saved[id] !== '')), used = counted.length ? counted : old;
    const answer = c.carry(Object.fromEntries(used.map(id => [id, saved[id]]))); if (answer === undefined || !answer.length) continue;
    const before = used.map(id => Number(weights[id])).filter(Number.isFinite), heirs = criteria.filter(x => x.carry && String(x.replaces) === String(c.replaces)).length;
    answers[c.id] = answer; if (!Object.hasOwn(weights, c.id) && before.length) weights[c.id] = Math.max(...before);
    const part = counted.length ? before.reduce((s, w) => s + w, 0) / heirs / Math.max(...before) : 1; if (part !== 1) shared[c.id] = part;
  }
  const hard = (prefs?.hard || []).map(r => { const next = now.has(r.id) ? null : criteria.find(c => c.rulesFrom === r.id); return next ? { ...r, id: next.id } : r; });
  return { ...prefs, answers, weights, hard, ...(Object.keys(shared).length && { shared }) };
}

/** How much a dimension counts: 1 unless the person has said otherwise. */
export function emphasisOf(prefs, dimension) {
  const e = prefs?.emphasis?.[dimension];
  return typeof e === 'number' && Number.isFinite(e) ? Math.max(0, Math.min(2, e)) : 1;
}
/** Turn emphasis into the weights score.js understands. With no emphasis they are the person's own, untouched. */
function prepare(criteria, prefs, ctx) {
  const closed = ctx.notPublished || {}, isClosed = c => Object.hasOwn(closed, c.dimension);
  const weights = { ...prefs?.weights };
  for (const c of criteria) if (Object.hasOwn(weights, c.id)) weights[c.id] = isClosed(c) ? 0 : Number(weights[c.id]) * emphasisOf(prefs, c.dimension) * (prefs.shared?.[c.id] ?? 1);
  // Where a profession publishes nothing, a must-have has nothing to check. Say so, and never rule anything out by it.
  const usable = criteria.map(c => isClosed(c) && c.must ? { ...c, must: () => ({ status: 'unknown', text: closed[c.dimension] }) } : c);
  return { criteria: usable, prefs: { ...prefs, weights }, own: prefs, closed, byId: new Map(criteria.map(c => [c.id, c])) };
}

/** One score, with the emphasis counted, in the shape the cards already use. The weights shown stay the ones the person chose. */
export function scoreWith(item, criteria, prefs, ctx = {}) {
  const setup = prepare(criteria, prefs, ctx), result = scoreItem(item, setup.criteria, setup.prefs, ctx);
  return { ...result, reasons: result.reasons.map(r => ({ ...r, weight: Number(prefs.weights[r.id]) })) };
}
/** Saved choices with the emphasis already worked into the weights, for the parts of score.js that take a whole list. */
export const settled = (criteria, prefs, ctx = {}) => prepare(criteria, prefs, ctx).prefs;

const share = (part, whole) => whole ? part / whole : 0;
/** How much of a fact is known, as a whole number. Never 0 or 100 for something in between. */
export const percent = known => Math.max(1, Math.min(99, Math.round(known * 100)));

/** Turn one score into its explanation. Nothing here can change the score. */
function describe(item, result, setup, ctx) {
  const total = result.reasons.reduce((s, r) => s + r.weight, 0);
  const factors = result.reasons.map(r => {
    const c = setup.byId.get(r.id);
    return {
      id: r.id, label: r.label, dimension: c.dimension ?? null, weight: Number(setup.own.weights[r.id]), emphasis: emphasisOf(setup.own, c.dimension), share: share(r.weight, total),
      known: r.known, published: r.published ?? r.known, fit: r.fit, direction: r.direction, waiting: !!c.needsHome && !ctx.home,
      // The unknown part sits at the neutral middle, so only what is known can add or take away.
      contribution: r.known ? 100 * share(r.weight, total) * r.known * (r.fit - 0.5) : 0,
      text: r.text, missing: r.known < 1, src: (r.published ?? r.known) > 0 ? c.src?.(item, setup.prefs.answers?.[r.id], ctx) ?? null : null
    };
  });
  const dimensions = DIMENSIONS.map(d => {
    const mine = factors.filter(f => f.dimension === d.id), weight = mine.reduce((s, f) => s + f.share, 0), closed = Object.hasOwn(setup.closed, d.id);
    return {
      id: d.id, label: d.label, share: weight, emphasis: emphasisOf(setup.own, d.id), known: share(mine.reduce((s, f) => s + f.share * f.known, 0), weight), contribution: mine.reduce((s, f) => s + f.contribution, 0),
      state: closed ? 'not-published' : mine.length ? 'active' : 'not-set', text: closed ? setup.closed[d.id] : d.text
    };
  });
  const { low, mid, high } = result;
  return {
    state: result.state, band: result.band ?? null,
    range: mid === undefined ? null : { low, mid, high, width: high - low, display: { low: display(low), high: display(high) } },
    coverage: result.coverage,
    constraints: result.hard.map(({ id, label, status, text }) => ({ id, label, status, text, ...(setup.byId.get(id)?.needsHome && !ctx.home && { waiting: true }) })),
    factors, dimensions,
    unknowns: factors.filter(f => f.missing).map(f => ({ id: f.id, label: f.label, text: f.published >= 1 ? `${f.text}. That does not settle it.` : f.published ? `Only ${percent(f.published)}% of this is known.` : `${f.text}.` })),
    summary: explain(result), caveats: Object.values(CAVEATS)
  };
}

/** One option, explained. ctx is { cat, home, notPublished }, where notPublished is the profession's DIMENSIONS_NOT_PUBLISHED. */
export function recommend(item, criteria, prefs, ctx = {}) {
  const setup = prepare(criteria, prefs, ctx);
  return describe(item, scoreItem(item, setup.criteria, setup.prefs, ctx), setup, ctx);
}

/** Each of the seven areas as this person has left it, before any option is looked at. For the preferences page. */
export function areas(criteria, prefs, ctx = {}) {
  const closed = ctx.notPublished || {}, answered = activeCriteria(criteria, prefs);
  return DIMENSIONS.map(d => {
    const mine = answered.some(c => c.dimension === d.id), emphasis = emphasisOf(prefs, d.id), shut = Object.hasOwn(closed, d.id);
    return { id: d.id, label: d.label, emphasis, state: shut ? 'not-published' : !criteria.some(c => c.dimension === d.id && !c.ruleOnly) ? 'no-question' : !mine ? 'not-set' : emphasis ? 'active' : 'off', text: shut ? closed[d.id] : d.text };
  });
}

/** The two warnings, for rows { item, result } in the order they are shown. They are marks beside a row, and never move it. */
export function flag(rows) {
  const out = rows.map(({ result: r }) => ({ tooClose: false, tooCloseTo: [], needsDecision: ['scored', 'insufficient'].includes(r.state) && r.high - r.low > TOO_WIDE + EPS }));
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i]; if (a.result.state !== 'scored' || b.result.state !== 'scored') continue;
    if (a.result.low <= b.result.high + EPS && b.result.low <= a.result.high + EPS) {
      out[i - 1].tooClose = out[i].tooClose = true; out[i - 1].tooCloseTo.push(b.item.id); out[i].tooCloseTo.push(a.item.id);
    }
  }
  return out;
}
/** Every option in scoreAll's order, explained, with its two warnings. */
export function rankAll(items, criteria, prefs, ctx = {}) {
  const setup = prepare(criteria, prefs, ctx);
  const rows = scoreAll(items, setup.criteria, setup.prefs, ctx), flags = flag(rows);
  return rows.map(({ item, result }, i) => ({ item, result, recommendation: describe(item, result, setup, ctx), ...flags[i] }));
}

/** The same criteria, but each answer is worked out once for each item. Only the weights change between tries. */
function remember(criteria, ctx) {
  const once = (map, key, make) => { if (!map.has(key)) map.set(key, make()); return map.get(key); };
  return criteria.map(c => {
    const facts = new Map(), rules = new Map();
    return { ...c, evaluate: (item, answer) => once(facts, item, () => c.evaluate(item, answer, ctx)), ...(c.must && { must: (item, value) => once(once(rules, value, () => new Map()), item, () => c.must(item, value, ctx)) }) };
  });
}
const step = (value, by) => { let at = 0; EMPHASIS.forEach((e, i) => { if (Math.abs(e - value) < Math.abs(EMPHASIS[at] - value)) at = i; }); return EMPHASIS[at + by]; };

/** Would one small change of mind change the top choice? Tries each weight one point up and down, and each dimension one step.
 * `level` names every option with the same score as the first, because a tie is broken by id and is nobody's choice. */
export function sensitivity(items, criteria, prefs, ctx = {}) {
  const closed = ctx.notPublished || {}, quick = remember(criteria, ctx), changes = [];
  const best = p => { const setup = prepare(quick, p, ctx), rows = scoreAll(items, setup.criteria, setup.prefs, ctx).filter(r => r.result.state === 'scored'); return rows.filter(r => rows[0].result.mid - r.result.mid < EPS && rows[0].result.coverage - r.result.coverage < EPS).map(r => r.item.id); };
  const level = best(prefs), top = level[0] ?? null, answered = activeCriteria(criteria, prefs).filter(c => !Object.hasOwn(closed, c.dimension));
  const attempt = (type, id, label, direction, from, to, p) => { const now = best(p), next = now[0] ?? null; changes.push({ type, id, label, direction, from, to, top: next, level: now, changesTop: next !== top }); };
  for (const c of answered) {
    if (emphasisOf(prefs, c.dimension) === 0) continue; // its whole dimension is off, so its weight cannot matter
    const from = Number(prefs.weights[c.id]);
    for (const [direction, to] of [['down', Math.max(0, from - 1)], ['up', Math.min(5, from + 1)]]) if (to !== from) attempt('criterion', c.id, c.label, direction, from, to, { ...prefs, weights: { ...prefs.weights, [c.id]: to } });
  }
  for (const d of DIMENSIONS) {
    if (!answered.some(c => c.dimension === d.id)) continue;
    const from = emphasisOf(prefs, d.id);
    for (const [direction, to] of [['down', step(from, -1)], ['up', step(from, 1)]]) if (to !== undefined) attempt('dimension', d.id, d.label, direction, from, to, { ...prefs, emphasis: { ...prefs.emphasis, [d.id]: to } });
  }
  return { top, level, changes, flips: changes.filter(c => c.changesTop), steady: !changes.some(c => c.changesTop) };
}
