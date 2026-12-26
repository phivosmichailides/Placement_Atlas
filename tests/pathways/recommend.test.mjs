import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from '../../pathways/app/core/catalogue.js';
import { compareResults, scoreAll, scoreItem, explain, fact, unknown } from '../../pathways/app/core/score.js';
import { CAVEATS, DIMENSIONS, EMPHASIS, FORBIDDEN_INPUTS, areas, carryOver, criteriaFor, rankAll, recommend, scoreWith, sensitivity, settled } from '../../pathways/app/core/recommend.js';
import * as F from '../../pathways/app/core/criteria.js';
import * as M from '../../pathways/app/professions/medicine.js';
import * as D from '../../pathways/app/professions/dentistry.js';
import { results } from '../../pathways/app/ui/pages.js';

const json = p => JSON.parse(readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8'));
const releases = ['medicine', 'medicine-sample', 'dentistry', 'dentistry-sample'].map(f => json(`pathways/data/${f}.json`));
const cat = { medicine: join(structuredClone(releases), 'medicine'), dentistry: join(structuredClone(releases), 'dentistry') };
const HOME = { label: 'BS2', lat: 51.458, lng: -2.596 }, PROFESSIONS = [M, D];
const ctxFor = (mod, extra = {}) => ({ cat: cat[mod.id], home: HOME, notPublished: mod.DIMENSIONS_NOT_PUBLISHED, ...extra });
const close = (a, b, text) => assert.ok(Math.abs(a - b) < 1e-9, `${text || ''} ${a} is not ${b}`);
/** Always the same cases, so a failure can be repeated. */
const random = seed => { const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647; return Object.assign(next, { pick: list => list[Math.floor(next() * list.length)], int: n => Math.floor(next() * n) }); };
/** Every answer worth trying for a question. */
const answersFor = (c, mod) => {
  const values = (c.options === 'regions' ? D.regions(cat.dentistry) : c.options).map(o => o[0]);
  return c.type === 'marks' ? [values.map((v, i) => `${['want', 'fine', 'not'][i % 3]}:${v}`), [`want:${values[0]}`], [`not:${values[0]}`]] : c.type === 'many' ? [values.slice(0, 2), values, [values.at(-1)]] : values;
};
/** Every kind of every profession, with every question there is and the items it is asked about. */
const everyKind = PROFESSIONS.flatMap(mod => Object.entries(mod.ALL_CRITERIA).filter(([, c]) => c.length).map(([kind, criteria]) => ({ mod, kind, criteria, items: cat[mod.id][mod.KINDS[kind].table] })));
const allAnswered = (criteria, mod, which = 0) => ({ weights: Object.fromEntries(criteria.map((c, i) => [c.id, 1 + i % 5])), answers: Object.fromEntries(criteria.map(c => { const a = answersFor(c, mod); return [c.id, a[which % a.length]]; })), hard: [] });

/* The shape of a profession ------------------------------------------------------------------------------------- */
test('every question belongs to one of the seven dimensions, and says so in plain words', () => {
  assert.deepEqual(DIMENSIONS.map(d => d.id), ['geography', 'commute', 'salary', 'lifestyle', 'specialty', 'environment', 'career']);
  for (const { mod, kind, criteria } of everyKind) for (const c of criteria) assert.ok(DIMENSIONS.some(d => d.id === c.dimension), `${mod.id} ${kind} ${c.id}`);
  for (const { criteria } of everyKind) assert.equal(new Set(criteria.map(c => c.id)).size, criteria.length, 'ids are not shared');
});
test('no question is asked in a dimension that has no published facts', () => { for (const { mod, criteria } of everyKind) for (const c of criteria) assert.ok(!(c.dimension in mod.DIMENSIONS_NOT_PUBLISHED), c.id); });
test('the beta pages never see a staging question', () => {
  for (const mod of PROFESSIONS) for (const [kind, criteria] of Object.entries(mod.CRITERIA)) {
    assert.ok(criteria.every(c => !c.stage), `${mod.id} ${kind}`); assert.deepEqual(criteriaFor(mod.ALL_CRITERIA[kind]), criteria); assert.deepEqual(criteriaFor(criteria, { staging: true }), criteria);
  }
  assert.deepEqual(M.CRITERIA.programmes.map(c => c.id), ['want', 'avoid', 'distance', 'settled', 'mix']); assert.deepEqual(D.CRITERIA.schemes.map(c => c.id), ['region', 'length', 'distance']);
  assert.deepEqual(M.ALL_CRITERIA.programmes.slice(5).map(c => c.id), ['journey', 'f1marks', 'f2marks', 'include', 'stay', 'breadth']); assert.deepEqual(D.ALL_CRITERIA.schemes.slice(3).map(c => c.id), ['lengthwish', 'studyday', 'process']);
  assert.deepEqual(criteriaFor(undefined), []);
});

test('at staging a newer question takes the place of the one it replaces, so nothing is asked or counted twice', () => {
  const ids = (mod, kind) => criteriaFor(mod.ALL_CRITERIA[kind], { staging: true }).map(c => c.id);
  assert.deepEqual(ids(M, 'programmes'), ['journey', 'f1marks', 'f2marks', 'include', 'stay', 'breadth']); assert.deepEqual(ids(D, 'schemes'), ['region', 'distance', 'lengthwish', 'studyday', 'process']);
  assert.deepEqual(ids(M, 'schools'), M.CRITERIA.schools.map(c => c.id)); assert.deepEqual(ids(D, 'practices'), D.CRITERIA.practices.map(c => c.id));
  for (const { criteria } of everyKind) for (const c of criteria) for (const old of [].concat(c.replaces || [])) assert.ok(c.stage && criteria.some(x => x.id === old && !x.stage), `${c.id} replaces ${old}`);
  assert.deepEqual(criteriaFor([{ id: 'a' }, { id: 'b' }, { id: 'c', stage: 'staging', replaces: 'a' }, { id: 'd', stage: 'later', replaces: 'b' }], { staging: true }).map(c => c.id), ['b', 'c'], 'one that is not open replaces nothing');
});
test('an older answer is read by the newer question, and the newer answer wins if there is one', () => {
  const now = criteriaFor(M.ALL_CRITERIA.programmes, { staging: true }), old = { weights: { want: 5, avoid: 1, distance: 3, settled: 0, mix: 1 }, answers: { want: ['cardiology', 'urology'], avoid: ['urology'], distance: '25', settled: 'variety', mix: 'deep' }, hard: [{ id: 'want', value: 'cardiology' }, { id: 'distance', value: '50' }] }, before = structuredClone(old), read = carryOver(now, old);
  assert.deepEqual(old, before, 'what is saved is not altered'); assert.deepEqual(read.answers.f1marks, ['want:cardiology', 'not:urology']); assert.deepEqual(read.answers.f2marks, read.answers.f1marks); assert.equal(read.answers.journey, '25|75'); assert.equal(read.answers.stay, 'variety'); assert.equal(read.answers.breadth, 'deep');
  assert.deepEqual(['f1marks', 'f2marks', 'journey', 'stay', 'breadth'].map(k => read.weights[k]), [5, 5, 3, 0, 1]); assert.deepEqual(read.hard, [{ id: 'include', value: 'cardiology' }, { id: 'journey', value: '50' }], 'a must-have still holds, in the same place in the list');
  for (const id of ['journey', 'stay', 'breadth']) assert.ok(now.find(c => c.id === id).options.some(o => o[0] === read.answers[id]), `${id} shows as chosen`);
  for (const answer of ['10|30', '']) assert.equal(carryOver(now, { ...old, answers: { ...old.answers, journey: answer } }).answers.journey, answer, 'even one that has been cleared');
  const both = { weights: { distance: 5, journey: 2 }, answers: { distance: '10', journey: '50|150' }, hard: [] }, r = recommend(cat.medicine.programmes[0], now, carryOver(now, both), ctxFor(M)); assert.deepEqual(r.factors.map(f => [f.id, f.weight]), [['journey', 2]], 'counted once');
  assert.deepEqual(carryOver(now, { weights: {}, answers: {}, hard: [] }), { weights: {}, answers: {}, hard: [] }); assert.deepEqual(carryOver(now, undefined).answers, {});
  const dental = carryOver(criteriaFor(D.ALL_CRITERIA.schemes, { staging: true }), { weights: { length: 3 }, answers: { length: '12' }, hard: [{ id: 'length', value: '12' }] }); assert.equal(dental.answers.lengthwish, '12'); assert.deepEqual(dental.hard, [{ id: 'lengthwish', value: '12' }]);
  assert.equal(recommend({ id: 's', months: 24 }, criteriaFor(D.ALL_CRITERIA.schemes, { staging: true }), dental, ctxFor(D)).state, 'excluded');
});
test('an older answer set to Ignore is not counted by the newer question', () => {
  const now = criteriaFor(M.ALL_CRITERIA.programmes, { staging: true }), read = (want, avoid) => carryOver(now, { weights: { want, avoid }, answers: { want: ['cardiology'], avoid: ['psychiatry'] }, hard: [] });
  assert.deepEqual([read(0, 3).answers.f1marks, read(0, 3).weights.f1marks], [['not:psychiatry'], 3]); assert.deepEqual([read(3, 0).answers.f2marks, read(3, 0).weights.f2marks], [['want:cardiology'], 3]); assert.deepEqual([read(0, 0).answers.f1marks, read(0, 0).weights.f1marks], [['want:cardiology', 'not:psychiatry'], 0], 'and if both are ignored they are shown, and ignored');
  assert.deepEqual(carryOver(now, { weights: { want: 3, avoid: 5 }, answers: { want: ['cardiology'], avoid: [] }, hard: [] }).weights.f1marks, 3, 'a question with nothing chosen has no weight to give');
});
test('older answers count for as much, all together, as they did before', () => {
  const now = criteriaFor(M.ALL_CRITERIA.programmes, { staging: true }), sample = cat.medicine.programmes.filter(p => [1, 2].every(y => p.posts.some(x => x.year === y && x.specialty)) && p.posts.every(x => x.specialty !== 'general-practice'))[0], share = (criteria, prefs, id) => recommend(sample, criteria, prefs, ctxFor(M)).dimensions.find(d => d.id === id).share; assert.ok(sample);
  for (const weights of [{ want: 3, distance: 3 }, { want: 5, avoid: 1, distance: 3 }, { want: 1, avoid: 5, distance: 5, mix: 3 }, { avoid: 3, distance: 1, settled: 5 }, { want: 0, avoid: 3, distance: 3 }]) {
    const old = { weights, answers: { want: ['cardiology'], avoid: ['psychiatry'], distance: '25', settled: 'one', mix: 'broad' }, hard: [] }, read = carryOver(now, old); for (const id of ['specialty', 'commute', 'environment']) close(share(M.CRITERIA.programmes, old, id), share(now, read, id), `${JSON.stringify(weights)} ${id}`);
  }
  const read = carryOver(now, { weights: { want: 3, distance: 3 }, answers: { want: ['cardiology'], distance: '25' }, hard: [] }); assert.deepEqual(read.shared, { f1marks: 0.5, f2marks: 0.5 }); assert.equal(recommend(sample, now, read, ctxFor(M)).factors.find(f => f.id === 'f1marks').weight, 3, 'the weight shown is still the one they chose');
  const mine = carryOver(now, { weights: { want: 3, f1marks: 5 }, answers: { want: ['cardiology'], f1marks: ['want:urology'] }, hard: [] }); assert.deepEqual([mine.weights.f1marks, mine.shared], [5, { f2marks: 0.5 }], 'one they have answered since counts on its own');
});
test('the first distance answer means the same to the newer journey question', () => {
  const [old, now] = ['distance', 'journey'].map(id => M.ALL_CRITERIA.programmes.find(c => c.id === id)), ctx = ctxFor(M);
  for (const [value] of old.options) for (const p of cat.medicine.programmes.filter(p => p.posts.every(x => x.specialty !== 'general-practice'))) { const a = old.evaluate(p, value, ctx), b = now.evaluate(p, `${value}|${value * 3}`, ctx); close(a.fit, b.fit); close(a.known, b.known); }
});
test('the score on a card counts emphasis, and still shows the weight the person chose', () => {
  const item = looseItem(random(5), 1), prefs = { weights: { a: 3, b: 2 }, answers: { a: 'y', b: 'y' }, hard: [], emphasis: { geography: 2 } }, r = scoreWith(item, LOOSE, prefs);
  assert.equal(r.mid, recommend(item, LOOSE, prefs).range?.mid); assert.deepEqual(Object.fromEntries(r.reasons.map(x => [x.id, x.weight])), { a: 3, b: 2 }); assert.deepEqual(settled(LOOSE, prefs).weights, { a: 6, b: 2 });
});

/* Guard rails --------------------------------------------------------------------------------------------------- */
/** A copy that notes the name of every field read from it, however deep. */
function watched(target, seen) {
  if (!target || typeof target !== 'object') return target;
  return new Proxy(target, { get(t, key) {
    if (typeof key === 'string') seen.add(key);
    const value = Reflect.get(t, key, t instanceof Map ? t : undefined);
    if (t instanceof Map && typeof value === 'function') return (...args) => watched(value.apply(t, args), seen);
    return typeof value === 'function' ? value : watched(value, seen);
  },
  has(t, key) { if (typeof key === 'string') seen.add(key); return Reflect.has(t, key); },
  ownKeys(t) { for (const key of Object.keys(t)) seen.add(key); return Reflect.ownKeys(t); },
  getOwnPropertyDescriptor(t, key) { if (typeof key === 'string') seen.add(key); const d = Reflect.getOwnPropertyDescriptor(t, key); return d && 'value' in d && d.configurable ? { ...d, value: watched(d.value, seen) } : d; } });
}
const reads = (criteria, item, prefs, ctx) => { const seen = new Set(); recommend(watched(item, seen), criteria, prefs, { ...ctx, cat: watched(ctx.cat, seen) }); return [...seen].filter(k => FORBIDDEN_INPUTS.includes(k)); };
test('no question ever reads past demand, ranks, money received, or anything about the person', () => {
  for (const { mod, kind, criteria, items } of everyKind) for (const item of [...items.slice(0, 12), ...items.slice(-3)]) for (let i = 0; i < 4; i++) {
    const prefs = { ...allAnswered(criteria, mod, i), hard: criteria.filter(c => c.must).map(c => ({ id: c.id, value: c.mustOptions[i % c.mustOptions.length][0] })) };
    assert.deepEqual(reads(criteria, item, prefs, ctxFor(mod)), [], `${mod.id} ${kind} ${item.id}`);
  }
});
test('the watch would catch a question that did', () => {
  const nosy = field => [{ id: 'x', label: 'x', dimension: 'career', evaluate: item => fact(item.inner[field] ? 1 : 0, 'x') }], prefs = { weights: { x: 1 }, answers: { x: 'y' } };
  for (const field of ['firstPreferences', 'history', 'ratio', 'median', 'last', 'accepted', 'gender', 'medicalSchool', 'sponsored']) assert.deepEqual(reads(nosy(field), { id: 'i', inner: {} }, prefs, {}), [field]);
  const sly = { 'a descriptor': i => Object.getOwnPropertyDescriptor(i, 'history'), 'the word in': i => 'history' in i, 'a list of its fields': i => Object.keys(i).length, 'a copy': i => ({ ...i }).name, 'text made from it': i => JSON.stringify(i) }; for (const [name, look] of Object.entries(sly)) assert.deepEqual(reads([{ id: 'x', label: 'x', dimension: 'career', evaluate: item => { look(item); return fact(1, 'x'); } }], { id: 'i', name: 'n', history: { 2025: 1 } }, prefs, {}), ['history'], name);
});
/** The releases with every forbidden field taken out, however deep. */
const without = v => Array.isArray(v) ? v.map(without) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !FORBIDDEN_INPUTS.includes(k)).map(([k, x]) => [k, without(x)])) : v;
const bare = { medicine: join(without(structuredClone(releases)), 'medicine'), dentistry: join(without(structuredClone(releases)), 'dentistry') };
/** Just enough of the app for the function that orders the list on the page. */
const pageOf = (mod, kind, criteria, prefs, catalogue, items, home) => { const ctx = ctxFor(mod, { cat: catalogue, home }); return { profession: mod.id, mod, cat: catalogue, staging: true, filters: {}, state: { hidden: {}, home }, query: new URLSearchParams(), filterSpecs: () => [], items: () => items, ctx: () => ctx, score: (k, item) => scoreWith(item, criteria, prefs, ctx) }; };
test('take away past demand, ranks and rent, and every score, every reason and the order on the page are the same', () => {
  assert.ok(!/"(?:firstPreferences|history|ratio|last|median)"/.test(JSON.stringify([bare.medicine.schools, bare.dentistry.schemes]))); let ties = 0;
  for (const { mod, kind, criteria, items } of everyKind) for (const home of [HOME, null]) for (let i = 0; i < 4; i++) for (const only of [null, criteria[i % criteria.length].id]) {
    // One question at a time leaves many draws, and a draw is where a quiet preference would show.
    const all = allAnswered(criteria, mod, i), prefs = only ? { ...all, weights: { [only]: 3 } } : { ...all, hard: criteria.filter(c => c.must).slice(0, 1).map(c => ({ id: c.id, value: c.mustOptions[i % c.mustOptions.length][0] })) }, table = mod.KINDS[kind].table, plain = bare[mod.id][table], name = `${mod.id} ${kind} ${only || 'all'} ${home ? 'with' : 'without'} a home`;
    const said = (list, c) => rankAll(list, criteria, prefs, ctxFor(mod, { cat: c, home })).map(({ item, ...rest }) => [item.id, rest]), full = said(items, cat[mod.id]); assert.deepEqual(full, said(plain, bare[mod.id]), name);
    const order = (list, c) => results(pageOf(mod, kind, criteria, prefs, c, list, home), kind).map(r => r.item.id); const shown = order(items, cat[mod.id]); assert.deepEqual(shown, order(plain, bare[mod.id]), `${name}: the page`); ties += full.filter(([, r], n) => n && r.result.mid === full[n - 1][1].result.mid).length;
    const mids = new Map(full.map(([id, r]) => [id, r.result.state === 'scored' ? [r.result.mid, r.result.coverage] : r.result.state])); assert.deepEqual(shown.map(id => mids.get(id)), full.map(([id]) => mids.get(id)), `${name}: the page has the order of the match`);
  }
  assert.ok(ties > 500, 'there were draws to settle');
});
test('the page puts an option with a gap by the middle of its range, not by the low end of it', () => {
  const c = [{ id: 'x', label: 'X', dimension: 'career', evaluate: i => fact(i.fit, 'x', i.known) }], prefs = { weights: { x: 1 }, answers: { x: 'y' } }, items = [{ id: 'weak', name: 'A', fit: 0.3, known: 1 }, { id: 'half', name: 'B', fit: 0.5, known: 0.5 }, { id: 'strong', name: 'C', fit: 0.9, known: 1 }], order = results(pageOf(M, 'schools', c, prefs, cat.medicine, items, null), 'schools');
  assert.deepEqual(order.map(r => r.item.id), ['strong', 'half', 'weak']); assert.ok(order[1].result.low < order[2].result.low, 'though its low end is lower'); assert.ok(compareResults(order[1].result, order[2].result) < 0);
});
test('last year\'s scheme packs and rent are there to read, and the match cannot see them', () => {
  for (const field of ['facts', 'schemeFacts', 'statedPlaces', 'areaFacts', 'rent', 'rentAll', 'rentOneBed', 'rentTwoBed', 'annualChangePct']) assert.ok(FORBIDDEN_INPUTS.includes(field), field);
  const staged = json('pathways/staging/index.json').releases.map(r => { const x = json(`pathways/staging/${r.file}`); x.release.staging = true; return x; }); let packs = 0, rents = 0;
  for (const { mod, kind, criteria } of everyKind) {
    const full = join([...structuredClone(releases), ...structuredClone(staged)], mod.id), table = mod.KINDS[kind].table, ctx = { ...ctxFor(mod), cat: full }, plain = cat[mod.id][table]; packs += full[table].filter(i => i.facts).length; rents += full.areaFacts.length;
    for (let i = 0; i < 4; i++) {
      const prefs = { ...allAnswered(criteria, mod, i), hard: criteria.filter(c => c.must).map(c => ({ id: c.id, value: c.mustOptions[i % c.mustOptions.length][0] })) };
      for (const item of [...full[table].slice(0, 12), ...full[table].filter(x => x.facts).slice(0, 12)]) assert.deepEqual(reads(criteria, item, prefs, ctx), [], `${mod.id} ${kind} ${item.id}`);
      const said = (items, c) => rankAll(items, criteria, prefs, c).map(({ item, ...rest }) => [item.id, rest]); assert.deepEqual(said(full[table], ctx), said(plain, ctxFor(mod)), `${mod.id} ${kind}: the same list, with them or without`);
    }
  }
  assert.ok(packs > 40 && rents > 200, 'there was something to see');
  for (const field of ['facts', 'areaFacts', 'rentAll', 'rentOneBed', 'rentTwoBed']) assert.deepEqual(reads([{ id: 'x', label: 'x', dimension: 'career', evaluate: item => fact(item.inner[field] ? 1 : 0, 'x') }], { id: 'i', inner: {} }, { weights: { x: 1 }, answers: { x: 'y' } }, {}), [field], 'and the watch would catch it');
});
test('nothing the match says about any option sounds like a prediction or a promise', () => {
  const banned = /chance|likely|likelihood|probability|odds|guarantee/i; let looked = 0;
  for (const { mod, kind, criteria, items } of everyKind) for (let i = 0; i < 4; i++) for (const home of [HOME, null]) {
    const prefs = { ...allAnswered(criteria, mod, i), hard: i % 2 ? criteria.filter(c => c.must).map(c => ({ id: c.id, value: c.mustOptions[0][0] })) : [] };
    for (const { recommendation: { caveats, ...said }, result } of rankAll(items, criteria, prefs, ctxFor(mod, { home }))) { looked++; const all = JSON.stringify(said) + explain(result); assert.ok(!banned.test(all), `${mod.id} ${kind}: ${all.match(banned)?.[0]}`); assert.deepEqual(caveats, Object.values(CAVEATS)); }
  }
  assert.ok(looked > 1000); assert.ok(!banned.test(JSON.stringify([DIMENSIONS, M.DIMENSIONS_NOT_PUBLISHED, D.DIMENSIONS_NOT_PUBLISHED])));
});
test('the fixed statements are on every result, even with no answers', () => {
  const r = recommend(cat.medicine.schools[0], M.CRITERIA.schools, {}, ctxFor(M)); assert.equal(r.state, 'not-personalised'); assert.equal(r.range, null); assert.deepEqual(r.factors, []);
  const said = r.caveats.join(' '); assert.match(said, /your own answers and published facts/); assert.match(said, /not a chance of being allocated/); assert.match(said, /not a judgement of training quality/); assert.match(said, /widens the range\. It does not count against/);
});
test('dentistry questions never use medicine words, and the reverse', () => {
  const words = mod => JSON.stringify([Object.values(mod.ALL_CRITERIA).flat().map(c => [c.label, c.question, c.mustLabel]), mod.DIMENSIONS_NOT_PUBLISHED]);
  assert.ok(!/UKFP|foundation school|\bF1|\bF2|random/i.test(words(D))); assert.ok(!/DFT|scheme|practices|dental|SJT/i.test(words(M)));
});

