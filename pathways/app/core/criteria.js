/* Ready-made questions for the match. A profession says where its facts are; the sums live here, once.
 *
 * The point rules are the research's (12-personalisation-models.md, "Factors and points"). Every one follows the same
 * promise as score.js: a fact that is not published is unknown. It widens the range and is never read as a bad answer,
 * and a must-have answers 'unknown', never 'fail', when the fact that would settle it is missing.
 *
 * Each factory takes { id, label, question, dimension, ... } and returns a complete criterion. `stage` marks one that
 * only the staging level shows. `src(item, answer, ctx)` may name the source of the fact, for the explanation. */
import { fact, unknown } from './score.js?v=20261225143515-81b1cda715';
import { miles, roundMiles } from './geo.js?v=20261225143515-81b1cda715';

const list = names => names.length < 2 ? names[0] || '' : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
const number = value => typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value.replace(/[£,\s]/g, '')) : NaN;
const pass = text => ({ status: 'pass', text }), fail = text => ({ status: 'fail', text }), gap = text => ({ status: 'unknown', text });

/** An answer known only to lie between two values. The gap between them is the part that is unknown. That is not how much is
 * published: `published` is the share of the parts we were given, and it is what the page may call published. */
export function between(low, high, text, published) {
  const known = 1 - (high - low), said = published === undefined ? {} : { published };
  return { ...(known <= 1e-9 ? unknown(text) : fact(low / known, text, known)), ...said };
}
/** Full marks up to `comfortable`, none at `limit` or beyond, a straight line between. */
export const line = (value, comfortable, limit) => value <= comfortable ? 1 : value >= limit ? 0 : (limit - value) / (limit - comfortable);
/** 1 inside the distance wanted, falling to 0 at three times it. The rule the first distance questions use. */
export const near = (distance, wanted) => distance <= wanted ? 1 : Math.max(0, 1 - (distance - wanted) / (2 * wanted));
/** How much each part counts: by its length if every part has one, otherwise all the same. */
const lengths = parts => parts.every(p => Number.isFinite(p.length) && p.length > 0) ? parts.map(p => p.length) : parts.map(() => 1);
/** The average over the parts we know. `points` gives 0 to 1, or null when that part is not known. */
function average(parts, points) {
  const by = lengths(parts); let total = 0, known = 0, sum = 0;
  parts.forEach((p, i) => { const x = points(p); total += by[i]; if (x != null) { known += by[i]; sum += by[i] * x; } });
  return { known: total ? known / total : 0, fit: known ? sum / known : 0 };
}
/** The fields every criterion has, and only the optional ones that were given. `replaces`, `carry` and `rulesFrom` say which
 * older question this one takes over from, and how its answer and must-haves read here (carryOver in recommend.js).
 * `held` says whether an item has the fact. A question nothing in the list could answer is not asked. */
const OPTIONAL = ['stage', 'needsHome', 'src', 'replaces', 'carry', 'rulesFrom', 'unit', 'more', 'held'];
const base = (spec, rest) => ({ id: spec.id, label: spec.label, question: spec.question, dimension: spec.dimension, ...Object.fromEntries(OPTIONAL.filter(k => spec[k]).map(k => [k, spec[k]])), ...rest });
const withMust = (spec, must) => spec.mustOptions ? { must, mustLabel: spec.mustLabel, mustOptions: spec.mustOptions } : {};

