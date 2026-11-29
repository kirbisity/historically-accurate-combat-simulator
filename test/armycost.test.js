import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armyCost, ARMY_COST, buyingPower, eraOf, ERA_PRICES, manCost, weaponKind } from '../src/armycost.js';
import { firstDesignOf } from '../src/outfits.js';
import { seededRandom } from '../src/physics.js';
import { WARRIORS } from '../src/roster.js';
import { ARMIES } from '../src/scenarios.js';

const warrior = (key) => structuredClone(WARRIORS.find((each) => each.key === key).inputs);
const rankMan = (army, rank, style) => ARMIES[army].ranks[rank].make(seededRandom(3), style ?? ARMIES[army].ranks[rank].styles[0]);

test('a man\'s cost is his kit, his food and his wage for a season, in silver ounces', () => {
  const cost = manCost(warrior('footSpear'));
  assert.ok(cost.kit > 0 && cost.food > 0 && cost.wage > 0);
  assert.ok(Math.abs(cost.kit + cost.food + cost.wage - cost.total) < 1e-9);
  assert.equal(ARMY_COST.days, 90);
  // An English spearman of 1415: within a factor of two of 30 oz (about £4: his 6 d a day for the season and his kit).
  assert.ok(cost.total > 15 && cost.total < 60, cost.total.toFixed(1));
});

test('a legionary costs less than a mounted knight', () => {
  const legionary = manCost(rankMan('legion', 'legionary')).total;
  const knight = manCost(rankMan('lords', 'knight', 'longsword')).total;
  assert.ok(legionary < knight, `${legionary.toFixed(1)} against ${knight.toFixed(1)}`);
});

test('a starved levy costs less than the same man well fed', () => {
  const starved = warrior('starved');
  const fed = { ...starved, calories: 3600 };
  assert.ok(starved.calories < 2000);
  assert.ok(manCost(starved).food < manCost(fed).food);
  assert.ok(manCost(starved).total < manCost(fed).total);
  assert.equal(manCost(starved).kit, manCost(fed).kit, 'feeding changes only the food');
});

test('plate costs more than mail, mail more than none; a horse adds', () => {
  const man = warrior('footSpear');
  const dressed = (kind, set) => ({ ...man, outfit: { kind, design: set ? firstDesignOf(kind, set) : 0 } });
  const plate = manCost(dressed('knight')).kit;
  const mail = manCost(dressed('footman', 'mail')).kit;
  const none = manCost(dressed('commoner')).kit;
  assert.ok(plate > mail && mail > none, `${plate.toFixed(1)} > ${mail.toFixed(1)} > ${none.toFixed(1)}`);
  const knight = warrior('plate');
  assert.ok(manCost({ ...knight, mounted: true }).kit > manCost(knight).kit, 'his horse');
  assert.ok(manCost({ ...knight, mounted: true }).food > manCost(knight).food, 'its fodder');
});

test('every named fighter and every army rank has a finite cost above nothing', () => {
  for (const each of WARRIORS) {
    const { kit, food, wage, total } = manCost(each.inputs);
    for (const value of [kit, food, wage]) assert.ok(Number.isFinite(value) && value >= 0, `${each.key}: ${value}`);
    assert.ok(Number.isFinite(total) && total > 0, `${each.key}: ${total}`);
  }
  for (const [army, { ranks }] of Object.entries(ARMIES)) {
    for (const [rank, spec] of Object.entries(ranks)) {
      for (const style of spec.styles) {
        const total = manCost(rankMan(army, rank, style)).total;
        assert.ok(Number.isFinite(total) && total > 0, `${army}.${rank}.${style}: ${total}`);
      }
    }
  }
});

test('the ranks of an army cost in their order: a levy least, the best kit most', () => {
  const cost = (army, rank, style) => manCost(rankMan(army, rank, style)).total;
  assert.ok(cost('ming', 'garrison') < cost('ming', 'brigandine'));
  assert.ok(cost('ming', 'brigandine') < cost('ming', 'elite'));
  assert.ok(cost('ming', 'elite') < manCost(warrior('ironManBlade')).total, 'the Iron Man the dearest');
  assert.ok(cost('east', 'ashigaru', 'yari') * 3 < cost('east', 'samurai', 'yari'), 'a samurai several ashigaru');
  assert.ok(cost('commons', 'rebel') < cost('england', 'archer') && cost('england', 'archer') < cost('england', 'manAtArms'));
});

test('each man is costed at his period\'s prices; an army costs its men', () => {
  assert.equal(eraOf(warrior('legionary')), 'ancient');
  assert.equal(eraOf(warrior('hanCrossbow')), 'ancient', 'the Han among the Chinese');
  assert.equal(eraOf(warrior('plate')), 'medieval');
  assert.equal(eraOf(warrior('ashigaruSpear')), 'eastAsia');
  assert.equal(eraOf(warrior('greenStandard')), 'qing', 'the Qing of 1841 among the banners');
  assert.equal(eraOf(warrior('infantry')), 'modern');
  for (const prices of Object.values(ERA_PRICES)) for (const value of [prices.grain, prices.ration, prices.wage, prices.doubling, prices.horse]) assert.ok(value > 0);
  assert.deepEqual(['yari', 'katana', 'longbow', 'crossbow', 'matchlock', 'pilum'].map(weaponKind), ['haft', 'blade', 'bow', 'crossbow', 'gun', 'haft']);
  const men = [warrior('legionary'), warrior('centurion')];
  assert.ok(Math.abs(armyCost(men) - manCost(men[0]).total - manCost(men[1]).total) < 1e-9);
  assert.equal(armyCost([]), 0);
});

test('costs are in silver (PPP): each period\'s ounces counted for the grain they bought, Western Europe c. 1415 the unit', () => {
  assert.equal(buyingPower(warrior('plate')), 1, 'the reference');
  const eastAsia = buyingPower(warrior('ashigaruSpear'));
  assert.ok(eastAsia > 1 && eastAsia < 1.5, `East Asia's ounce a little more: ${eastAsia.toFixed(2)}`);
  assert.ok(buyingPower(warrior('greenStandard')) > buyingPower(warrior('lineInfantry')), 'the Qing\'s ounce bought more than Britain\'s in 1840');
  for (const each of WARRIORS) {
    const cost = manCost(each.inputs);
    assert.ok(Math.abs(cost.total - cost.nominal * buyingPower(each.inputs)) < 1e-9, each.key);
  }
  // A Mcal of grain costs the same in silver (PPP) at any period's prices: the food of the same calories differs only by the ration.
  const perRation = (inputs) => manCost(inputs).food / ERA_PRICES[eraOf(inputs)].ration;
  assert.ok(Math.abs(perRation({ ...warrior('ashigaruSpear'), calories: 3000 }) - perRation({ ...warrior('footSpear'), calories: 3000 })) < 1e-9);
});

test('food is costed delivered: its price times the haul, so feeding a man better moves his cost', () => {
  assert.ok(ARMY_COST.haul >= 2 && ARMY_COST.haul <= 5);
  const man = warrior('footSpear');
  const lean = manCost({ ...man, calories: 2800 });
  const fed = manCost({ ...man, calories: 4300 });
  assert.ok(fed.total / lean.total > 1.08, `${lean.total.toFixed(1)} to ${fed.total.toFixed(1)}`);
});