/* The same sums as score.js -------------------------------------------------------------------------------------- */
const IDS = ['a', 'b', 'c', 'd', 'e'], LOOSE = IDS.map((id, i) => ({
  id, label: id.toUpperCase(), dimension: DIMENSIONS[[0, 1, 4, 4, 6][i]].id, src: item => `source-${item.id}`,
  evaluate: item => item[id].known ? fact(item[id].fit, `${id} is stated`, item[id].known) : unknown(`${id} is not published`),
  must: (item, v) => !item[id].known ? { status: 'unknown', text: 'not published' } : item[id].fit >= v ? { status: 'pass', text: 'ok' } : { status: 'fail', text: 'too low' }
}));
const looseItem = (r, id) => ({ id: `i${id}`, ...Object.fromEntries(IDS.map(k => [k, { fit: r(), known: r.pick([0, 1, 1, r()]) }])) });
const loosePrefs = r => ({ weights: Object.fromEntries(IDS.map(k => [k, r.pick([0, 1, 2, 3, 4, 5, r() * 5])])), answers: Object.fromEntries(IDS.map(k => [k, r() < 0.9 ? 'yes' : ''])), hard: r() < 0.3 ? [{ id: r.pick(IDS), value: 0.4 }] : [] });
const contributions = r => r.factors.reduce((s, f) => s + f.contribution, 0);