/** Straight-line miles from home. `points(item, ctx)` gives one place, or null, for each part. The answer is a number of miles. */
export function distance(spec) {
  const measure = (item, ctx) => { const all = spec.points(item, ctx).map(p => miles(ctx.home, p)); return { all, known: all.filter(m => m != null).sort((a, b) => a - b) }; };
  return base({ needsHome: true, ...spec }, {
    type: 'one', options: spec.options,
    evaluate(item, answer, ctx) {
      if (!ctx.home) return unknown('Add your postcode to compare distance');
      const { all, known } = measure(item, ctx), wanted = number(answer);
      if (!known.length) return unknown('No location is published');
      if (!(wanted > 0)) return unknown('Say how far is comfortable');
      const from = roundMiles(known[0]), to = roundMiles(known.at(-1));
      return fact(known.reduce((s, m) => s + near(m, wanted), 0) / known.length, `${from === to ? from : `${from} to ${to}`} miles away in a straight line`, known.length / all.length);
    },
    ...withMust(spec, (item, value, ctx) => {
      if (!ctx.home) return gap('distance needs your postcode');
      const { all, known } = measure(item, ctx), limit = number(value);
      if (known.length && known.at(-1) > limit) return fail(`${roundMiles(known.at(-1))} miles away in a straight line`);
      return known.length < all.length || !all.length ? gap('not every location is published') : pass(`within ${limit} miles in a straight line`);
    })
  });
}

/** Read "30|75" as a comfortable journey and one that is too long. One piece of text, because that is what the saved choices can hold. */
export function readPair(answer) {
  const [comfortable, limit] = String(answer ?? '').split('|').map(number);
  return comfortable >= 0 && limit >= comfortable ? { comfortable, limit } : null;
}
/** The journey to each part. `parts(item, ctx)` gives [{ value, length? }]; a value of null is a place that is not known. */
export function journey(spec) {
  const unit = spec.unit || 'miles in a straight line', show = spec.show || roundMiles;
  const read = (item, ctx) => { const parts = spec.parts(item, ctx), known = parts.map(p => p.value).filter(Number.isFinite); return { parts, known, longest: known.length ? Math.max(...known) : null }; };
  return base(spec, {
    type: 'one', options: spec.options,
    evaluate(item, answer, ctx) {
      if (spec.needsHome && !ctx.home) return unknown('Add your postcode to compare journeys');
      const wanted = readPair(answer); if (!wanted) return unknown('Say what is comfortable and what is too far');
      const { parts, known, longest } = read(item, ctx); if (!known.length) return unknown('No placement has a published place');
      const a = average(parts, p => Number.isFinite(p.value) ? line(p.value, wanted.comfortable, wanted.limit) : null);
      return fact(a.fit, `the longest ${known.length < parts.length ? 'known ' : ''}journey is ${show(longest)} ${unit}`, a.known);
    },
    ...withMust(spec, (item, value, ctx) => {
      if (spec.needsHome && !ctx.home) return gap('journeys need your postcode');
      const { parts, known, longest } = read(item, ctx), limit = number(value);
      if (longest != null && longest > limit) return fail(`one journey is ${show(longest)} ${unit}`);
      return known.length < parts.length || !parts.length ? gap(`${parts.length - known.length} of ${parts.length} places are not published`) : pass(`every journey is within ${limit} ${unit}`);
    })
  });
}

/** Want, fine or rather not. Saved as a list such as ['want:cardiology', 'not:urology']. Anything left out is "fine". */
export const MARKS = [['want', 'Want'], ['fine', 'Fine'], ['not', 'Rather not']];
const POINTS = { want: 1, fine: 0.5, not: 0 };
export const readMarks = answer => new Map((Array.isArray(answer) ? answer : []).map(x => { const at = x.indexOf(':'); return [x.slice(at + 1), x.slice(0, at)]; }).filter(([, mark]) => Object.hasOwn(POINTS, mark)));
/** The same answer with one mark changed. "Fine" is what an unmarked option already means, so it is not kept. */
export function setMark(answer, key, mark) {
  const marks = readMarks(answer); marks.delete(key); if (mark !== 'fine' && Object.hasOwn(POINTS, mark)) marks.set(key, mark);
  return [...marks].map(([k, m]) => `${m}:${k}`);
}
/** Marks over an item's parts. `parts(item, ctx)` gives [{ tags: [key], length? }]; no tags means it is not published.
 * A part that names two things takes the average of their marks. */
