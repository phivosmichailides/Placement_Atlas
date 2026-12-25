/* Medicine: UK Foundation Programme. Words, stages, filters and criteria that only make sense here. */
import { fact, unknown } from '../core/score.js?v=20261225143515-81b1cda715';
import { breadth, journey, spread, tags } from '../core/criteria.js?v=20261225143515-81b1cda715';
import { miles, roundMiles } from '../core/geo.js?v=20261225143515-81b1cda715';
import { AREAS, LABEL, SPECIALTIES } from '../core/specialty.js?v=20261225143515-81b1cda715';

export const id = 'medicine';
export const name = 'Medicine';
export const strap = 'UK Foundation Programme, starting August 2027';

/* Where the applicant is decides what is worth looking at. */
export const STAGES = [
  { id: 'exploring', label: 'Just looking', hint: 'You have not applied yet, or you are planning ahead.', focus: 'schools' },
  { id: 'applied', label: 'Applied, waiting for a school', hint: 'Your foundation school order in Oriel closes at midday on 10 February 2027.', focus: 'schools' },
  { id: 'school', label: 'I have my foundation school', hint: 'Next, you rank groups. In Northern Ireland you go straight to programmes.', focus: 'groups', needs: 'school' },
  { id: 'group', label: 'I have my group', hint: 'Now you rank the programmes in it.', focus: 'programmes', needs: 'group' },
  { id: 'programme', label: 'I have my programme', hint: 'Look at your rotations and plan the move.', focus: 'programmes', needs: 'group' }
];
export const KINDS = {
  schools: { one: 'foundation school', many: 'Foundation schools', table: 'schools' },
  groups: { one: 'group', many: 'Groups', table: 'groups' },
  programmes: { one: 'programme', many: 'Programmes', table: 'programmes' }
};
/** What each list can be filtered by. core/searches.js says what each part means. */
export const FILTERS = {
  schools: [{ id: 'nation', label: 'Nation', read: s => s.nation, options: ['England', 'Scotland', 'Wales', 'Northern Ireland'].map(n => [n, n]) }],
  groups: [],
  programmes: [
    { id: 'specialty', label: 'Includes', every: true, read: p => p.posts.flatMap(x => [x.specialty, ...(x.also || [])]), name: key => specialtyName(key) },
    { id: 'site', label: 'At', read: p => p.posts.map(x => x.siteId), name: (id, cat) => cat.byId.get(id)?.name },
    { id: 'group', label: 'Group', read: p => p.groupId, name: (id, cat) => cat.byId.get(id)?.name || 'Other' },
    { id: 'kind', param: 'type', label: 'Type', read: p => p.kind }
  ]
};
export const SAVED_NOTE = 'Saving is a note to yourself. It is not part of your ranking, it is not sent to Oriel, and it makes no difference to where you are placed.';
/** What hiding does and does not do. Said on the ranking page and wherever something can be hidden one at a time. Medicine only:
 * leaving something out means something else in dentistry. */
export const HIDE_NOTE = {
  schools: 'Hiding only affects Placement Atlas. Oriel still needs every school in your order.',
  // What leaving a group out does in 2027 has not been said (research/medicine-dentistry-expansion/02-medicine-pathway.md, step 7). The rule about programmes is not a rule about groups.
  groups: 'Hiding only affects Placement Atlas. What happens in 2027 if you leave a group out has not been published, so rank every group.',
  programmes: 'Hiding only affects Placement Atlas. In Oriel, if none of your choices has room, you can be placed at random in one you left out.'
};
export const TABS = [['overview', 'Overview'], ['explore', 'Explore'], ['compare', 'Compare'], ['ranking', 'My ranking'], ['preferences', 'Preferences'], ['allocation', 'How places are decided'], ['import', 'Load a file']];

export const specialtyName = key => LABEL[key]?.label ?? 'Not recognised';
/** In the middle of a sentence. */
const lower = key => specialtyName(key).replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase());
export const title = item => item.name || item.code;

/** Placements by area. Cells that name two specialties count once, under the first. */
export function exposure(programme) {
  const counts = Object.fromEntries(AREAS.map(a => [a, 0])); let unknownPosts = 0;
  for (const p of programme.posts) if (LABEL[p.specialty]) counts[LABEL[p.specialty].area]++; else unknownPosts++;
  return { rows: AREAS.map(a => ({ area: a, count: counts[a] })).filter(r => r.count).sort((x, y) => y.count - x.count), total: programme.posts.length, unknown: unknownPosts };
}

