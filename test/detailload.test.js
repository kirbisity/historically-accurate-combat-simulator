import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DETAIL_LOAD, keepDetailLoad, modelledCost, newDetailLoad, SIM_BUDGET, SIM_COST, simBudgetOf, worldDetailShare } from '../src/detailload.js';
import { fullCircle, TABLE_DUEL } from '../src/tableduel.js';
import { WORLD } from '../src/physics/config.js';

const steps = (load, cost, seconds, budget = SIM_BUDGET.high, step = 1 / 60) => {
  for (let at = 0; at < seconds; at += step) keepDetailLoad(load, cost, step, budget);
  return load.share;
};

test('the circle of men in full shrinks while the modelled cost is over the budget, to the floor and no further', () => {
  const load = newDetailLoad();
  const over = SIM_BUDGET.high.ms * 3;
  assert.equal(steps(load, over, 0.2), 1, 'a moment over is not yet slow');
  assert.ok(steps(load, over, 1.5) < 1);
  assert.equal(steps(load, over, 30), SIM_BUDGET.high.floor);
});

test('it grows back only once the cost has been easy for a while', () => {
  const load = newDetailLoad();
  const budget = SIM_BUDGET.high;
  steps(load, budget.ms * 3, 30);
  // (Between easy and over it stays as it is.)
  assert.equal(steps(load, budget.ms * (1 + DETAIL_LOAD.easyShare) / 2, 30), budget.floor);
  assert.equal(steps(load, budget.ms * DETAIL_LOAD.easyShare / 2, 2), budget.floor);
  assert.equal(steps(load, budget.ms * DETAIL_LOAD.easyShare / 2, 120), 1);
});

test('a phone has less to spend and a smaller least circle than a desk', () => {
  assert.ok(SIM_BUDGET.low.ms < SIM_BUDGET.medium.ms && SIM_BUDGET.medium.ms < SIM_BUDGET.high.ms);
  assert.ok(SIM_BUDGET.low.floor < SIM_BUDGET.medium.floor && SIM_BUDGET.medium.floor < SIM_BUDGET.high.floor);
  assert.equal(simBudgetOf('low'), SIM_BUDGET.low);
  assert.equal(simBudgetOf(undefined), SIM_BUDGET.high, 'a world made with no quality is a desk');
  const cost = SIM_BUDGET.low.ms * 2;
  assert.equal(steps(newDetailLoad(), cost, 30, SIM_BUDGET.low), SIM_BUDGET.low.floor);
  assert.equal(steps(newDetailLoad(), cost, 30, SIM_BUDGET.high), 1, 'what a phone cannot carry a desk can');
});

test('the cost is a sum over what the men and horses are, and reads no clock', () => {
  const none = { full: 0, unseen: 0, coarse: 0, pose: 0, horseFull: 0, horseCoarse: 0 };
  assert.equal(modelledCost(none), SIM_COST.base);
  assert.equal(modelledCost({ ...none, full: 10 }), SIM_COST.base + 10 * SIM_COST.full);
  assert.ok(SIM_COST.full > SIM_COST.unseen && SIM_COST.unseen > SIM_COST.coarse && SIM_COST.coarse > SIM_COST.pose, 'the cheaper the tier, the cheaper the man');
  // The same counts, the same share, whenever they are asked: two worlds stepped alike agree.
  const worlds = [0, 1].map(() => ({ simQuality: 'low', stepLoad: { ...none, full: 40, pose: 60 } }));
  for (let step = 0; step < 600; step += 1) for (const world of worlds) world.detailShare = worldDetailShare(world, 1 / 60);
  assert.equal(worlds[0].detailShare, worlds[1].detailShare);
  assert.equal(worlds[0].detailShare, SIM_BUDGET.low.floor);
});

test("the world's share shrinks the far circle and the reach he watches within, and the men kept besides by its square", () => {
  assert.deepEqual(fullCircle({}), { far: TABLE_DUEL.far, inFull: TABLE_DUEL.inFull, watch: WORLD.tiers.unseen.far });
  assert.deepEqual(fullCircle({ detailShare: 0.5 }), { far: TABLE_DUEL.far / 2, inFull: Math.round(TABLE_DUEL.inFull / 4), watch: WORLD.tiers.unseen.far / 2 });
});