export function tags(spec) {
  const name = spec.name || (key => key), prefix = spec.prefix ? `${spec.prefix} ` : '', nothing = spec.nothing || 'What the placements are is not published';
  return base(spec, {
    type: 'marks', marks: MARKS, options: spec.options,
    evaluate(item, answer, ctx) {
      const parts = spec.parts(item, ctx), marks = readMarks(answer), point = key => POINTS[marks.get(key) || 'fine'];
      const a = average(parts, p => p.tags.length ? p.tags.reduce((s, k) => s + point(k), 0) / p.tags.length : null);
      if (!a.known) return unknown(nothing);
      const all = [...new Set(parts.flatMap(p => p.tags))], marked = mark => list(all.filter(k => marks.get(k) === mark).map(name));
      const said = [marked('want') && `${marked('want')} (want)`, marked('not') && `${marked('not')} (rather not)`].filter(Boolean);
      return fact(a.fit, said.length ? `${prefix}includes ${said.join(' and ')}` : `${prefix}has nothing you marked`, a.known);
    },
    ...withMust(spec, (item, value, ctx) => {
      const parts = spec.parts(item, ctx);
      if (parts.some(p => p.tags.includes(value))) return fail(`${prefix}includes ${name(value)}`);
      return !parts.length || parts.some(p => !p.tags.length) ? gap(`${prefix}may include ${name(value)}: not every placement is published`) : pass(`${prefix}has no ${name(value)}`);
    })
  });
}

/** One site is full marks, then 67, 33 and nothing for four or more: the research's own round numbers. */
const SITES = [1, 0.67, 0.33, 0];
const sitePoints = n => SITES[Math.min(n, 4) - 1];
/** How many different sites. `sites(item, ctx)` gives a site id, or null, for each part. The answer is 'one' or 'variety'. */
export function spread(spec) {
  return base(spec, {
    type: 'one', options: spec.options || [['one', 'One place, as far as possible'], ['variety', 'A change of place']],
    evaluate(item, answer, ctx) {
      const all = spec.sites(item, ctx), named = new Set(all.filter(x => x != null)).size, gaps = all.filter(x => x == null).length;
      if (!named) return unknown('The sites are not published');
      // Each site we do not know could be one already named, or a new one.
      const few = sitePoints(named), many = sitePoints(named + gaps), text = gaps ? `${named} named ${named === 1 ? 'site' : 'sites'}, and ${gaps} not published` : named === 1 ? 'one site throughout' : `${named} different sites`;
      const published = (all.length - gaps) / all.length;
      return answer === 'variety' ? between(1 - few, 1 - many, text, published) : between(many, few, text, published);
    }
  });
}

/** How wide the mix is: different families, out of the number of parts. The answer 'deep' wants the opposite. `families(item, ctx)` gives a family, or null, for each part. */
export function breadth(spec) {
  return base(spec, {
    type: 'one', options: spec.options || [['broad', 'Yes, a wide mix']],
    evaluate(item, answer, ctx) {
      const all = spec.families(item, ctx), named = new Set(all.filter(x => x != null)).size, gaps = all.filter(x => x == null).length;
      if (!named) return unknown('What the placements are is not published');
      const low = named / all.length, high = (named + gaps) / all.length, text = `${named} different ${named === 1 ? 'area' : 'areas'} in ${all.length} ${all.length === 1 ? 'placement' : 'placements'}`;
      const published = (all.length - gaps) / all.length;
      return answer === 'deep' ? between(1 - high, 1 - low, text, published) : between(low, high, text, published);
    }
  });
}

/* Pay and hours. Neither medicine nor dentistry publishes these for each option, so today only the general model carries them. */
const pounds = n => `£${n.toLocaleString('en-GB', { maximumFractionDigits: 2 })}`;
/** An amount as it is saved: a number, and '|more' if a higher one is better still. Nothing if it is not a real amount. */
export function amountAnswer(value, more = false) { const n = number(value); return n > 0 ? `${n}${more ? '|more' : ''}` : ''; }
/** Read it back, to show it in the box. */
export const readAmount = answer => { const [value = '', more] = String(answer ?? '').split('|'); return { value, more: more === 'more' }; };
/** Pay against the person's own floor, never against other options. `amount(item, ctx)` gives { amount, amountMax?, period? }.
 * At the floor or above is full marks. Below it the marks fall to nothing at `fall` (a fifth) under.
 * More is only better if they ask for that, with "30000|more": then the floor is half marks, and full marks are half as much again. */