test('with nothing turned up or down, the result is exactly the one from score.js', () => {
  const r = random(11);
  for (let i = 0; i < 10000; i++) {
    const item = looseItem(r, i), prefs = loosePrefs(r), plain = scoreItem(item, LOOSE, prefs), full = recommend(item, LOOSE, i % 2 ? prefs : { ...prefs, emphasis: { commute: 1, career: 1 } });
    assert.equal(full.state, plain.state); assert.equal(full.band, plain.band ?? null); assert.equal(full.coverage, plain.coverage); assert.equal(full.summary, explain(plain));
    if (plain.mid === undefined) assert.equal(full.range, null); else assert.deepEqual([full.range.low, full.range.mid, full.range.high], [plain.low, plain.mid, plain.high]);
  }
  for (const { mod, criteria, items } of everyKind) { const prefs = allAnswered(criteria, mod, 1), ctx = ctxFor(mod); assert.deepEqual(rankAll(items, criteria, prefs, ctx).map(({ item, result }) => ({ item, result })), scoreAll(items, criteria, prefs, ctx)); }
});
test('what each factor added or took away sums to the distance from the middle', () => {
  const r = random(12);
  for (let i = 0; i < 10000; i++) {
    const out = recommend(looseItem(r, i), LOOSE, { ...loosePrefs(r), emphasis: { specialty: r.pick(EMPHASIS), career: r.pick(EMPHASIS) } }); if (!out.range) continue;
    close(contributions(out), (out.range.mid - 0.5) * 100); close(out.dimensions.reduce((s, d) => s + d.contribution, 0), contributions(out)); close(out.factors.reduce((s, f) => s + f.share, 0), 1);
    for (const f of out.factors) { assert.equal(f.missing, f.known < 1); if (!f.known) assert.equal(f.contribution, 0); }
  }
});
test('turning a dimension up is the same as weighing everything in it more', () => {
  const r = random(13);
  for (let i = 0; i < 2000; i++) {
    const item = looseItem(r, i), prefs = loosePrefs(r), e = r.pick(EMPHASIS), heavier = { ...prefs, weights: { ...prefs.weights, c: prefs.weights.c * e, d: prefs.weights.d * e } };
    assert.deepEqual(recommend(item, LOOSE, { ...prefs, emphasis: { specialty: e } }).range, recommend(item, LOOSE, heavier).range);
  }
  assert.equal(recommend(looseItem(r, 1), LOOSE, { weights: { a: 3 }, answers: { a: 'y' }, emphasis: { geography: 1.5 } }).factors[0].weight, 3, 'the weight shown is the one they chose');
});
test('damaged emphasis is ignored, not trusted', () => { const item = looseItem(random(3), 1), p = { weights: { a: 2, b: 3 }, answers: { a: 'y', b: 'y' } }, plain = recommend(item, LOOSE, p).range; for (const bad of [null, 'x', NaN, undefined, {}, Infinity]) assert.deepEqual(recommend(item, LOOSE, { ...p, emphasis: { geography: bad } }).range, plain); });