/** Where the placements are, and how far from home. Placements with no published hospital are counted, not guessed. */
export function travel(programme, cat, home) {
  const legs = programme.posts.map(p => { const site = p.siteId ? cat.byId.get(p.siteId) : null; return { post: p, site, miles: miles(home, site) }; });
  const known = legs.filter(l => l.miles != null), named = [...new Set(legs.filter(l => l.site).map(l => l.site.id))];
  return { legs, known: known.length, total: legs.length, furthest: known.length ? Math.max(...known.map(l => l.miles)) : null, average: known.length ? known.reduce((s, l) => s + l.miles, 0) / known.length : null, sites: named.length, noSite: legs.filter(l => !l.site).length };
}

const has = (programme, key) => programme.posts.some(p => p.specialty === key || p.also?.includes(key));
const list = names => names.length < 2 ? names[0] || '' : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
/** 1 inside the distance wanted, falling to 0 at three times it. */
const near = (distance, wanted) => distance <= wanted ? 1 : Math.max(0, 1 - (distance - wanted) / (2 * wanted));
const DISTANCES = [['10', 'Within 10 miles'], ['25', 'Within 25 miles'], ['50', 'Within 50 miles'], ['100', 'Within 100 miles']];
const specialtyOptions = SPECIALTIES.filter(s => !['colorectal', 'upper-gi', 'hepatobiliary', 'hepatology', 'breast', 'transplant', 'paediatric-surgery', 'medical-education', 'maxillofacial', 'rehabilitation', 'histopathology'].includes(s[0])).map(s => [s[0], s[1], s[2]]);

const schoolPoints = (school, home) => school.towns.map(t => ({ t, m: miles(home, t) })).filter(x => x.m != null).sort((a, b) => a.m - b.m);

/** Where the fact came from: the row's own source. */
const own = item => item.src ?? null;
const programmeCriteria = [
  {
    id: 'want', label: 'Specialties you want', dimension: 'specialty', src: own, question: 'Which specialties would you like to try?', type: 'many', options: specialtyOptions,
    evaluate(p, answer) {
      const known = p.posts.filter(x => x.specialty).length / (p.posts.length || 1), found = answer.filter(k => has(p, k));
      if (!known) return unknown('Specialties are not published');
      return fact(Math.min(1, found.length / Math.min(answer.length, 3)), found.length ? `includes ${list(found.map(lower))}` : `has none of the specialties you chose`, known);
    },
    must: (p, value) => has(p, value) ? { status: 'pass', text: `includes ${lower(value)}` } : !p.posts.length || p.posts.some(x => !x.specialty) ? { status: 'unknown', text: `may include ${lower(value)}: ${p.posts.length ? 'one placement is' : 'the placements are'} not published` } : { status: 'fail', text: `no ${lower(value)} placement` },
    mustLabel: 'Must include', mustOptions: specialtyOptions
  },
  {
    id: 'avoid', label: 'Specialties you would rather not do', dimension: 'specialty', src: own, question: 'Anything you would rather not do?', type: 'many', options: specialtyOptions,
    evaluate(p, answer) {
      const known = p.posts.filter(x => x.specialty).length / (p.posts.length || 1), found = answer.filter(k => has(p, k));
      if (!known) return unknown('Specialties are not published');
      return fact(found.length ? Math.max(0, 0.4 - 0.2 * (found.length - 1)) : 1, found.length ? `includes ${list(found.map(lower))}` : 'avoids what you would rather not do', known);
    }
  },
  {
    id: 'distance', label: 'Distance from home', dimension: 'commute', src: own, question: 'How far from home is comfortable?', type: 'one', options: DISTANCES, needsHome: true,
    evaluate(p, answer, ctx) {
      if (!ctx.home) return unknown('Add your postcode to compare distance');
      const t = travel(p, ctx.cat, ctx.home);
      if (!t.known) return unknown('No placement has a published location');
      const wanted = Number(answer), legs = t.legs.filter(l => l.miles != null);
      return fact(legs.reduce((s, l) => s + near(l.miles, wanted), 0) / legs.length, `furthest known placement is ${roundMiles(t.furthest)} miles away`, t.known / t.total);
    },
    must(p, value, ctx) {
      const t = travel(p, ctx.cat, ctx.home), limit = Number(value);
      if (!ctx.home) return { status: 'unknown', text: 'distance needs your postcode' };
      if (t.furthest > limit) return { status: 'fail', text: `a placement is ${roundMiles(t.furthest)} miles away` };
      return !t.total ? { status: 'unknown', text: 'the placements are not published' } : t.known < t.total ? { status: 'unknown', text: `${t.total - t.known} of ${t.total} placements have no published location` } : { status: 'pass', text: `every placement is within ${limit} miles` };
    },
    mustLabel: 'Every placement within', mustOptions: DISTANCES.map(([v, l]) => [v, l.replace('Within ', '')])
  },
  {
    id: 'settled', label: 'Staying in one place', dimension: 'environment', src: own, question: 'Would you rather stay at one hospital?', type: 'one', options: [['one', 'Yes, as few moves as possible'], ['variety', 'No, I would like to see different hospitals']],
    evaluate(p, answer, ctx) {
      const t = travel(p, ctx.cat, null);
      if (!t.sites) return unknown('Hospitals are not published');
      const few = t.sites === 1 ? 1 : t.sites === 2 ? 0.5 : 0.15;
      return fact(answer === 'one' ? few : 1 - few, t.sites === 1 ? 'one named hospital throughout' : `${t.sites} different named sites`, (t.total - t.noSite) / t.total);
    }
  },
  {
    id: 'mix', label: 'Mix of areas', dimension: 'specialty', src: own, question: 'Broad mix, or more depth?', type: 'one', options: [['broad', 'A broad mix'], ['deep', 'More time in fewer areas']],
    evaluate(p, answer) {
      const e = exposure(p); if (e.unknown === e.total) return unknown('Specialties are not published');
      const spread = Math.min(1, (e.rows.length - 1) / 3);
      return fact(answer === 'broad' ? spread : 1 - spread, `placements in ${e.rows.length} ${e.rows.length === 1 ? 'area' : 'areas'}`, 1 - e.unknown / e.total);
    }
  }
];

