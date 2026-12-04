// Level mode, the chase (src/levelmode/awareness.js AWARE.chase, on for every stage; a stage's `aware.chase: false` turns it off): a guard
// aggro on a man he sees beyond his weapon's reach runs at him in his run mode, paying for it in breath; caught up, he fights, and runs
// again only past a margin (AWARE.chaseMargin); he loses him only when the line is broken and the man is not made out again.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AI, thinkAll } from '../src/ai.js';
import { P, PRESETS } from '../src/body.js';
import { CONTROL } from '../src/control.js';
import { advance, placeOnFloor, reachOf } from '../src/physics.js';
import { slabOf, wallLine } from '../src/physics/terrain.js';
import { AWARE, mindState, updateAwareness } from '../src/levelmode/awareness.js';
import { createStageWorld, stageThink } from '../src/levelmode/stage.js';

const NIGHT = { sightByStance: { run: 14, walk: 10, still: 5, crawl: 2 }, sprintUnseen: false };

/** A flat field, the starved man at the origin facing +x, one samurai `g` at (x, 0) facing `facing`; `aware` the stage's watch; `walls`. */
function field(x, facing, { aware = { ...NIGHT, chase: true }, walls = [] } = {}) {
  const spawns = [{ id: 'g', preset: 'odachi', role: 'enemy', tier: 2, post: [x, 0, 0], facing }];
  const section = { id: 'a', name: 'A', bounds: [{ at: [0, 0], size: [300, 300] }], terrain: [slabOf([0, 0], [300, 300], 0, { id: 'floor' }), ...walls], portals: [], spawns, items: [], levers: [], gates: [], ladders: [] };
  const stage = { id: 'field', title: 'Field', sea: -8, start: { section: 'a', at: [0, 0, 0], facing: 0 }, sections: [section], aware };
  return createStageWorld(stage, structuredClone(PRESETS.starved), { seed: 7 });
}

const guardOf = (world) => world.fighters.find((fighter) => fighter.spawn?.id === 'g');

/** The player held running at [vx, vz] (no physics: he stays where he was put) while the watch steps for `seconds`. */
function hold(world, seconds, velocity = [-4, 0]) {
  const me = world.fighters[0];
  for (let t = 0; t < seconds - 1e-9; t += 0.05) {
    world.time += 0.05;
    me.rootVelocity[0] = velocity[0];
    me.rootVelocity[1] = velocity[1];
    me.runMode = true;
    updateAwareness(world);
  }
}

test('chase: seen running at 10 m, the samurai runs at him in his run mode (his own sprint), on any stage; one that turns it off walks', () => {
  const world = field(10, Math.PI);
  hold(world, 0.6);
  const guard = guardOf(world);
  assert.equal(mindState(world, guard.id), 'charge');
  assert.equal(guard.runMode, true);
  assert.equal(guard.running, true);
  assert.equal(guard.move, 1, 'flat out: the speed is his body\'s (physics/gait.js runSpeed)');
  // (Every stage chases unless it says not: the user's call, 2026-12-04.)
  assert.equal(AWARE.chase, true);
  const unasked = field(10, Math.PI, { aware: NIGHT });
  hold(unasked, 0.6);
  assert.equal(mindState(unasked, guardOf(unasked).id), 'charge');
  const off = field(10, Math.PI, { aware: { ...NIGHT, chase: false } });
  hold(off, 0.6);
  assert.equal(mindState(off, guardOf(off).id), 'aggro', 'turned off: the fight AI\'s walk');
  assert.ok(!guardOf(off).runMode);
});

test('chase: caught up, he runs again only past the margin, not the moment his man is a hand\'s breadth out of his reach', () => {
  const world = field(10, Math.PI);
  hold(world, 0.6);
  const guard = guardOf(world);
  const me = world.fighters[0];
  const into = reachOf(guard) * AI.chargeInto;
  const put = (apart) => {
    placeOnFloor(me, guard.x[P.pelvis * 3] - apart, guard.x[P.pelvis * 3 + 2], 0, 0);
    hold(world, 0.3, [0, 0]);
    return mindState(world, guard.id);
  };
  assert.equal(put(into * 0.8), 'aggro', 'within his reach: the fight');
  // (Out of it, short of the margin: still the fight's walk; past it, the run.)
  assert.equal(put(into * 1.05), 'aggro');
  assert.equal(put(into * (1 + AWARE.chaseMargin) * 0.95), 'aggro');
  assert.equal(put(into * (1 + AWARE.chaseMargin) * 1.1), 'charge');
});

