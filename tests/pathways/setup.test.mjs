import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../pathways/app/core/setup.js';
import { criteriaFor } from '../../pathways/app/core/recommend.js';
import * as M from '../../pathways/app/professions/medicine.js';
import * as D from '../../pathways/app/professions/dentistry.js';

const every = [[M, 'medicine'], [D, 'dentistry']].flatMap(([mod, name]) => Object.keys(mod.KINDS).filter(k => mod.CRITERIA[k].length).map(kind => ({ name: `${name} ${kind}`, criteria: criteriaFor(mod.ALL_CRITERIA[kind], { staging: true }) })));

test('every kind is asked its own questions, all of them, in the order the profession gives', () => {
  assert.equal(every.length, 4);
  for (const { name, criteria } of every) { const steps = S.stepsFor(criteria); assert.deepEqual(steps.filter(s => s.criterion).map(s => s.criterion), criteria.filter(c => !c.ruleOnly), name); assert.deepEqual(steps.filter(s => !s.criterion).map(s => s.id), [S.MUSTS, S.WEIGHTS], name); assert.equal(new Set(steps.map(s => s.id)).size, steps.length, name); }
});
test('a must-have is never asked as a question, and there is no must-have step if there can be none', () => {
  assert.ok(!S.stepsFor(every.find(e => e.name === 'medicine programmes').criteria).some(s => s.id === 'include')); assert.deepEqual(S.stepsFor([{ id: 'x', label: 'X' }]).map(s => s.id), ['x', S.WEIGHTS]);
});
test('an address leads to its step, and one we do not know to the first', () => {
  const steps = S.stepsFor([{ id: 'x', label: 'X' }, { id: 'y', label: 'Y', must() {} }]), at = id => { const { number, of, back, next } = S.stepAt(steps, id); return [number, of, back?.id ?? null, next?.id ?? null]; };
  assert.deepEqual(at(null), [1, 4, null, 'y']); assert.deepEqual(at('gone'), [1, 4, null, 'y']); assert.deepEqual(at(S.MUSTS), [3, 4, 'y', S.WEIGHTS]); assert.deepEqual(at(S.WEIGHTS), [4, 4, S.MUSTS, null]);
});
test('only what has been answered is weighed', () => {
  const c = [{ id: 'one' }, { id: 'many' }, { id: 'gone' }, { id: 'rule', ruleOnly: true }]; assert.deepEqual(S.toWeigh(c, { answers: { one: '5', many: ['a'], rule: 'x' } }).map(x => x.id), ['one', 'many']); assert.deepEqual(S.toWeigh(c, { answers: { one: '', many: [] } }), []); assert.deepEqual(S.toWeigh(c, {}), []);
});
test('the same must-have is not added twice', () => { const a = { id: 'x', value: '1' }, b = { id: 'x', value: '2' }; assert.deepEqual(S.addMust([a, b], { ...a }), [b, a]); assert.deepEqual(S.addMust([], a), [a]); });
test('the set-up has no question of its own', () => {
  for (const f of ['core/setup.js', 'ui/setup.js']) { const text = readFileSync(new URL(`../../pathways/app/${f}`, import.meta.url), 'utf8'); assert.doesNotMatch(text, /medicine|dentistry|\bage\b|gender|visa|personality|chance|likel|probab/i, f); assert.doesNotMatch(text, /<fieldset|<input|type="radio"/, f); }
  assert.match(readFileSync(new URL('../../pathways/app/ui/setup.js', import.meta.url), 'utf8'), /Things an option must have\. An option is never ruled out because a fact is not published\./);
});