/* The research's own tests, 10,000 cases each -------------------------------------------------------------------- */
const AREAS = ['medicine', 'surgery', 'community', 'acute'], TAGS = AREAS.flatMap(a => [`${a}-1`, `${a}-2`]);
const PARTS = [
  F.journey({ id: 'journey', label: 'Journey', dimension: 'commute', unit: 'minutes', show: x => x, parts: p => p.parts.map(x => ({ value: x.minutes, length: x.weeks })), mustLabel: 'No journey over', mustOptions: [['75', '75 minutes']] }),
  F.tags({ id: 'f2', label: 'F2 rotations', dimension: 'specialty', prefix: 'F2', parts: p => p.parts.filter(x => x.year === 2).map(x => ({ tags: x.tags, length: x.weeks })), mustLabel: 'Must not include', mustOptions: TAGS.map(t => [t, t]) }),
  F.spread({ id: 'stay', label: 'Staying put', dimension: 'environment', sites: p => p.parts.map(x => x.site) }),
  F.tags({ id: 'f1', label: 'F1 rotations', dimension: 'specialty', prefix: 'F1', parts: p => p.parts.filter(x => x.year === 1).map(x => ({ tags: x.tags, length: x.weeks })) }),
  F.breadth({ id: 'breadth', label: 'Breadth', dimension: 'specialty', families: p => p.parts.map(x => x.tags[0]?.split('-')[0] ?? null) }),
  F.salary({ id: 'salary', label: 'Pay', dimension: 'salary', amount: p => p.pay, mustLabel: 'At least', mustOptions: [['30000', '£30,000']] }),
  F.hours({ id: 'hours', label: 'Hours', dimension: 'lifestyle', hours: p => p.hours, mustLabel: 'No more than', mustOptions: [['40', '40 hours']] }),
  F.choice({ id: 'kind', label: 'Kind', dimension: 'career', read: p => p.kind, options: [['x', 'X'], ['y', 'Y']], mustLabel: 'Must be', mustOptions: [['x', 'X']] })
];
const invented = r => {
  const same = r() < 0.5, n = 4 + r.int(6);
  return { id: `p${r.int(1e9)}`, pay: r() < 0.3 ? undefined : { amount: 20000 + r.int(20000) }, hours: r() < 0.3 ? undefined : 30 + r.int(25), kind: r.pick([undefined, 'x', 'y', 'z']),
    parts: Array.from({ length: n }, (_, i) => ({ year: i < n / 2 ? 1 : 2, tags: r() < 0.2 ? [] : [r.pick(TAGS)], site: r() < 0.2 ? null : `s${r.int(5)}`, minutes: r() < 0.2 ? null : r.int(120), weeks: same ? undefined : 8 + r.int(20) })) };
};
const wishes = r => ({
  weights: Object.fromEntries(PARTS.map(c => [c.id, r.int(6)])),
  answers: { journey: r.pick(['30|75', '15|40', '45|45']), f1: TAGS.map(t => `${r.pick(['want', 'fine', 'not'])}:${t}`), f2: TAGS.map(t => `${r.pick(['want', 'fine', 'not'])}:${t}`), stay: r.pick(['one', 'variety']), breadth: 'broad', salary: r.pick(['30000', '26000|more']), hours: r.pick(['37.5', '48']), kind: ['x'] }
});
const copyWith = (item, change) => { const copy = structuredClone(item); change(copy); return copy; };

