import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armyCost, manCost } from '../src/armycost.js';
import { customUnitsOf } from '../src/custombattle.js';
import { buildBody, normaliseInputs } from '../src/body.js';
import { applyUnitEdit, armOf, armourChoices, kitArmourOf, fedCalories, fedOf, fedRange, manUnitKeyOf, womenOf } from '../src/unitedit.js';

// A Ming side: twelve garrison spearmen and four of another unit beside them.
const units = customUnitsOf('ming');
const spear = units.find((unit) => unit.id === 'ming.garrison.spear') ?? units.find((unit) => unit.army && !unit.mounted);
const other = units.find((unit) => unit.army && unit.id !== spear.id && !unit.mounted);
const side = () => [...Array.from({ length: 12 }, (_, index) => spear.make(index)), ...Array.from({ length: 4 }, (_, index) => other.make(index))];

test('a man\'s unit key is his unit\'s id in the custom battle', () => {
  for (const unit of units.slice(0, 40)) assert.equal(manUnitKeyOf(unit.make(0)), unit.id);
});

test('an edit changes only that unit\'s men; the others are the very same men', () => {
  const men = side();
  const edited = applyUnitEdit(men, spear.id, { fed: 1, women: 0.5 });
  for (let index = 12; index < 16; index += 1) assert.equal(edited[index], men[index]);
  for (let index = 0; index < 12; index += 1) assert.notEqual(edited[index], men[index]);
  // (The list handed in is not changed.)
  assert.equal(men[0].sex, 'male');
});

test('fed moves the cost the right way: a starved unit is cheaper, a well-fed one dearer', () => {
  const men = side();
  const starved = armyCost(applyUnitEdit(men, spear.id, { fed: 0 }));
  const fed = armyCost(applyUnitEdit(men, spear.id, { fed: 1 }));
  assert.ok(starved < armyCost(men) && armyCost(men) < fed, `${starved} < ${armyCost(men)} < ${fed}`);
  const man = applyUnitEdit(men, spear.id, { fed: 0 })[0];
  assert.ok(Math.abs(fedOf(man)) < 0.02, `a starved man reads starved (${fedOf(man)})`);
  assert.ok(fedCalories(men[0], 0) < fedCalories(men[0], 1));
});

test('fed runs past starved and well fed, from starving to fat, and body and cost follow the whole way', () => {
  const [least, most] = fedRange();
  assert.ok(least < 0 && most > 1, `${least}..${most}`);
  const man = side()[0];
  const heightM = normaliseInputs(structuredClone(man)).heightCm / 100;
  let last = null;
  for (const fed of [least, 0, 0.5, 1, most]) {
    const one = applyUnitEdit([man], spear.id, { fed })[0];
    const body = buildBody(one);
    const cost = manCost(one).food;
    if (last) assert.ok(body.massKg > last.weight && cost > last.cost, `fed ${fed}: ${body.massKg} kg, ${cost} oz`);
    last = { weight: body.massKg, cost };
    assert.ok(Math.abs(fedOf(one) - fed) < 0.02, `fed ${fed} reads back ${fedOf(one)}`);
  }
  const bmiOf = (fed) => buildBody(applyUnitEdit([man], spear.id, { fed })[0]).massKg / (heightM * heightM);
  assert.ok(bmiOf(least) < 15 && bmiOf(most) > 30, `BMI ${bmiOf(least)}..${bmiOf(most)}`);
  // (Past the ends, held at them.)
  assert.equal(fedCalories(man, least - 1), fedCalories(man, least));
  assert.equal(fedCalories(man, most + 1), fedCalories(man, most));
});

test('armour: the faction\'s kits come cheapest first, and the best costs the army more', () => {
  const sample = spear.make(0);
  const kits = armourChoices('chinese', sample);
  assert.ok(kits.length > 3);
  for (let index = 1; index < kits.length; index += 1) assert.ok(kits[index].kit >= kits[index - 1].kit);
  const best = kits.at(-1);
  const men = side();
  const dressed = applyUnitEdit(men, spear.id, { armour: { kind: best.kind, key: best.key } });
  assert.deepEqual(kitArmourOf(dressed[0]), { kind: best.kind, key: best.key });
  assert.ok(armyCost(dressed) > armyCost(men));
  assert.ok(manCost(dressed[0]).kit > manCost(men[0]).kit);
});

test('women: that share of the unit, the same men each time, and a bigger share keeps the women of a smaller', () => {
  const men = side();
  const half = applyUnitEdit(men, spear.id, { women: 0.5 });
  assert.equal(womenOf(half.slice(0, 12)), 0.5);
  assert.equal(womenOf(half.slice(12)), 0);
  assert.deepEqual(applyUnitEdit(men, spear.id, { women: 0.5 }).map((man) => man.sex), half.map((man) => man.sex));
  const most = applyUnitEdit(men, spear.id, { women: 0.75 });
  half.forEach((man, index) => { if (man.sex === 'female') assert.equal(most[index].sex, 'female'); });
  assert.equal(womenOf(applyUnitEdit(half, spear.id, { women: 0 }).slice(0, 12)), 0);
  // A woman wears no beard.
  assert.ok(half.filter((man) => man.sex === 'female').every((man) => man.look?.facialHair === undefined || man.look.facialHair === 'none'));
});

test('the same edit applied twice gives the same men', () => {
  const men = side();
  const once = applyUnitEdit(men, spear.id, { fed: 0.3, women: 0.25, armour: kitArmourOf(other.make(0)) });
  const twice = applyUnitEdit(once, spear.id, { fed: 0.3, women: 0.25, armour: kitArmourOf(other.make(0)) });
  assert.deepEqual(twice, once);
});

test('each arm has its icon', () => {
  const style = (key) => ({ style: key });
  assert.equal(armOf(style('longbow')), 'bow');
  assert.equal(armOf(style('matchlock')), 'gun');
  assert.equal(armOf(style('pike')), 'spear');
  assert.equal(armOf(style('katana')), 'blade');
  assert.equal(armOf(style('boxing')), 'glove');
});
