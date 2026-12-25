import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from '../../pathways/app/core/catalogue.js';
import { fact, unknown } from '../../pathways/app/core/score.js';
import { CAVEATS, DIMENSIONS, areas, rankAll, recommend, sensitivity } from '../../pathways/app/core/recommend.js';
import { areaWords, explanation, markWords, moved, mustStatus, points, published, topChoice } from '../../pathways/app/core/explain.js';
import { reasons } from '../../pathways/app/ui/parts.js';
import * as M from '../../pathways/app/professions/medicine.js';
import * as D from '../../pathways/app/professions/dentistry.js';

const json = p => JSON.parse(readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')), releases = ['medicine', 'medicine-sample', 'dentistry', 'dentistry-sample'].map(f => json(`pathways/data/${f}.json`));
const C = ['a', 'b', 'c'].map((id, i) => ({ id, label: `Question ${id}`, dimension: ['geography', 'specialty', 'career'][i], src: () => 'here', evaluate: x => x[id] === undefined ? unknown(`${id} is not published`) : fact(x[id], `${id} is stated`, x[`${id}known`] ?? 1), must: (x, v) => x[id] === undefined ? { status: 'unknown', text: `${id} is not given` } : x[id] >= v ? { status: 'pass', text: 'it is' } : { status: 'fail', text: 'it is not' } }));
const prefs = (more = {}) => ({ weights: { a: 5, b: 3, c: 1 }, answers: { a: 'y', b: 'y', c: 'y' }, hard: [], ...more }), say = (item, p = prefs(), ctx = {}) => explanation(recommend({ id: 'x', ...item }, C, p, ctx));

test('the range says what it is, and names what widens it, the widest first', () => {
  const e = say({ a: 1 }, prefs({ weights: { a: 5, b: 3, c: 1 } })); assert.equal(e.range, 'From 55 to 100 of 100. Part of this is not known, so we placed it at the middle of its possible range.'); assert.deepEqual(e.widens, ['Question b, by about 35 points', 'Question c, by about 10 points']); assert.equal(e.steady, '');
  const known = say({ a: 1, b: 0, c: 0.5 }); assert.equal(known.range, 'About 60 of 100.'); assert.deepEqual(known.widens, []); assert.match(known.steady, /nothing widens it/);
  assert.equal(say({ a: 1, b: 1, c: 1, cknown: 0.9 }).range, 'About 100 of 100. A small part of this is not known.'); assert.deepEqual(say({ a: 1, b: 1, c: 1, cknown: 0.9 }).widens, ['Question c, by less than 5 points']);
  assert.match(say({ c: 1 }).range, /^Less than half of what you asked about is known, so we do not score it\. It could be anywhere from 10 to 100 of 100\.$/);
  assert.equal(say({ a: 0, b: 1, c: 1 }, prefs({ hard: [{ id: 'a', value: 1 }] })).range, 'Ruled out by your own must-have. Without that it would be about 45 of 100.'); assert.match(say({}, { weights: {}, answers: {}, hard: [] }).range, /You have not said/);
});
test('a must-have is met, not met, or not published and so rules nothing out', () => {
  const e = say({ a: 1, b: 0 }, prefs({ hard: [{ id: 'a', value: 1 }, { id: 'b', value: 1 }, { id: 'c', value: 1 }] })); assert.deepEqual(e.musts.map(m => m.words), ['Met', 'Not met', 'Not published, so it does not rule this out']); assert.equal(e.musts[2].text, 'C is not given');
  assert.equal(mustStatus({ status: 'unknown', waiting: true }), 'Not known until you add your postcode, so it does not rule this out', 'a gap of their own is not called unpublished');
});
test('each answer says how much it matters, how much is published, and which way it moved the option', () => {
  const e = say({ a: 1, b: 0, bknown: 0.5 }, prefs({ emphasis: { geography: 2, specialty: 0.5 } })), by = Object.fromEntries(e.factors.map(f => [f.id, f]));
  assert.equal(by.a.matters, 'You said this matters a lot, and set Geography to “Most”'); assert.equal(by.b.matters, 'You said this matters quite a bit, and set Specialty exposure to “Less”'); assert.equal(by.c.matters, 'You said this matters a little'); assert.equal(by.a.area, 'Geography'); assert.equal(by.a.src, 'here'); assert.equal(by.c.src, null);
  assert.deepEqual([by.a.published, by.b.published, by.c.published], ['All of this is published', '50% of this is published', 'Not published']); assert.equal(by.a.moved, 'Moved it up by about 40 points'); assert.equal(by.b.moved, 'Moved it down by about 5 points'); assert.equal(by.c.moved, 'Did not move it, because this is not known'); assert.equal(by.c.shift, 0);
  assert.equal(moved({ known: 1, contribution: 0 }), 'Did not move it'); assert.equal(published({ known: 0, waiting: true }), 'Not known until you add your postcode'); assert.equal(points(-12.6), 'about 15 points'); assert.equal(points(2.4), 'less than 5 points');
});
test('what is not known includes the areas nobody publishes, with the profession\'s own reason', () => {
  const e = say({ a: 1, b: 1 }, prefs(), { notPublished: M.DIMENSIONS_NOT_PUBLISHED }); assert.deepEqual(e.unknowns, [{ label: 'Question c', text: 'C is not published.' }, { label: 'Salary', text: M.DIMENSIONS_NOT_PUBLISHED.salary }, { label: 'Lifestyle', text: M.DIMENSIONS_NOT_PUBLISHED.lifestyle }]); assert.deepEqual(e.caveats, Object.values(CAVEATS));
});
test('how much is published is counted from what is published, not from how far it settles the answer', () => {
  const by = id => M.ALL_CRITERIA.programmes.find(c => c.id === id), site = n => ({ siteId: n, specialty: null }), gap = { siteId: null, specialty: null }, told = (c, item, answer) => explanation(recommend(item, [c], { weights: { [c.id]: 3 }, answers: { [c.id]: answer }, hard: [] })), said = (...a) => { const e = told(...a); return [e.factors[0].published, e.unknowns[0]?.text]; };
  assert.deepEqual(said(by('stay'), { posts: [...Array(5).fill(site('h')), gap] }, 'one'), ['83% of this is published', 'Only 83% of this is known.']); assert.deepEqual(said(by('stay'), { posts: [site('h'), gap] }, 'one'), ['50% of this is published', 'Only 50% of this is known.']);
  const thin = told(by('stay'), { posts: [site('h'), gap, gap, gap] }, 'one'); assert.equal(thin.factors[0].published, '25% of this is published', 'one named site is not "not published"'); assert.equal(thin.factors[0].moved, 'Did not move it, because what is published does not settle it'); assert.equal(thin.factors[0].shift, 0);
  assert.deepEqual(said(by('breadth'), { posts: [{ specialty: 'cardiology' }, { specialty: 'cardiology' }, { specialty: 'cardiology' }, gap] }, 'broad'), ['75% of this is published', 'Only 75% of this is known.']); assert.deepEqual(said(by('stay'), { posts: [gap] }, 'one'), ['Not published', 'The sites are not published.']);
  assert.deepEqual(said(D.ALL_CRITERIA.schemes.find(c => c.id === 'studyday'), { studyDay: 'Thursday, Friday' }, ['Friday']), ['This is published, but it does not settle it', 'Study day on Thursday or study day on Friday. That does not settle it.']);
  const card = String(reasons({ hard: [], reasons: [{ ...by('stay').evaluate({ posts: [...Array(5).fill(site('h')), gap] }, 'one'), id: 'stay', label: 'Staying put', weight: 3, direction: 'for' }] })); assert.match(card, /\(83% of this is published\)/, 'and the card says the same');
});
test('the marks on the list are in words, and name the neighbours', () => {
  const name = id => id.toUpperCase(); assert.deepEqual(markWords({ needsDecision: false, tooCloseTo: ['a', 'b'] }, name), ['Too close to call with A and B']); assert.deepEqual(markWords({ needsDecision: false, tooCloseTo: [] }, name), []); assert.match(markWords({ needsDecision: true, tooCloseTo: [] }, name)[0], /^Needs your decision/);
});
test('what would change the top choice is said in plain sentences, and a tie is not called a choice', () => {
  const two = C.slice(0, 2), p = { weights: { a: 3, b: 3 }, answers: { a: 'y', b: 'y' } }, name = id => ({ p: 'Pine', q: 'Quay', r: 'Rise' })[id], say = (items, q = p) => topChoice(sensitivity(items, two, q), name);
  const items = [{ id: 'p', a: 1, b: 0.5 }, { id: 'q', a: 0.55, b: 1 }]; assert.deepEqual(say(items), ['Your top choice now is Quay.', 'If “Question a” mattered a step more, Pine would come first.', 'If “Question b” mattered a step less, Pine would come first.', 'If you set the area “Geography” to “More”, Pine would come first.', 'If you set the area “Specialty exposure” to “Less”, Pine would come first.']);
  assert.match(say([items[0], { id: 'q', a: 0, b: 0 }]).join(' '), /top choice now is Pine\. We tried each answer .* None of these changes it\./); assert.match(say([]).join(), /Nothing here can be scored yet/);
  assert.deepEqual(say([items[0], { ...items[0], id: 'q' }]), ['2 options share the top place: Pine and Quay. Answer more questions, or change how much each matters, to tell them apart.']);
  assert.ok(say([{ id: 'p', a: 1, b: 0 }, { id: 'q', a: 0, b: 1 }], { ...p, weights: { a: 4, b: 3 } }).includes('If “Question a” mattered a step less, Quay would draw level with it.')); assert.ok(say([{ id: 'q', a: 1, b: 0 }, { id: 'p', a: 0, b: 1 }, { id: 'r', a: 0, b: 1 }], { ...p, weights: { a: 1, b: 0.5 } }).includes('If “Question a” did not matter to you, Pine and Rise would come first together.'));
});
test('every area says what it does now, and one with nothing published says it cannot move anything', () => {
  const words = Object.fromEntries(areas(M.CRITERIA.schools, { weights: { nation: 3 }, answers: { nation: ['Wales'] } }, { notPublished: M.DIMENSIONS_NOT_PUBLISHED }).map(a => [a.id, areaWords(a, 'foundation schools')])); assert.equal(Object.keys(words).length, DIMENSIONS.length); assert.ok(Object.values(words).every(Boolean));
  assert.equal(words.salary, `Not published. ${M.DIMENSIONS_NOT_PUBLISHED.salary} It cannot move anything.`); assert.equal(words.geography, 'Counts in your match.'); assert.match(words.career, /not answered anything/); assert.match(words.specialty, /no question about this for foundation schools/);
});
test('nothing it says for either profession sounds like a prediction, uses the other one\'s words, or is more exact than the match', () => {
  let looked = 0; for (const mod of [M, D]) { const cat = join(structuredClone(releases), mod.id); for (const [kind, criteria] of Object.entries(mod.ALL_CRITERIA)) for (const home of [null, { label: 'BS2', lat: 51.458, lng: -2.596 }]) for (const which of [0, 1]) {
    const p = { weights: Object.fromEntries(criteria.map((c, i) => [c.id, 1 + i % 5])), answers: Object.fromEntries(criteria.map(c => { const o = (c.options === 'regions' ? D.regions(cat) : c.options).map(x => x[0]); return [c.id, c.type === 'marks' ? [`want:${o[0]}`, `not:${o[1]}`] : c.type === 'many' ? o.slice(which, which + 2) : o[which % o.length]]; })), hard: criteria.filter(c => c.must).map(c => ({ id: c.id, value: c.mustOptions[which][0] })) };
    for (const row of rankAll(cat[mod.KINDS[kind].table], criteria, p, { cat, home, notPublished: mod.DIMENSIONS_NOT_PUBLISHED })) { looked++; const { caveats, factors, ...rest } = explanation(row.recommendation), words = JSON.stringify([rest, factors.map(({ shift, ...f }) => f), markWords(row, id => id)]);
      assert.ok(!/chance|likel|probab|odds|guarantee|undefined|NaN/i.test(words), words.match(/.{40}(chance|likel|probab|odds|guarantee|undefined|NaN).{20}/i)?.[0]); assert.ok(![...words.matchAll(/(?:about|from|to) (\d+)(?: of 100| points)/g)].some(m => Number(m[1]) % 5), words); assert.ok(!(mod === D ? /UKFP|foundation school|\bF[12]\b/ : /\bDFT|\bSJT|dental/i).test(words)); } } }
  assert.ok(looked > 500);
});