test('chase, the physics: against a man backing away at a walk a spearman is not in and out of his run (once caught up, he fights)', () => {
  const spawns = [{ id: 'g', preset: 'spear', role: 'enemy', tier: 2, post: [9, 0, 0], facing: Math.PI }];
  const section = { id: 'a', name: 'A', bounds: [{ at: [0, 0], size: [300, 300] }], terrain: [slabOf([0, 0], [300, 300], 0, { id: 'floor' })], portals: [], spawns, items: [], levers: [], gates: [], ladders: [] };
  const stage = { id: 'field', title: 'Field', sea: -8, start: { section: 'a', at: [0, 0, 0], facing: 0 }, sections: [section], aware: { ...NIGHT, chase: true } };
  const world = createStageWorld(stage, structuredClone(PRESETS.starved), { seed: 7 });
  const me = world.fighters[0];
  const guard = guardOf(world);
  let backing = false;
  const think = (current, dt) => {
    thinkAll(current, dt, new Set([0]));
    const apart = Math.hypot(me.x[P.pelvis * 3] - guard.x[P.pelvis * 3], me.x[P.pelvis * 3 + 2] - guard.x[P.pelvis * 3 + 2]);
    // (He runs from him until he is near, then backs away at a slow walk, as the reviewer's case: tools in the night's spec.)
    if (apart < reachOf(guard) * 1.3) backing = true;
    me.goTo = [me.x[P.pelvis * 3] - 3, 0, me.x[P.pelvis * 3 + 2]];
    me.move = backing ? 0.35 : 1;
    me.running = !backing;
    me.runMode = !backing;
    me.walking = true;
  };
  for (let t = 0; t < 40 && me.state !== 'out'; t += 0.25) advance(world, 0.25, (current, dt) => stageThink(current, dt, think));
  const flips = world.stage.aware.log.filter((entry) => entry.id === guard.id && ((entry.from === 'charge' && entry.to === 'aggro') || (entry.from === 'aggro' && entry.to === 'charge')));
  // (The first run at him and its end; with no margin there were fourteen, in and out every second or so.)
  assert.ok(flips.length <= 4, `${flips.length} flips: ${flips.map((entry) => `${entry.time}:${entry.to}`).join(' ')}`);
});

test('chase: within his weapon\'s reach the fight AI has him; the run costs breath, and winded he walks', () => {
  const world = field(10, Math.PI);
  hold(world, 0.6);
  const guard = guardOf(world);
  // His breath over a second of the chase: the player's run's cost over his aerobic, less his slowed recovery (none here: no physics).
  const stamina = guard.stamina;
  hold(world, 1);
  const cost = CONTROL.run.staminaPerSecond / guard.body.aerobic;
  assert.ok(Math.abs(stamina - guard.stamina - cost) < cost * 0.1, `paid ${(stamina - guard.stamina).toFixed(4)} for ${cost.toFixed(4)}`);
  guard.stamina = CONTROL.run.windedBelow / 2;
  hold(world, 0.3);
  assert.equal(mindState(world, guard.id), 'aggro', 'winded');
  assert.equal(guard.runMode, false);
  // Rested to the latch's end, he runs again.
  guard.stamina = CONTROL.run.recoveredTo;
  hold(world, 0.3);
  assert.equal(mindState(world, guard.id), 'charge');
  const me = world.fighters[0];
  placeOnFloor(me, guard.x[P.pelvis * 3] - reachOf(guard) * 0.8, guard.x[P.pelvis * 3 + 2], 0, 0);
  hold(world, 0.3);
  assert.equal(mindState(world, guard.id), 'aggro', 'within his reach: the fight');
});

test('chase: the line broken, he runs to where he saw him and looks about; lying still past the crawl\'s sight there, he is passed', () => {
  // A wall at x 4 from z 1.5 to 6, clear of the line between them at the start: the player put behind it (lost), down and still.
  const world = field(10, Math.PI, { walls: [wallLine([4, 1.5], [4, 6], 0.4, 0, 3)] });
  hold(world, 0.6);
  const guard = guardOf(world);
  assert.equal(mindState(world, guard.id), 'charge');
  const me = world.fighters[0];
  placeOnFloor(me, 1, 4.5, 0, 0);
  me.crawling = true;
  hold(world, 0.3, [0, 0]);
  assert.equal(mindState(world, guard.id), 'charge', 'out of sight: on to where he saw him');
  assert.deepEqual([world.stage.aware.minds[guard.id].lastSeen.x, world.stage.aware.minds[guard.id].lastSeen.z], [0, 0]);
  // (Brought to the place: he has run there.)
  placeOnFloor(guard, 0.3, -0.2, 0, Math.PI);
  hold(world, 0.3, [0, 0]);
  assert.equal(mindState(world, guard.id), 'search', 'there, and not made out: he looks about');
  assert.equal(world.stage.aware.minds[guard.id].tracking, false);
});

test('chase, the physics: a starved man running from the nodachi samurai in the open is caught within his reach in seconds', () => {
  const world = field(9, Math.PI);
  const me = world.fighters[0];
  const guard = guardOf(world);
  let caught = null;
  const think = (current, dt) => {
    thinkAll(current, dt, new Set([0]));
    // (The player flat out away from him: his run mode at full throw, as control.js steers it.)
    me.goTo = [me.x[P.pelvis * 3] - 3, 0, me.x[P.pelvis * 3 + 2]];
    me.move = 1;
    me.running = true;
    me.runMode = true;
    me.walking = true;
  };
  for (let t = 0; t < 12 && caught === null; t += 0.25) {
    advance(world, 0.25, (current, dt) => stageThink(current, dt, think));
    const apart = Math.hypot(me.x[P.pelvis * 3] - guard.x[P.pelvis * 3], me.x[P.pelvis * 3 + 2] - guard.x[P.pelvis * 3 + 2]);
    if (apart < reachOf(guard) * 1.3) caught = world.time;
  }
  assert.ok(caught !== null && caught < 10, `caught at ${caught}`);
});
