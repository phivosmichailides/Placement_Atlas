/* Dentistry: Dental Foundation Training in England, Wales and Northern Ireland, and vocational training in Scotland. */
import { fact, unknown } from '../core/score.js?v=20261225165446-6390424edc';
import { choice } from '../core/criteria.js?v=20261225165446-6390424edc';
import { miles, roundMiles } from '../core/geo.js?v=20261225165446-6390424edc';

export const id = 'dentistry';
export const name = 'Dentistry';
export const strap = 'Dental foundation and vocational training, starting September 2027';

export const STAGES = [
  { id: 'exploring', label: 'Just looking', hint: 'You have not applied yet, or you are planning ahead.', focus: 'schemes' },
  { id: 'applied', label: 'Applied for DFT', hint: 'You rank schemes in Oriel from 7 April to 10am on 6 May 2027. The dates may change.', focus: 'schemes' },
  { id: 'scheme', label: 'I have my scheme', hint: 'Your region runs practice allocation itself, with its own dates and rules.', focus: 'practices', needs: 'scheme' },
  { id: 'scotland', label: 'Scottish vocational training', hint: 'You visit practices, then rank up to seven trainers.', focus: 'scotland' },
  { id: 'practice', label: 'I have my practice', hint: 'Plan the move and your first weeks.', focus: 'practices' }
];
export const KINDS = {
  schemes: { one: 'scheme', many: 'Schemes', table: 'schemes' },
  practices: { one: 'practice', many: 'Practices', table: 'practices' }
};
export const TABS = [['overview', 'Overview'], ['explore', 'Explore'], ['compare', 'Compare'], ['ranking', 'My ranking'], ['visits', 'Visits'], ['preferences', 'Preferences'], ['allocation', 'How places are decided'], ['scotland', 'Scotland']];
export const FACILITIES = { 'digital-xray': 'Digital X-rays', scanner: 'Intraoral scanner', 'rotary-endo': 'Rotary endodontics', opg: 'OPG', cbct: 'CBCT', computerised: 'Fully computerised', 'decon-room': 'Decontamination room' };
export const TOPICS = { implants: 'Implants', orthodontics: 'Orthodontics', sedation: 'Sedation', 'oral-surgery': 'Oral surgery', endodontics: 'Endodontics', paediatric: 'Paediatric dentistry' };
/** Two schemes can share a name and differ in length, so the length is part of the title when it is not the usual year. */
export const title = item => item.kind && item.kind !== 'standard' ? `${item.name} (${item.kindLabel[0].toLowerCase()}${item.kindLabel.slice(1)})` : item.name;

const near = (distance, wanted) => distance <= wanted ? 1 : Math.max(0, 1 - (distance - wanted) / (2 * wanted));
const DISTANCES = [['5', 'Within 5 miles'], ['15', 'Within 15 miles'], ['30', 'Within 30 miles'], ['60', 'Within 60 miles']];
export const linksOf = (cat, schemeId) => cat.schemePractices.filter(l => l.schemeId === schemeId);
export const practicesOf = (cat, schemeId) => linksOf(cat, schemeId).map(l => ({ link: l, practice: cat.byId.get(l.practiceId) })).filter(x => x.practice);