test('improving one fact never lowers a total', () => {
  const r = random(21); let tried = 0;
  while (tried < 10000) {
    const item = invented(r), prefs = wishes(r), at = r.int(item.parts.length), before = scoreItem(item, PARTS, prefs), part = item.parts[at], better = [];
    if (part.minutes) better.push(['shorter journey', copyWith(item, x => { x.parts[at].minutes = r.int(part.minutes); })]);
    // The same family, so that only the mark changes. Any place of a kind they marked lower may become one marked higher.
    if (part.tags.length) { const twin = part.tags[0].replace(/\d$/, d => 3 - d), value = t => ['not', 'fine', 'want'].indexOf(F.readMarks(prefs.answers[`f${part.year}`]).get(t)); if (value(twin) >= value(part.tags[0])) better.push(['a better marked placement', copyWith(item, x => { x.parts[at].tags = [twin]; })]); }
    if (item.pay) better.push(['more pay', copyWith(item, x => { x.pay.amount += r.int(9000); })]);
    if (item.hours) better.push(['fewer hours', copyWith(item, x => { x.hours -= r.int(12); })]);
    if (item.kind && item.kind !== 'x') better.push(['a kind they chose', copyWith(item, x => { x.kind = 'x'; })]);
    for (const [name, next] of better) { if (before.mid === undefined) continue; tried++; const after = scoreItem(next, PARTS, prefs); assert.ok(after.low >= before.low - 1e-9 && after.mid >= before.mid - 1e-9 && after.high >= before.high - 1e-9, `${name}: ${before.mid} to ${after.mid}`); }
  }
});
test('filling in an unknown lands inside the range shown before', () => {
  const r = random(22); let tried = 0;
  while (tried < 10000) {
    const item = invented(r), prefs = wishes(r), i = item.parts.findIndex(p => p.minutes === null), j = item.parts.findIndex(p => p.site === null), k = item.parts.findIndex(p => !p.tags.length), filled = [];
    if (i >= 0) filled.push(x => { x.parts[i].minutes = r.int(120); }); if (j >= 0) filled.push(x => { x.parts[j].site = `s${r.int(9)}`; }); if (k >= 0) filled.push(x => { x.parts[k].tags = [r.pick(TAGS)]; });
    if (!item.pay) filled.push(x => { x.pay = { amount: 20000 + r.int(20000) }; }); if (!item.hours) filled.push(x => { x.hours = 30 + r.int(25); }); if (!item.kind) filled.push(x => { x.kind = r.pick(['x', 'z']); });
    const before = scoreItem(item, PARTS, prefs); if (before.mid === undefined) continue;
    for (const change of filled) { tried++; const after = scoreItem(copyWith(item, change), PARTS, prefs); assert.ok(after.low >= before.low - 1e-9 && after.high <= before.high + 1e-9, `${before.low} to ${before.high} became ${after.low} to ${after.high}`); }
  }
});
test('a factor with no weight, or in a dimension that is off, changes nothing', () => {
  const r = random(23);
  for (let i = 0; i < 10000; i++) {
    const item = invented(r), prefs = wishes(r), off = r.pick(PARTS), rest = PARTS.filter(c => c !== off), others = PARTS.filter(c => c.dimension !== off.dimension);
    assert.deepEqual(recommend(item, PARTS, { ...prefs, weights: { ...prefs.weights, [off.id]: 0 } }).range, recommend(item, rest, prefs).range);
    const quiet = recommend(item, PARTS, { ...prefs, emphasis: { [off.dimension]: 0 } }); assert.deepEqual(quiet.range, recommend(item, others, prefs).range); assert.equal(quiet.dimensions.find(d => d.id === off.dimension).state, 'not-set');
  }
});

/* The worked examples -------------------------------------------------------------------------------------------- */
// Sam's three programmes from 12-personalisation-models.md, Model A. The document gives the journeys, sites, marks and the
// number of families. Which specialty is which is made up here to match them.
const post = (year, tag, site, minutes) => ({ year, tags: tag ? [tag] : [], site, minutes });
const programme = (id, posts) => ({ id, parts: posts });
const INV = [
  programme('INV/001', [post(1, 'a-not', 'h1', 25), post(1, 'b-fine', 'h1', 25), post(1, 'c-want', 'h1', 25), post(2, 'd-want', 'h2', 50), post(2, 'e-fine', 'h2', 50), post(2, 'f-want', 'h2', 50)]),
  programme('INV/002', [post(1, 'a-fine', 'h1', 25), post(1, 'b-fine', 'h1', 25), post(1, 'c-want', 'h1', 25), post(2, 'd-want', 'h1', 25), post(2, 'e-fine', null, null), post(2, null, null, null)]),
  programme('INV/003', [post(1, 'a-want', 'h1', 35), post(1, 'b-want', 'h1', 35), post(1, 'c-fine', 'h1', 35), post(2, 'd-want', 'h1', 35), post(2, 'a-want', 'h2', 85), post(2, 'b-want', 'h1', 35)])
];
const marks = [...new Set(INV.flatMap(p => p.parts.flatMap(x => x.tags)))].map(t => `${t.split('-')[1]}:${t}`);
const sam = { weights: { journey: 5, f2: 4, stay: 3, f1: 2, breadth: 1 }, answers: { journey: '30|75', f1: marks, f2: marks, stay: 'one', breadth: 'broad' }, hard: [] };
const oneDecimal = x => Math.round(x * 1000) / 10;

