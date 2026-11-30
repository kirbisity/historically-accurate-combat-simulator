// The view budget (src/viewbudget.js): how often a man is posed by his size on the screen, the beats spread over frames, the
// nearest few given their hair and cloth, and the tables kept by the quality tiers' names with each knob in every tier.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markNearest, nearFacesConfig, poseDue, poseEvery, screenPx, screenScale, VIEW_BUDGET, viewBudgetOf, viewBudgetSwitch } from '../src/viewbudget.js';
import { NEAR_FACES } from '../src/nearfaces.js';
import { TIER_NAMES } from '../src/levelmode/quality.js';

test('a table for each quality tier, each with every knob, each band list ending at 0 px and coarser down the tiers', () => {
  assert.deepEqual(Object.keys(VIEW_BUDGET).sort(), [...TIER_NAMES].sort());
  const knobs = Object.keys(VIEW_BUDGET.high).sort();
  for (const name of TIER_NAMES) {
    const tier = VIEW_BUDGET[name];
    assert.deepEqual(Object.keys(tier).sort(), knobs, name);
    assert.equal(tier.pose.at(-1).px, 0, name);
    for (let band = 1; band < tier.pose.length; band += 1) {
      assert.ok(tier.pose[band].px < tier.pose[band - 1].px, `${name}: bands best first`);
      assert.ok(tier.pose[band].every >= tier.pose[band - 1].every, `${name}: smaller men posed no more often`);
    }
  }
  // A lower tier never poses a man of any size more often than a higher one.
  for (const px of [0, 10, 20, 40, 60, 90, 130, 400]) {
    assert.ok(poseEvery(VIEW_BUDGET.medium, px) >= poseEvery(VIEW_BUDGET.high, px), `medium at ${px}`);
    assert.ok(poseEvery(VIEW_BUDGET.low, px) >= poseEvery(VIEW_BUDGET.medium, px), `low at ${px}`);
  }
  assert.equal(viewBudgetOf('nonsense'), VIEW_BUDGET.high);
});

test('a man filling the screen is posed every frame; one far off a few times a second', () => {
  // The phone held sideways: 390 CSS px tall, a 50-degree lens.
  const scale = screenScale(390, 50);
  const near = screenPx(scale, 1.8, 4);
  const far = screenPx(scale, 1.8, 60);
  assert.ok(near > 150 && far < 15, `${near} ${far}`);
  assert.equal(poseEvery(VIEW_BUDGET.high, near), 1);
  assert.ok(poseEvery(VIEW_BUDGET.high, far) >= 3);
  // Twice as far, half as tall.
  assert.ok(Math.abs(screenPx(scale, 1.8, 10) - 2 * screenPx(scale, 1.8, 20)) < 1e-9);
});

test('the men of a band are posed on their own beats, spread evenly over its frames', () => {
  for (const every of [2, 3, 4, 6]) {
    const counts = new Array(every).fill(0);
    for (let id = 0; id < 120; id += 1) {
      let posed = 0;
      for (let frame = 0; frame < every * 10; frame += 1) {
        if (poseDue(every, frame, id)) {
          posed += 1;
          counts[frame % every] += 1;
        }
      }
      assert.equal(posed, 10, `every ${every}: each man once a beat`);
    }
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 10 * 1, `every ${every}: ${counts}`);
  }
  for (let frame = 0; frame < 5; frame += 1) assert.ok(poseDue(1, frame, 7));
});

test('the nearest few are marked, the order nearest first', () => {
  const men = [9, 3, 14, 1, 6].map((distance, id) => ({ id, distance, soft: null }));
  markNearest(men, men.length, 2);
  assert.deepEqual(men.map((man) => man.distance), [1, 3, 6, 9, 14]);
  assert.deepEqual(men.map((man) => man.soft), [true, true, false, false, false]);
  // Only the first `length` are looked at (the rest of a reused pool is left alone).
  const pool = [{ distance: 5 }, { distance: 2 }, { distance: 1, soft: 'untouched' }];
  markNearest(pool, 2, 1);
  assert.deepEqual(pool.map((man) => man.soft), [true, false, 'untouched']);
});

test('the near faces take the tier\'s cap and build rate, NEAR_FACES itself with the budget off', () => {
  const high = nearFacesConfig('high');
  assert.equal(high.most, NEAR_FACES.most);
  assert.equal(high.every, NEAR_FACES.every);
  const low = nearFacesConfig('low');
  assert.equal(low.most, VIEW_BUDGET.low.faces.most);
  assert.equal(low.promote, NEAR_FACES.promote);
  assert.ok(low.most < high.most && low.every > high.every);
  // (One object per tier: no frame makes one.)
  assert.equal(nearFacesConfig('low'), low);
  viewBudgetSwitch.on = false;
  try {
    assert.equal(nearFacesConfig('low'), NEAR_FACES);
  } finally {
    viewBudgetSwitch.on = true;
  }
});