export function salary(spec) {
  const { fall = 0.2, period = 'year' } = spec;
  const read = (item, ctx) => { const a = spec.amount(item, ctx); return a && a.amount > 0 && (a.period || period) === period ? { low: a.amount, high: a.amountMax > a.amount ? a.amountMax : a.amount } : null; };
  const said = pay => pay.low === pay.high ? pounds(pay.low) : `${pounds(pay.low)} to ${pounds(pay.high)}`;
  return base(spec, {
    type: 'amount', options: spec.options || [], unit: spec.unit || `£ a ${period}`, more: 'More is better still',
    evaluate(item, answer, ctx) {
      const [first, more] = String(answer).split('|'), floor = number(first), pay = read(item, ctx);
      if (!pay) return unknown('Pay is not published');
      if (!(floor > 0)) return unknown('Say the lowest pay you would be comfortable with');
      const under = x => Math.max(0, 1 - (floor - x) / (floor * fall));
      const points = x => more !== 'more' ? x >= floor ? 1 : under(x) : x >= floor ? Math.min(1, 0.5 + (x - floor) / floor) : under(x) / 2;
      return between(points(pay.low), points(pay.high), `${said(pay)} a ${period}, ${pay.low >= floor ? 'at or above' : pay.high >= floor ? 'around' : 'below'} your ${pounds(floor)}`, 1);
    },
    ...withMust(spec, (item, value, ctx) => {
      const pay = read(item, ctx), floor = number(value);
      return !pay ? gap('pay is not published') : pay.high < floor ? fail(`${said(pay)} a ${period}`) : pay.low < floor ? gap(`${said(pay)} a ${period}, depending on the post`) : pass(`${said(pay)} a ${period}`);
    })
  });
}
/** Weekly hours against the person's own ceiling. Over it, the marks fall to nothing at `fall` (a quarter) above. */
export function hours(spec) {
  const { fall = 0.25 } = spec, read = (item, ctx) => { const h = spec.hours(item, ctx); return Number.isFinite(h) && h > 0 ? h : null; };
  return base(spec, {
    type: 'amount', options: spec.options || [], unit: spec.unit || 'hours a week',
    evaluate(item, answer, ctx) {
      const h = read(item, ctx), most = number(answer);
      if (h == null) return unknown('Weekly hours are not published');
      if (!(most > 0)) return unknown('Say the most hours you would be comfortable with');
      return fact(line(h, most, most * (1 + fall)), `${h} hours a week, ${h <= most ? 'within' : 'over'} your ${most}`);
    },
    ...withMust(spec, (item, value, ctx) => { const h = read(item, ctx); return h == null ? gap('weekly hours are not published') : h > number(value) ? fail(`${h} hours a week`) : pass(`${h} hours a week`); })
  });
}

/** A published field against the values the person chose. `read(item, ctx)` gives the value; several values mean "one of these,
 * and it does not say which". `other` is what a value they did not choose is worth. The answer `either` accepts them all. */
export function choice(spec) {
  const { other = 0, either, say = String, missing = 'Not published' } = spec;
  const read = (item, ctx) => { const v = spec.read(item, ctx); return (Array.isArray(v) ? v : [v]).filter(x => x !== undefined && x !== null && x !== '').map(String); };
  return base(spec, {
    type: spec.type || 'many', options: spec.options,
    evaluate(item, answer, ctx) {
      const values = read(item, ctx); if (!values.length) return unknown(missing);
      const wanted = [].concat(answer).map(String), points = values.map(v => wanted.includes(v) || (either && wanted.includes(either)) ? 1 : other);
      return between(Math.min(...points), Math.max(...points), values.map(say).join(' or '), 1);
    },
    ...withMust(spec, (item, value, ctx) => {
      const values = read(item, ctx), hits = values.filter(v => v === String(value)).length, text = values.map(say).join(' or ');
      return !values.length ? gap(missing.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())) : !hits ? fail(text) : hits < values.length ? gap(text) : pass(text);
    })
  });
}