test("the research's medicine example comes out to one decimal place", () => {
  const points = Object.fromEntries(INV.map(p => { const r = scoreItem(p, PARTS, sam); return [p.id, { total: [r.low, r.mid, r.high].map(oneDecimal), ...Object.fromEntries(r.reasons.map(x => [x.id, [...new Set([x.known * x.fit, x.known * x.fit + 1 - x.known].map(oneDecimal))]])) }]; }));
  assert.deepEqual(points['INV/001'], { total: [74.9, 74.9, 74.9], journey: [77.8], f2: [83.3], stay: [67], f1: [50], breadth: [100] });
  assert.deepEqual(points['INV/002'], { total: [56.6, 73.9, 91.1], journey: [66.7, 100], f2: [50, 83.3], stay: [33, 100], f1: [66.7], breadth: [83.3, 100] });
  assert.deepEqual(points['INV/003'], { total: [80.3, 80.3, 80.3], journey: [74.1], f2: [100], stay: [67], f1: [83.3], breadth: [66.7] });
});
test('and so does what the example says about it', () => {
  const limited = { ...sam, hard: [{ id: 'journey', value: '75' }] }, rows = rankAll(INV, PARTS, limited);
  assert.deepEqual(rows.map(r => r.item.id), ['INV/001', 'INV/002', 'INV/003']); assert.deepEqual(rows.map(r => r.tooClose), [true, true, false]); assert.deepEqual(rows[0].tooCloseTo, ['INV/002']);
  assert.equal(rankAll(INV, PARTS, sam)[0].item.id, 'INV/003', 'without the limit it is first');
  assert.equal(rows[2].recommendation.state, 'excluded'); assert.deepEqual(rows[2].recommendation.constraints, [{ id: 'journey', label: 'Journey', status: 'fail', text: 'one journey is 85 minutes' }]);
  // "If Sam lowers F2 rotations from 4 to 3, INV/002 moves ahead (74.4 against 74.3)."
  const lower = rankAll(INV, PARTS, { ...limited, weights: { ...sam.weights, f2: 3 } }); assert.deepEqual(lower.slice(0, 2).map(r => [r.item.id, oneDecimal(r.result.mid)]), [['INV/002', 74.4], ['INV/001', 74.3]]);
  const s = sensitivity(INV, PARTS, limited); assert.equal(s.top, 'INV/001'); assert.equal(s.steady, false);
  assert.deepEqual(s.flips.find(c => c.id === 'f2'), { type: 'criterion', id: 'f2', label: 'F2 rotations', direction: 'down', from: 4, to: 3, top: 'INV/002', level: ['INV/002'], changesTop: true });
});
test("the research's dentistry example comes out too", () => {
  // Priya's schemes, Model B. The area is a range from the farthest town to the nearest.
  const range = (id, read) => ({ id, label: id, evaluate: s => { const [near, far] = read(s).map(m => F.line(m, 30, 75)); return F.between(far, near, id); } });
  const C = [range('area', s => s.area), range('study', s => [s.study, s.study]), F.choice({ id: 'length', label: 'Length', read: s => s.months, other: 0.5 }), F.choice({ id: 'process', label: 'Process', read: s => s.process })];
  const prefs = { weights: { area: 5, study: 3, length: 2, process: 2 }, answers: { area: 'y', study: 'y', length: '12', process: 'ranked' } };
  const out = [['Harbour', [20, 50], 35, 12, 'ranked'], ['City', [25, 40], 30, 24], ['Vale', [35, 70], 60, 12, 'ranked']].map(([id, area, study, months, process]) => { const r = scoreItem({ id, area, study, months, process }, C, prefs); return [id, ...[r.low, r.high].map(oneDecimal)]; });
  assert.deepEqual(out, [['Harbour', 78.7, 97.2], ['City', 65.7, 91.7], ['Vale', 46.3, 78.7]]);
  const rows = rankAll([['Harbour', [20, 50], 35, 12, 'ranked'], ['City', [25, 40], 30, 24], ['Vale', [35, 70], 60, 12, 'ranked']].map(([id, area, study, months, process]) => ({ id, area, study, months, process })), C, prefs);
  assert.deepEqual(rows.map(r => r.tooCloseTo), [['City'], ['Harbour', 'Vale'], ['City']], 'every pair whose ranges overlap is too close to call');
});

/* Must-haves, gaps and dimensions with nothing published --------------------------------------------------------- */
test('a must-have never removes an option because a fact is missing', () => {
  const bare = { id: 'bare', parts: Array.from({ length: 6 }, (_, i) => ({ year: i < 3 ? 1 : 2, tags: [], site: null, minutes: null })) };
  for (const c of PARTS.filter(c => c.must)) for (const [value] of c.mustOptions) for (const item of [bare, { ...bare, parts: [] }]) assert.equal(c.must(item, value, {}).status, 'unknown', c.id);
  const post = (year, order) => ({ year, order, specialty: null, siteId: null, siteBasis: 'unknown' }), blank = { medicine: { id: 'b', posts: [1, 2, 3].flatMap(o => [post(1, o), post(2, o)]) }, dentistry: { id: 'b' } };
  const checked = { medicine: M.ALL_CRITERIA.programmes, dentistry: D.ALL_CRITERIA.schemes.filter(c => c.stage) };
  for (const mod of PROFESSIONS) for (const c of checked[mod.id].filter(c => c.must)) for (const [value] of c.mustOptions) for (const home of [HOME, null]) for (const item of [blank[mod.id], { ...blank[mod.id], posts: [] }]) assert.equal(c.must(item, value, ctxFor(mod, { home })).status, 'unknown', `${mod.id} ${c.id}`);
  const include = M.ALL_CRITERIA.programmes.find(c => c.id === 'include'); assert.match(include.must({ posts: [] }, 'cardiology').text, /placements are not published/); assert.equal(include.must({ posts: [{ specialty: 'urology' }] }, 'cardiology').status, 'fail', 'but a full list without it still does');
  assert.equal(M.CRITERIA.schools.find(c => c.id === 'nation').must({}, 'Wales').status, 'unknown');
  const r = recommend(bare, PARTS, { weights: { stay: 3 }, answers: { stay: 'one' }, hard: [{ id: 'journey', value: '75' }] }); assert.notEqual(r.state, 'excluded'); assert.equal(r.constraints[0].status, 'unknown'); assert.ok(!r.factors.some(f => f.id === 'journey'), 'a must-have is not a factor');
});
test('a must-have still holds when its dimension is turned off', () => { const r = recommend(INV[2], PARTS, { ...sam, hard: [{ id: 'journey', value: '75' }], emphasis: { commute: 0 } }); assert.equal(r.state, 'excluded'); assert.equal(r.band, null); });
test('a dimension with nothing published says so, and never moves or removes anything', () => {
  const r = random(31), notPublished = { salary: 'Pay is not published.', lifestyle: 'Hours are not published.' };
  for (let i = 0; i < 2000; i++) {
    const item = invented(r), prefs = { ...wishes(r), hard: [{ id: 'salary', value: '30000' }, { id: 'hours', value: '40' }] }, without = PARTS.filter(c => !(c.dimension in notPublished));
    const out = recommend(item, PARTS, { ...prefs, emphasis: { salary: 2, lifestyle: 2 } }, { notPublished }); assert.deepEqual(out.range, recommend(item, without, prefs).range); assert.notEqual(out.state, 'excluded'); assert.deepEqual(out.constraints.map(c => c.status), ['unknown', 'unknown']);
    const pay = out.dimensions.find(d => d.id === 'salary'); assert.deepEqual([pay.state, pay.share, pay.contribution, pay.text], ['not-published', 0, 0, 'Pay is not published.']);
  }
  for (const mod of PROFESSIONS) { const kind = Object.keys(mod.CRITERIA)[0], out = recommend(cat[mod.id][mod.KINDS[kind].table][0], mod.CRITERIA[kind], allAnswered(mod.CRITERIA[kind], mod), ctxFor(mod)); assert.deepEqual(out.dimensions.filter(d => d.state === 'not-published').map(d => d.id), ['salary', 'lifestyle']); }
});
test('what is not known is listed, and a source is named only for a fact we have', () => {
  const item = { id: 'q', a: { known: 1, fit: 1 }, b: { known: 0, fit: 0 }, c: { known: 0.5, fit: 0 }, d: { known: 1, fit: 0 }, e: { known: 1, fit: 1 } }, out = recommend(item, LOOSE, { weights: { a: 1, b: 1, c: 1 }, answers: { a: 'y', b: 'y', c: 'y' } });
  assert.deepEqual(out.unknowns, [{ id: 'c', label: 'C', text: 'Only 50% of this is known.' }, { id: 'b', label: 'B', text: 'b is not published.' }]);
  assert.deepEqual(Object.fromEntries(out.factors.map(f => [f.id, f.src])), { a: 'source-q', b: null, c: 'source-q' }); assert.deepEqual(Object.fromEntries(out.factors.map(f => [f.id, f.direction])), { a: 'for', b: 'unknown', c: 'against' });
  for (const { mod, criteria, items } of everyKind) for (const { recommendation } of rankAll(items, criteria, allAnswered(criteria, mod), ctxFor(mod))) for (const f of recommendation.factors) if (f.src !== null) assert.ok(cat[mod.id].sources[f.src], f.src);
});

