import test from 'node:test';
import assert from 'node:assert/strict';
import { musteredByPromotion, pyramidCounts, randomArmy } from '../src/randomarmy.js';
import { customLevel, firstBattle, rollSide } from '../src/custombattle.js';
import { ORDER_WOMEN } from '../src/cast.js';

test('the setup screen: Kirbisity\'s mix is locked (musteredByPromotion), its size rolled to the men asked; other factions as they were', () => {
  assert.equal(musteredByPromotion('optimal'), true);
  assert.equal(musteredByPromotion('france'), false);
  const battle = { ...firstBattle(), factions: { red: 'optimal', blue: 'france' }, lead: { corner: 'red', index: 0 } };
  const rolled = rollSide({ ...battle, rollMen: 25 }, 'red');
  assert.equal(rolled.sides.red.men.length, 25);
  assert.equal(rolled.rollMen, undefined, 'the size asked is not kept on the battle');
  assert.ok(customLevel(rolled).cast().red.length === 25);
});

test('about one in five of the order are women, built as the cast builds a woman at the tall end of the range', () => {
  const army = randomArmy('optimal', { men: 200, random: seededRandom(4) });
  const women = army.cast.filter((man) => man.sex === 'female');
  assert.ok(women.length / army.cast.length > 0.14 && women.length / army.cast.length < 0.28, `${women.length} of ${army.cast.length}`);
  assert.ok(women.every((woman) => woman.name.startsWith('Sister ')));
  const share = ORDER_WOMEN.share;
  ORDER_WOMEN.share = 0;
  try {
    assert.equal(randomArmy('optimal', { men: 60, random: seededRandom(4) }).cast.filter((man) => man.sex === 'female').length, 0);
  } finally {
    ORDER_WOMEN.share = share;
  }
});
import { armyCost } from '../src/armycost.js';
import { seededRandom } from '../src/physics.js';
import { ARMIES } from '../src/scenarios.js';

const rankOf = (unit) => unit.split('.')[1];
const countsOf = (army) => army.units.reduce((counts, unit) => ({ ...counts, [rankOf(unit)]: (counts[rankOf(unit)] ?? 0) + 1 }), {});

test('Kirbisity musters by promotion: its tiers in the pyramid\'s shares at any size, the alpha one at least from alphaFrom men', () => {
  const { pyramid } = ARMIES.optimal;
  const total = Object.values(pyramid.shares).reduce((sum, share) => sum + share, 0);
  for (const men of [6, 12, 20, 35, 70]) {
    const army = randomArmy('optimal', { men, random: seededRandom(5) });
    assert.equal(army.cast.length, men, `${men} men`);
    const counts = countsOf(army);
    if (men >= pyramid.alphaFrom) assert.ok(counts[pyramid.top] >= 1, `an alpha in ${men}`);
    for (const [rank, share] of Object.entries(pyramid.shares)) {
      if (rank === pyramid.top) continue;
      assert.ok(Math.abs((counts[rank] ?? 0) - share / total * men) <= 1.5, `${rank} at ${men}: ${counts[rank]} for ${(share / total * men).toFixed(1)}`);
    }
  }
});

test('the pyramid at a budget: within it, near all of it spent, the same shape scaled; the same roll every time', () => {
  for (const budget of [800, 2500, 6000]) {
    const army = randomArmy('optimal', { budget, random: seededRandom(2) });
    const cost = armyCost(army.cast);
    assert.ok(cost <= budget, `${cost} within ${budget}`);
    assert.ok(cost >= budget * 0.9, `${cost} near ${budget}`);
    assert.deepEqual(countsOf(randomArmy('optimal', { budget, random: seededRandom(9) })), countsOf(army), 'the mix is fixed, not rolled');
  }
  const small = countsOf(randomArmy('optimal', { budget: 2500, random: seededRandom(1) }));
  const big = countsOf(randomArmy('optimal', { budget: 5000, random: seededRandom(1) }));
  for (const rank of Object.keys(big)) assert.ok(Math.abs(big[rank] - 2 * (small[rank] ?? 0)) <= 2, `${rank} doubles: ${small[rank]} -> ${big[rank]}`);
});

test('pyramidCounts: rounding goes to the ranks furthest behind; what is left over to the base', () => {
  const pyramid = { shares: { a: 1, b: 2, c: 4 }, alphaFrom: 5, top: 'a', base: 'c' };
  assert.deepEqual(pyramidCounts(pyramid, { men: 7, costOf: () => 1 }), { a: 1, b: 2, c: 4 });
  assert.deepEqual(pyramidCounts(pyramid, { men: 3, costOf: () => 1 }), { a: 0, b: 1, c: 2 });
  const counts = pyramidCounts(pyramid, { budget: 100, costOf: (rank) => ({ a: 30, b: 10, c: 5 })[rank] });
  assert.ok(counts.a * 30 + counts.b * 10 + counts.c * 5 <= 100);
  assert.ok(counts.a * 30 + counts.b * 10 + counts.c * 5 > 95, 'the base fills the rest');
});

test('a pyramid\'s `styles` arms a rank by data: delta all halberds, or pikes in front and halberds behind, at the same counts', () => {
  const pyramid = ARMIES.optimal.pyramid;
  const delta = (army) => army.units.filter((unit) => rankOf(unit) === 'pike').map((unit) => unit.split('.')[2]);
  try {
    const pikes = randomArmy('optimal', { budget: 2500, random: seededRandom(2) });
    assert.ok(delta(pikes).length > 4 && delta(pikes).every((style) => style === 'pike'), 'the rank\'s first style by default');
    ARMIES.optimal.pyramid = { ...pyramid, styles: { pike: { halberd: 1 } } };
    const halberds = randomArmy('optimal', { budget: 2500, random: seededRandom(2) });
    assert.ok(delta(halberds).every((style) => style === 'halberd'));
    assert.deepEqual(countsOf(halberds), countsOf(pikes));
    assert.ok(halberds.cast.filter((man) => man.style === 'halberd').every((man) => man.pod === 'delta'));
    ARMIES.optimal.pyramid = { ...pyramid, styles: { pike: { pike: 6, halberd: 4 } } };
    const mixed = delta(randomArmy('optimal', { budget: 2500, random: seededRandom(2) }));
    assert.equal(mixed.length, delta(pikes).length);
    assert.equal(mixed.filter((style) => style === 'pike').length, Math.round(mixed.length * 0.6));
    assert.equal(mixed.indexOf('halberd'), mixed.lastIndexOf('pike') + 1, 'the pikes first (the front ranks), then the halberds');
  } finally {
    ARMIES.optimal.pyramid = pyramid;
  }
});