const schoolCriteria = [
  {
    id: 'distance', label: 'Distance from home', dimension: 'geography', src: own, question: 'How far from home is comfortable?', type: 'one', options: DISTANCES, needsHome: true,
    evaluate(s, answer, ctx) {
      if (!ctx.home) return unknown('Add your postcode to compare distance');
      const pts = schoolPoints(s, ctx.home); if (!pts.length) return unknown('We could not place the areas this school lists, so distance is not known');
      const wanted = Number(answer);
      return fact(pts.reduce((sum, p) => sum + near(p.m, wanted), 0) / pts.length, `listed towns are ${roundMiles(pts[0].m)} to ${roundMiles(pts.at(-1).m)} miles away`, pts.length / s.towns.length);
    }
  },
  {
    id: 'settled', label: 'Staying in one place', dimension: 'environment', src: own, question: 'Do you want both years in the same place?', type: 'one', options: [['yes', 'Yes, that matters to me']],
    evaluate: s => s.sameLocation === 'yes' ? fact(1, 'both years are in one place or one trust') : s.sameLocation === 'no' ? fact(0, 'the school says you may move between years') : s.sameLocation === 'varies' ? fact(0.5, 'some programmes move between years, some do not') : unknown('The school does not say whether you would move')
  },
  {
    id: 'linked', label: 'Linked applications', dimension: 'geography', src: own, question: 'Are you applying linked with someone?', type: 'one', options: [['yes', 'Yes, we are linked']],
    evaluate: s => ({ programme: fact(1, 'links are kept down to programme'), group: fact(0.75, 'links are kept to group level'), school: fact(0.4, 'links are kept to school level only'), none: fact(0.1, 'the school does not match linked applicants to a group or programme') })[s.linksKeptTo] || unknown('The linking policy is on the school website')
  },
  {
    id: 'nation', label: 'Nation', dimension: 'geography', src: own, question: 'Which nations would you live in?', type: 'many', options: [['England', 'England'], ['Scotland', 'Scotland'], ['Wales', 'Wales'], ['Northern Ireland', 'Northern Ireland']],
    evaluate: (s, answer) => s.nation ? fact(answer.includes(s.nation) ? 1 : 0, `in ${s.nation}`) : unknown('Nation not given'),
    must: (s, value) => !s.nation ? { status: 'unknown', text: 'the nation is not given' } : s.nation === value ? { status: 'pass', text: `in ${value}` } : { status: 'fail', text: `not in ${value}` },
    mustLabel: 'Must be in', mustOptions: [['England', 'England'], ['Scotland', 'Scotland'], ['Wales', 'Wales'], ['Northern Ireland', 'Northern Ireland']]
  },
  {
    id: 'abroad', label: 'F2 abroad', dimension: 'career', src: own, question: 'Would you like the option of F2 abroad?', type: 'one', options: [['yes', 'Yes, I would like the option']],
    evaluate: s => s.f2Abroad === 'yes' ? fact(1, 'allows F2 abroad') : s.f2Abroad === 'no' ? fact(0, 'does not allow F2 abroad') : unknown('Not stated')
  }
];
export const CRITERIA = { programmes: programmeCriteria, schools: schoolCriteria, groups: [] };

/* The research's own model for programmes, made from the shared parts. Staging only, so it is kept out of CRITERIA,
 * which the beta pages show in full. */