/* Flags that never move anything --------------------------------------------------------------------------------- */
test('"too close" and "needs your decision" are flags, and never reorder the list', () => {
  const r = random(41); let near = 0, wide = 0;
  for (let i = 0; i < 300; i++) {
    const items = Array.from({ length: 25 }, (_, n) => looseItem(r, n)), prefs = loosePrefs(r), rows = rankAll(items, LOOSE, prefs); assert.deepEqual(rows.map(x => x.item.id), scoreAll(items, LOOSE, prefs).map(x => x.item.id));
    rows.forEach((row, n) => {
      const beside = [rows[n - 1], rows[n + 1]].filter(o => o && row.result.state === 'scored' && o.result.state === 'scored' && o.result.low <= row.result.high + 1e-9 && row.result.low <= o.result.high + 1e-9);
      assert.equal(row.tooClose, beside.length > 0); assert.deepEqual(row.tooCloseTo, beside.map(o => o.item.id)); assert.equal(row.needsDecision, ['scored', 'insufficient'].includes(row.result.state) && row.recommendation.range.width > 0.4 + 1e-9); near += row.tooClose; wide += row.needsDecision;
    });
  }
  assert.ok(near > 100 && wide > 100);
});

/* What would change the top choice -------------------------------------------------------------------------------- */
test('a planted change of the top choice is found, by weight and by dimension', () => {
  const sure = fit => ({ known: 1, fit }), none = { c: sure(0), d: sure(0), e: sure(0) }, items = [{ id: 'p', a: sure(1), b: sure(0.5), ...none }, { id: 'q', a: sure(0.55), b: sure(1), ...none }];
  const s = sensitivity(items, LOOSE, { weights: { a: 3, b: 3 }, answers: { a: 'y', b: 'y' } }); assert.equal(s.top, 'q');
  assert.deepEqual(s.flips.map(c => [c.type, c.id, c.direction, c.top]), [['criterion', 'a', 'up', 'p'], ['criterion', 'b', 'down', 'p'], ['dimension', 'geography', 'up', 'p'], ['dimension', 'commute', 'down', 'p']]);
  const firm = sensitivity([items[0], { id: 'z', a: sure(0), b: sure(0), ...none }], LOOSE, { weights: { a: 3, b: 3 }, answers: { a: 'y', b: 'y' } }); assert.equal(firm.steady, true); assert.deepEqual(firm.flips, []); assert.equal(firm.changes.length, 8); assert.deepEqual([s.level, firm.level], [['q'], ['p']]);
  const tied = sensitivity([items[0], { ...items[0], id: 'o' }, items[1]], LOOSE, { weights: { a: 5, b: 1 }, answers: { a: 'y', b: 'y' } }); assert.deepEqual(tied.level, ['o', 'p'], 'a tie is named, because the first of the two is only first by its id');
  assert.deepEqual(sensitivity([], LOOSE, { weights: { a: 3 }, answers: { a: 'y' } }).top, null); assert.deepEqual(sensitivity(items, LOOSE, {}), { top: null, level: [], changes: [], flips: [], steady: true });
});
test('the changes tried agree with ranking the list again', () => {
  const r = random(51);
  for (let i = 0; i < 100; i++) {
    const items = Array.from({ length: 12 }, (_, n) => looseItem(r, n)), prefs = { ...loosePrefs(r), emphasis: { specialty: r.pick(EMPHASIS) } }, before = structuredClone(prefs), s = sensitivity(items, LOOSE, prefs), top = p => { const x = rankAll(items, LOOSE, p)[0]; return x.result.state === 'scored' ? x.item.id : null; };
    assert.deepEqual(prefs, before, 'the answers are not altered'); assert.equal(s.top, top(prefs));
    for (const c of s.changes) assert.equal(c.top, top(c.type === 'criterion' ? { ...prefs, weights: { ...prefs.weights, [c.id]: c.to } } : { ...prefs, emphasis: { ...prefs.emphasis, [c.id]: c.to } }));
  }
});