const schemesByPractice = new WeakMap();
/** The schemes each practice has been listed under. Worked out once for each catalogue. */
const schemesOf = cat => { if (!schemesByPractice.has(cat)) { const by = new Map(); for (const l of cat.schemePractices) by.set(l.practiceId, [...(by.get(l.practiceId) || []), l.schemeId]); schemesByPractice.set(cat, by); } return schemesByPractice.get(cat); };
/** Where the fact came from: the row's own source. */
const own = item => item.src ?? null;
const schemeCriteria = [
  {
    id: 'region', label: 'Region', dimension: 'geography', src: own, question: 'Which regions would you live in?', type: 'many', options: 'regions',
    evaluate: (s, answer) => fact(answer.includes(s.regionKey) ? 1 : 0, `in ${s.region}`)
  },
  {
    id: 'length', label: 'Length', dimension: 'career', src: own, question: 'One year, or two?', type: 'one', options: [['12', '12 months'], ['24', '24 months, including core training']],
    evaluate: (s, answer) => fact(String(s.months) === answer ? 1 : 0, `${s.months} months`),
    must: (s, value) => String(s.months) === value ? { status: 'pass', text: `${value} months` } : { status: 'fail', text: `it is ${s.months} months, not ${value}` },
    mustLabel: 'Must be', mustOptions: [['12', '12 months'], ['24', '24 months']]
  },
  {
    id: 'distance', label: 'Distance from home', dimension: 'geography', src: (s, answer, ctx) => own(linksOf(ctx.cat, s.id)[0] || {}), question: 'How far from home is comfortable?', type: 'one', options: DISTANCES, needsHome: true,
    evaluate(s, answer, ctx) {
      if (!ctx.home) return unknown('Add your postcode to compare distance');
      const pts = practicesOf(ctx.cat, s.id).map(x => miles(ctx.home, x.practice)).filter(m => m != null).sort((a, b) => a - b);
      if (!pts.length) return unknown('No practice list is available for this scheme');
      // Last year's practices are a guide to where a scheme works, not a list of what will be offered, so this counts as half known.
      return fact(pts.reduce((t, m) => t + near(m, Number(answer)), 0) / pts.length, `last year's practices were ${roundMiles(pts[0])} to ${roundMiles(pts.at(-1))} miles away`, 0.5);
    }
  }
];
const mentions = (table, field) => (p, answer) => {
  const yes = answer.filter(k => p[field].includes(k));
  if (!yes.length) return unknown(`The practice page does not mention ${answer.map(k => table[k]).join(', ')}`);
  return fact(1, `mentions ${yes.map(k => table[k].replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())).join(', ')}`, yes.length / answer.length);
};
const practiceCriteria = [
  {
    id: 'distance', label: 'Distance from home', dimension: 'commute', src: own, question: 'How far from home is comfortable?', type: 'one', options: DISTANCES, needsHome: true,
    evaluate(p, answer, ctx) { const m = miles(ctx.home, p); return m == null ? unknown(ctx.home ? 'The practice is not mapped' : 'Add your postcode to compare distance') : fact(near(m, Number(answer)), `${roundMiles(m)} miles away`); },
    must(p, value, ctx) { const m = miles(ctx.home, p); return m == null ? { status: 'unknown', text: 'distance is not known' } : m > Number(value) ? { status: 'fail', text: `${roundMiles(m)} miles away` } : { status: 'pass', text: `${roundMiles(m)} miles away` }; },
    mustLabel: 'Must be within', mustOptions: DISTANCES.map(([v, l]) => [v, l.replace('Within ', '')])
  },
  { id: 'facilities', label: 'Equipment', dimension: 'environment', src: own, question: 'What equipment matters to you?', type: 'many', options: Object.entries(FACILITIES), evaluate: mentions(FACILITIES, 'facilities') },
  { id: 'topics', label: 'Clinical interests', dimension: 'specialty', src: own, question: 'What would you like to see more of?', type: 'many', options: Object.entries(TOPICS), evaluate: mentions(TOPICS, 'topics') },
  {
    id: 'size', label: 'Practice size', dimension: 'environment', src: own, question: 'What size of practice suits you?', type: 'one', options: [['small', 'Smaller, up to 5 surgeries'], ['large', 'Larger, 6 or more surgeries']],
    evaluate: (p, answer) => p.surgeries ? fact((p.surgeries <= 5) === (answer === 'small') ? 1 : 0.2, `${p.surgeries} surgeries`) : unknown('Number of surgeries is not given')
  }
];
/** What each list can be filtered by. core/searches.js says what each part means. */
export const FILTERS = {
  schemes: [
    { id: 'region', label: 'Region', read: s => s.regionKey, options: (items, cat) => regions(cat) },
    { id: 'length', label: 'Length', single: true, read: s => s.months, options: [['12', '12 months'], ['24', '24 months']] }
  ],
  practices: [
    { id: 'scheme', label: 'Scheme', read: (p, cat) => schemesOf(cat).get(p.id), name: (id, cat) => cat.byId.get(id)?.name || 'Other' },
    { id: 'facility', label: 'Mentions', every: true, read: p => p.facilities, options: Object.entries(FACILITIES) },
    { id: 'general', label: 'General allocation only', flag: true, read: (p, cat) => canRankPractice(p, cat) }
  ]
};
export const SAVED_NOTE = 'Saving is a note to yourself. It is not part of your ranking, it is not sent to Oriel or to a practice, and it makes no difference to what you are offered.';
/** What the ranking page says about schemes, said again where one can be hidden. Dentistry only: leaving something out means
 * something else in medicine. We have no such words for practices, because each region has its own rules. */
export const HIDE_NOTE = { schemes: 'Rank only schemes you would accept. Leave out any you would turn down.' };
export const CRITERIA = { schemes: schemeCriteria, practices: practiceCriteria };

