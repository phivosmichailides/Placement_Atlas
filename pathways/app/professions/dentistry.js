/* Dentistry: Dental Foundation Training in England, Wales and Northern Ireland, and vocational training in Scotland. */
import { fact, unknown } from '../core/score.js?v=20261225005224-5d7399897f';
import { miles, roundMiles } from '../core/geo.js?v=20261225005224-5d7399897f';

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

const schemeCriteria = [
  {
    id: 'region', label: 'Region', question: 'Which regions would you live in?', type: 'many', options: 'regions',
    evaluate: (s, answer) => fact(answer.includes(s.regionKey) ? 1 : 0, `in ${s.region}`)
  },
  {
    id: 'length', label: 'Length', question: 'One year, or two?', type: 'one', options: [['12', '12 months'], ['24', '24 months, including core training']],
    evaluate: (s, answer) => fact(String(s.months) === answer ? 1 : 0, `${s.months} months`),
    must: (s, value) => String(s.months) === value ? { status: 'pass', text: `${value} months` } : { status: 'fail', text: `it is ${s.months} months, not ${value}` },
    mustLabel: 'Must be', mustOptions: [['12', '12 months'], ['24', '24 months']]
  },
  {
    id: 'distance', label: 'Distance from home', question: 'How far from home is comfortable?', type: 'one', options: DISTANCES, needsHome: true,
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
    id: 'distance', label: 'Distance from home', question: 'How far from home is comfortable?', type: 'one', options: DISTANCES, needsHome: true,
    evaluate(p, answer, ctx) { const m = miles(ctx.home, p); return m == null ? unknown(ctx.home ? 'The practice is not mapped' : 'Add your postcode to compare distance') : fact(near(m, Number(answer)), `${roundMiles(m)} miles away`); },
    must(p, value, ctx) { const m = miles(ctx.home, p); return m == null ? { status: 'unknown', text: 'distance is not known' } : m > Number(value) ? { status: 'fail', text: `${roundMiles(m)} miles away` } : { status: 'pass', text: `${roundMiles(m)} miles away` }; },
    mustLabel: 'Must be within', mustOptions: DISTANCES.map(([v, l]) => [v, l.replace('Within ', '')])
  },
  { id: 'facilities', label: 'Equipment', question: 'What equipment matters to you?', type: 'many', options: Object.entries(FACILITIES), evaluate: mentions(FACILITIES, 'facilities') },
  { id: 'topics', label: 'Clinical interests', question: 'What would you like to see more of?', type: 'many', options: Object.entries(TOPICS), evaluate: mentions(TOPICS, 'topics') },
  {
    id: 'size', label: 'Practice size', question: 'What size of practice suits you?', type: 'one', options: [['small', 'Smaller, up to 5 surgeries'], ['large', 'Larger, 6 or more surgeries']],
    evaluate: (p, answer) => p.surgeries ? fact((p.surgeries <= 5) === (answer === 'small') ? 1 : 0.2, `${p.surgeries} surgeries`) : unknown('Number of surgeries is not given')
  }
];
export const CRITERIA = { schemes: schemeCriteria, practices: practiceCriteria };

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