/* The parts, one at a time --------------------------------------------------------------------------------------- */
test('the shared distance question gives the same answer as the first one', () => {
  const old = M.CRITERIA.programmes.find(c => c.id === 'distance'), made = F.distance({ id: 'distance', label: 'Distance', dimension: 'commute', points: (p, ctx) => p.posts.map(x => ctx.cat.byId.get(x.siteId)), mustLabel: 'Within', mustOptions: [['10', '10 miles']] });
  for (const p of cat.medicine.programmes) for (const answer of ['10', '25', '50', '100']) for (const home of [HOME, { lat: 52.6, lng: -1.9 }, null]) { const ctx = ctxFor(M, { home }), a = old.evaluate(p, answer, ctx), b = made.evaluate(p, answer, ctx); close(a.fit, b.fit); assert.equal(a.known, b.known); assert.equal(old.must(p, answer, ctx).status, made.must(p, answer, ctx).status); }
});
test('longer placements count for more, but only when every length is known', () => {
  const c = PARTS[0], item = (...weeks) => ({ parts: [{ minutes: 10, weeks: weeks[0] }, { minutes: 90, weeks: weeks[1] }] }); close(c.evaluate(item(30, 10), '30|75', {}).fit, 0.75); close(c.evaluate(item(30, undefined), '30|75', {}).fit, 0.5);
  assert.match(c.evaluate(item(30, 10), '30|75', {}).text, /longest journey is 90 minutes/); assert.equal(c.evaluate(item(1, 1), 'nonsense', {}).known, 0); assert.equal(F.readPair('75|30'), null); assert.equal(F.readPair(''), null);
});
test('a placement with no published place is unknown, never far', () => {
  const c = PARTS[0], r = c.evaluate({ parts: [{ minutes: 20 }, { minutes: null }] }, '30|75', {}); assert.deepEqual([r.known, r.fit], [0.5, 1]); assert.match(r.text, /longest known journey is 20/);
});
test('a general practice placement has no known place, because lists often name the host hospital', () => {
  const c = M.ALL_CRITERIA.programmes.find(x => x.id === 'journey'), site = cat.medicine.sites[0], posts = [{ specialty: 'cardiology', siteId: site.id }, { specialty: 'general-practice', siteId: site.id }];
  assert.equal(c.evaluate({ posts }, '10|30', ctxFor(M, { home: site })).known, 0.5); assert.equal(c.must({ posts }, '25', ctxFor(M, { home: site })).status, 'unknown');
});
test('pay is judged against your own floor, and more is not better unless you ask', () => {
  const c = PARTS.find(x => x.id === 'salary'), at = (amount, answer = '30000', more = {}) => c.evaluate({ pay: { amount, ...more } }, answer, {});
  assert.equal(at(30000).fit, 1); assert.equal(at(50000).fit, 1); close(at(27000).fit, 0.5); assert.equal(at(24000).fit, 0); assert.match(at(27000).text, /£27,000 a year, below your £30,000/);
  assert.ok(at(40000, '30000|more').fit > at(31000, '30000|more').fit); close(at(30000, '30000|more').fit, 0.5); assert.equal(at(30000, '£30,000').fit, 1); assert.equal(at(30000, 30000).fit, 1);
  assert.equal(c.evaluate({}, '30000', {}).known, 0); assert.equal(at(18, '30000', { period: 'hour' }).known, 0, 'an hourly rate is not read as a yearly one');
  const wide = at(27000, '30000', { amountMax: 33000 }); close(wide.known, 0.5); assert.equal(c.must({ pay: { amount: 27000, amountMax: 33000 } }, '30000', {}).status, 'unknown'); assert.equal(c.must({ pay: { amount: 27000 } }, '30000', {}).status, 'fail'); assert.equal(c.must({}, '30000', {}).status, 'unknown');
});
test('hours are judged against your own ceiling', () => { const c = PARTS.find(x => x.id === 'hours'); assert.equal(c.evaluate({ hours: 37.5 }, '40', {}).fit, 1); close(c.evaluate({ hours: 45 }, '40', {}).fit, 0.5); assert.equal(c.evaluate({ hours: 60 }, '40', {}).fit, 0); assert.equal(c.evaluate({}, '40', {}).known, 0); assert.equal(c.must({ hours: 41 }, '40', {}).status, 'fail'); });
test('dentistry: length with "either", and study day and practice process unknown until they are stated', () => {
  const by = id => D.ALL_CRITERIA.schemes.find(c => c.id === id), ask = (id, scheme, answer) => { const { known, fit } = by(id).evaluate(scheme, answer, {}); return [known, fit]; };
  assert.deepEqual([['12', 12], ['12', 24], ['24', 24], ['either', 12], ['either', 24]].map(([a, months]) => ask('lengthwish', { months }, a)[1]), [1, 0.5, 1, 1, 1]);
  assert.deepEqual(ask('studyday', {}, ['Friday']), [0, 0]); assert.deepEqual(ask('studyday', { studyDay: 'Friday' }, ['Friday']), [1, 1]); assert.deepEqual(ask('studyday', { studyDay: 'Monday' }, ['Friday']), [1, 0]);
  assert.deepEqual(ask('studyday', { studyDay: 'Thursday, Friday' }, ['Friday']), [0, 0], 'two days, and it does not say which'); assert.deepEqual(ask('studyday', { studyDay: 'Thursday, Friday' }, ['Thursday', 'Friday']), [1, 1]);
  const facts = { year: 2026, studyDay: 'Friday', allocationMethod: 'ranked', src: 'pack' }; assert.deepEqual([ask('studyday', { facts }, ['Friday']), ask('process', { facts }, 'ranked')], [[0, 0], [0, 0]], "last year's pack is never read as this year's fact"); assert.deepEqual([by('studyday').src({ src: 'list', facts }), by('studyday').src({ src: 'list', studyDaySrc: 'new' })], [null, 'new']);
  assert.deepEqual(['studyday', 'process'].map(id => [by(id).held({ facts }), by(id).held({ studyDay: 'Friday', allocationMethod: 'ranked' })]), [[false, true], [false, true]], 'so neither is asked until a scheme gives it');
  assert.deepEqual(ask('process', {}, 'ranked'), [0, 0]); assert.deepEqual(ask('process', { allocationMethod: 'Trainees rank practices; allocated by national ranking' }, 'ranked'), [1, 1]); assert.deepEqual(ask('process', { allocationMethod: 'Fixed post: allocated the stated practice through national selection' }, 'ranked'), [1, 0]);
  for (const vague of ['Allocated by national ranking (fixed small set of posts)', 'Not an allocation list', 'Trainee and trainer choose each other', '', null]) assert.equal(D.practiceProcess(vague), null, vague);
  const prefs = { weights: { length: 3, studyday: 3 }, answers: { length: '12', studyday: ['Friday'] } }, gap = recommend({ id: 's', months: 12 }, D.ALL_CRITERIA.schemes, prefs); assert.deepEqual([gap.range.low, gap.range.high], [0.5, 1]);
});

test('each of the seven areas says what it does now, before any option is looked at', () => {
  const state = (criteria, prefs, ctx) => Object.fromEntries(areas(criteria, prefs, ctx).map(a => [a.id, a.state])), schools = M.CRITERIA.schools, prefs = { weights: { nation: 3, abroad: 3 }, answers: { nation: ['Wales'], abroad: 'yes' }, emphasis: { career: 0 } };
  assert.deepEqual(state(schools, prefs, ctxFor(M)), { geography: 'active', commute: 'no-question', salary: 'not-published', lifestyle: 'not-published', specialty: 'no-question', environment: 'not-set', career: 'off' });
  assert.equal(areas(schools, prefs, ctxFor(M)).find(a => a.id === 'salary').text, M.DIMENSIONS_NOT_PUBLISHED.salary);
  for (const { mod, criteria, items } of everyKind) for (let i = 0; i < 4; i++) { const p = { ...allAnswered(criteria, mod, i), emphasis: { geography: i % 2 } }, real = recommend(items[0], criteria, p, ctxFor(mod)).dimensions; areas(criteria, p, ctxFor(mod)).forEach((a, n) => { assert.equal(a.state === 'active', real[n].state === 'active', a.id); assert.equal(a.state === 'not-published', real[n].state === 'not-published', a.id); }); }
});

/* Speed ---------------------------------------------------------------------------------------------------------- */
const many = n => { const base = cat.medicine.programmes; return Array.from({ length: n }, (_, i) => ({ ...base[i % base.length], id: `p${i}` })); };
test('10,000 programmes are ranked and explained in under 1.5 seconds', () => {
  const list = many(10000), prefs = allAnswered(M.ALL_CRITERIA.programmes, M), started = performance.now(), out = rankAll(list, M.ALL_CRITERIA.programmes, prefs, ctxFor(M)), ms = performance.now() - started; assert.equal(out.length, 10000); assert.ok(ms < 1500, `${ms} ms`);
});
test('trying every small change over 400 programmes takes under a second', () => {
  const started = performance.now(), s = sensitivity(many(400), M.ALL_CRITERIA.programmes, allAnswered(M.ALL_CRITERIA.programmes, M), ctxFor(M)), ms = performance.now() - started; assert.ok(s.changes.length > 20); assert.ok(ms < 1000, `${ms} ms`);
});

test('a mark is changed on its own, and "fine" is not kept because it is what no mark means', () => {
  assert.deepEqual(F.setMark(undefined, 'a', 'want'), ['want:a']); assert.deepEqual(F.setMark(['want:a', 'not:b'], 'a', 'not'), ['not:b', 'not:a']); assert.deepEqual(F.setMark(['want:a', 'not:b'], 'a', 'fine'), ['not:b']); assert.deepEqual(F.setMark(['want:a'], 'a', 'nonsense'), []);
});
test('an amount is saved as a number, and read back into the box', () => {
  assert.equal(F.amountAnswer('30000'), '30000'); assert.equal(F.amountAnswer('30000', true), '30000|more'); for (const bad of ['', '0', '-5', 'x', undefined]) assert.equal(F.amountAnswer(bad, true), '');
  assert.deepEqual(F.readAmount('30000|more'), { value: '30000', more: true }); assert.deepEqual(F.readAmount('37.5'), { value: '37.5', more: false }); assert.deepEqual(F.readAmount(undefined), { value: '', more: false });
});
test('wanting more time in fewer areas is the opposite of wanting a wide mix, gaps included', () => {
  const c = PARTS.find(x => x.id === 'breadth'), item = { parts: [{ tags: ['a-1'] }, { tags: ['a-2'] }, { tags: ['b-1'] }, { tags: [] }] }, range = answer => { const { known, fit } = c.evaluate(item, answer, {}); return [known * fit, known * fit + 1 - known]; };
  const [low, high] = range('broad'), [less, more] = range('deep'); close(low, 0.5); close(high, 0.75); close(less, 1 - high); close(more, 1 - low);
});