/* The research's own model for schemes, made from the shared parts. Staging only, so it is kept out of CRITERIA, which
 * the beta pages show in full. Past ranks and pay are facts to read, and never part of this. */
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
/** Where one of these facts came from. They are read from this year's list of schemes only. What last year's packs said
 * (`facts`, joined in core/catalogue.js) is shown on the scheme's page to be read, and is never part of the match. */
const statedSrc = field => s => s[`${field}Src`] ?? null;
/** The days a scheme names. If it names two, it does not say which one you would get. */
const studyDays = s => WEEKDAYS.filter(d => String(s.studyDay ?? '').toLowerCase().includes(d.toLowerCase()));
/** How practices are given out, read from the scheme's own short description. Wording we do not recognise is unknown, not guessed. */
export function practiceProcess(text) {
  const t = String(text ?? '').toLowerCase();
  const ranked = /^ranked$|\b(rank|preference) (all\b|them\b|(the |their )?practices\b)|\bsub-preferencing\b/.test(t), fixed = /^fixed$|^fixed post\b|\bthe stated practice\b/.test(t);
  return ranked === fixed ? null : ranked ? 'ranked' : 'fixed';
}
const PROCESS = { ranked: 'you rank the practices', fixed: 'the practice is fixed in advance' };
const stagedSchemeCriteria = [
  choice({
    id: 'lengthwish', replaces: 'length', rulesFrom: 'length', carry: a => a.length, label: 'Preferred length', dimension: 'career', stage: 'staging', src: own, question: 'One year, two years, or either?', type: 'one',
    options: [['12', 'One year, but I would accept two'], ['24', 'Two years, but I would accept one'], ['either', 'Either']], either: 'either', other: 0.5,
    read: s => s.months, say: m => `${m} months`, missing: 'The length is not given', mustLabel: 'Must be', mustOptions: [['12', '12 months'], ['24', '24 months']]
  }),
  // Each names its own source or none, because it is not the page the scheme was listed on. No scheme for 2027 gives either yet, so neither is asked (`held`).
  choice({
    id: 'studyday', held: s => studyDays(s).length > 0, label: 'Study day', dimension: 'environment', stage: 'staging', src: statedSrc('studyDay'), question: 'Which study days would suit you?',
    options: WEEKDAYS.map(d => [d, d]), read: studyDays, say: d => `study day on ${d}`, missing: 'The study day is not published'
  }),
  choice({
    id: 'process', held: s => !!practiceProcess(s.allocationMethod), label: 'How practices are given out', dimension: 'environment', stage: 'staging', src: statedSrc('allocationMethod'), question: 'Help choose your practice, or know it in advance?', type: 'one',
    options: [['ranked', 'I want to rank the practices'], ['fixed', 'I want to know the practice in advance']], read: s => practiceProcess(s.allocationMethod), say: k => PROCESS[k], missing: 'How practices are given out is not described'
  })
];
/** Everything there is to ask. Pass it through criteriaFor (core/recommend.js), which leaves out what this level must not show. */
export const ALL_CRITERIA = { ...CRITERIA, schemes: [...schemeCriteria, ...stagedSchemeCriteria] };
/** Whole dimensions with no published facts behind them. Shown as such, and unable to move anything. */
export const DIMENSIONS_NOT_PUBLISHED = {
  salary: 'Pay is not published for each scheme or practice, so it is left out of the match.',
  lifestyle: 'Working hours are not published for each scheme or practice.'
};

export const listKey = (kind, state) => kind === 'schemes' ? 'dft:2027:schemes' : kind === 'trainers' ? 'dvt:2027:trainers' : `dft:2027:practices:${state.schoolId || 'any'}`;
export const TRAINER_LIMIT = 7;

/** For dentistry the matched scheme is stored in schoolId. Practices outside general allocation stay visible but cannot be ranked. */
export function eligible(kind, state, cat) {
  if (kind === 'schemes') return cat.schemes.filter(s => !s.fictional && s.inLatest);
  if (['scheme', 'practice'].includes(state.stage) && state.schoolId) { const ids = new Set(linksOf(cat, state.schoolId).map(l => l.practiceId)); return cat.practices.filter(p => ids.has(p.id)); }
  return cat.practices;
}
export const canRankPractice = (p, cat) => cat.schemePractices.some(l => l.practiceId === p.id && l.status === 'general');
export const regions = cat => [...new Map(cat.schemes.filter(s => !s.fictional && s.inLatest).map(s => [s.regionKey, s.region]))].sort((a, b) => a[1].localeCompare(b[1]));