const tagsOf = post => [...new Set([post.specialty, ...(post.also || [])].filter(k => LABEL[k]))];
/** Too far is three times what is comfortable: the rule the first distance question uses, so an answer to that one means the same here. */
const pair = n => `${n}|${n * 3}`, JOURNEYS = [5, 10, 25, 50, 100].map(n => [pair(n), `Up to ${n} miles is comfortable, ${n * 3} is too far`]);
const marksFor = year => tags({
  id: `f${year}marks`, replaces: ['want', 'avoid'], carry: a => [...(a.want || []).filter(k => !a.avoid?.includes(k)).map(k => `want:${k}`), ...(a.avoid || []).map(k => `not:${k}`)], label: `F${year} placements`, dimension: 'specialty', stage: 'staging', src: own, prefix: `F${year}`, name: lower, options: specialtyOptions,
  question: `How would you feel about each of these in F${year}? Anything you leave unmarked counts as fine.`, nothing: `The F${year} specialties are not published`,
  parts: p => p.posts.filter(x => x.year === year).map(x => ({ tags: tagsOf(x), length: x.weeks })),
  mustLabel: `F${year} must not include`, mustOptions: specialtyOptions
});
const stagedProgrammeCriteria = [
  journey({
    id: 'journey', replaces: 'distance', rulesFrom: 'distance', carry: a => a.distance && pair(Number(a.distance)), label: 'Journey to each placement', dimension: 'commute', stage: 'staging', src: own, needsHome: true, options: JOURNEYS,
    question: 'What journey is comfortable, and what is too far?',
    // A general practice placement is often listed under its host hospital, so its real place is not known.
    parts: (p, ctx) => p.posts.map(x => ({ value: x.siteId && x.specialty !== 'general-practice' ? miles(ctx.home, ctx.cat.byId.get(x.siteId)) : null, length: x.weeks })),
    mustLabel: 'No placement further than', mustOptions: DISTANCES.map(([v, l]) => [v, l.replace('Within ', '')])
  }),
  marksFor(1), marksFor(2),
  // "Must include" can only be a must-have: how much someone wants a specialty is in the marks. So it is never asked as a question.
  { ...programmeCriteria[0], id: 'include', stage: 'staging', rulesFrom: 'want', ruleOnly: true, label: 'Specialties you must have' },
  spread({ id: 'stay', replaces: 'settled', carry: a => a.settled, label: 'Staying put', dimension: 'environment', stage: 'staging', src: own, question: 'One hospital, or a change?', options: [['one', 'One hospital, as far as possible'], ['variety', 'A change of hospital']], sites: p => p.posts.map(x => x.siteId ?? null) }),
  breadth({ id: 'breadth', replaces: 'mix', carry: a => a.mix, options: [['broad', 'Yes, a wide mix'], ['deep', 'No, more time in fewer areas']], label: 'Breadth', dimension: 'specialty', stage: 'staging', src: own, question: 'Do you want a wide mix of specialties?', families: p => p.posts.map(x => LABEL[x.specialty]?.area ?? null) })
];
/** Everything there is to ask. Pass it through criteriaFor (core/recommend.js), which leaves out what this level must not show. */
export const ALL_CRITERIA = { ...CRITERIA, programmes: [...programmeCriteria, ...stagedProgrammeCriteria] };
/** Whole dimensions with no published facts behind them. Shown as such, and unable to move anything. */
export const DIMENSIONS_NOT_PUBLISHED = {
  salary: 'Pay is not published for each programme.',
  lifestyle: 'Rotas and pay for out-of-hours work are not published for each programme.'
};

/** The list a ranking belongs to. Cycle, level and parent are all in the key, so lists never mix. */
export const listKey = (kind, state, cat) => {
  const cycle = kind === 'schools' ? 'ukfp:2027' : cat?.byId.get(state.schoolId)?.id.includes(':sample') ? 'sample' : 'ukfp:2027';
  return kind === 'schools' ? `${cycle}:schools` : kind === 'groups' ? `${cycle}:groups:${state.schoolId || 'any'}` : `${cycle}:programmes:${state.groupId || 'any'}`;
};

/** What is relevant now. Schools before allocation; the matched school's groups after it; the matched group's programmes after that. */
export function eligible(kind, state, cat) {
  const matched = ['school', 'group', 'programme'].includes(state.stage), grouped = ['group', 'programme'].includes(state.stage);
  if (kind === 'groups') return cat.groups.filter(g => !matched || !state.schoolId || g.schoolId === state.schoolId);
  if (kind === 'programmes') return cat.programmes.filter(p => (!matched || !state.schoolId || p.schoolId === state.schoolId) && (!grouped || !state.groupId || p.groupId === state.groupId));
  return cat.schools.filter(s => !s.fictional && s.firstPreferences && Object.keys(s.firstPreferences).length);
}
export const usesGroups = school => !school?.stages || school.stages.includes('group');
