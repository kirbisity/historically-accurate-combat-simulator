import { test } from 'node:test';
import assert from 'node:assert/strict';
import { P, PRESETS } from '../src/body.js';
import { AI, thinkAll } from '../src/ai.js';
import { advance, createWorld, placeFighter } from '../src/physics.js';

/** Six men of one side bunched 0.6 m apart, two of the other 12 m off; the median distance (m) from each of the six to his nearest comrade after `seconds`. */
function spreadAfter(seconds) {
  const world = createWorld([
    ...Array.from({ length: 6 }, () => ({ inputs: { ...PRESETS.veteran, style: 'boxing' }, corner: 'red' })),
    ...Array.from({ length: 2 }, () => ({ inputs: { ...PRESETS.veteran, style: 'boxing' }, corner: 'blue' })),
  ], { seed: 3, arena: { halfX: 16, halfZ: 12 } });
  world.fighters.forEach((fighter, index) => {
    if (fighter.corner === 'red') placeFighter(fighter, -6 + (index % 2) * 0.6, (Math.floor(index / 2) - 1) * 0.6);
    else placeFighter(fighter, 6, (index - 6.5) * 2);
  });
  advance(world, seconds, (current, dt) => thinkAll(current, dt));
  const red = world.fighters.filter((fighter) => fighter.corner === 'red');
  const at = (fighter) => [fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2]];
  const nearest = red.map((fighter) => Math.min(...red.filter((mate) => mate !== fighter).map((mate) => Math.hypot(at(fighter)[0] - at(mate)[0], at(fighter)[1] - at(mate)[1])))).sort((a, b) => a - b);
  return (nearest[2] + nearest[3]) / 2;
}

/** spreadAfter with AI.elbowRoom.room set to `room` for the run. */
function spreadWith(room, seconds) {
  const kept = AI.elbowRoom.room;
  AI.elbowRoom.room = room;
  try {
    return spreadAfter(seconds);
  } finally {
    AI.elbowRoom.room = kept;
  }
}

// Room 2.2 m -> 3.3 m (2026-11-30): this band's median after 5 s 1.85 -> 2.61 m; the battles' loose men over their first
// 30 s (tools/surround.js --spacing) Sekigahara 1.80 -> 2.29 m, Rhodes 1.67 -> 2.37, Agincourt 1.84 -> 2.20; after their first
// 12 s, out of the drill's spacing, 1.92 -> 2.48, 1.80 -> 2.69, 2.02 -> 2.63.
test('men out of the ranks spread to their elbow room as they go in, where without it they stay bunched', () => {
  const kept = spreadAfter(5);
  const bunched = spreadWith(0, 5);
  const before = spreadWith(2.2, 5);
  assert.ok(kept > 2.2, `median nearest comrade ${kept.toFixed(2)} m with elbow room`);
  assert.ok(kept > bunched * 1.4, `${kept.toFixed(2)} m against ${bunched.toFixed(2)} m without`);
  assert.ok(kept > before * 1.25, `${kept.toFixed(2)} m against ${before.toFixed(2)} m at the old 2.2 m room`);
});
