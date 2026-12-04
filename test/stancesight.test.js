// Level mode, sight by stance (src/levelmode/awareness.js AWARE.sightByStance, sightStanceOf): a stage's own distances for a man running,
// walking, standing still or crawling, in place of the light's range, lengthened in a light (lightAt: a fire's glow, a torch carried near
// him); and a stage with none behaves as before.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from '../src/body.js';
import { slabOf } from '../src/physics/terrain.js';
import { AWARE, lightAt, mindState, sightStanceOf, updateAwareness } from '../src/levelmode/awareness.js';
import { placeOnFloor } from '../src/physics.js';
import { createStageWorld } from '../src/levelmode/stage.js';

const NIGHT = { sightByStance: { run: 14, walk: 10, still: 5, crawl: 2 }, sprintUnseen: false };

/**
 * A flat field, the player at the origin facing +x, one guard at (x, 0) facing `facing`; `aware` the stage's watch settings, always without
 * the chase (on in every stage: seen, he would be 'charge' rather than 'aggro'; here only whether he is seen: nightchase.test.js).
 */
function field(x, facing, aware = null) {
  const section = { id: 'a', name: 'A', bounds: [{ at: [0, 0], size: [200, 200] }], terrain: [slabOf([0, 0], [200, 200], 0, { id: 'floor' })], portals: [], spawns: [{ id: 'g', preset: 'knight', role: 'enemy', tier: 1, post: [x, 0, 0], facing }], items: [], levers: [], gates: [], ladders: [] };
  const stage = { id: 'field', title: 'Field', sea: -8, start: { section: 'a', at: [0, 0, 0], facing: 0 }, sections: [section], aware: { ...(aware ?? {}), chase: false } };
  return createStageWorld(stage, structuredClone(PRESETS.knight), { seed: 7 });
}

const STANCES = {
  still: { velocity: [0, 0], runMode: false, crawling: false },
  walk: { velocity: [1.2, 0], runMode: false, crawling: false },
  run: { velocity: [4, 0], runMode: true, crawling: false },
  crawl: { velocity: [0.4, 0], runMode: false, crawling: true },
};

/** The player held in a stance (no physics stepping: where he stands is where he was put) while the watch looks for `seconds`; the guard's state. */
function watched(world, stance, seconds = 0.6) {
  const me = world.fighters[0];
  const { velocity, runMode, crawling } = STANCES[stance];
  for (let t = 0; t < seconds; t += 0.05) {
    world.time += 0.05;
    me.rootVelocity[0] = velocity[0];
    me.rootVelocity[1] = velocity[1];
    me.runMode = runMode;
    me.crawling = crawling;
    updateAwareness(world);
  }
  return mindState(world, world.fighters.find((fighter) => fighter.spawn?.id === 'g').id);
}

test('stance: crawling (or down) whatever his speed; running in run mode or past 2.2 m/s; still under 0.3 m/s; else walking', () => {
  const me = field(20, 0).fighters[0];
  const as = (velocity, extra = {}) => sightStanceOf({ ...me, rootVelocity: velocity, runMode: false, crawling: false, state: 'up', ...extra });
  assert.equal(as([0, 0]), 'still');
  assert.equal(as([0.2, 0.1]), 'still');
  assert.equal(as([0.6, 0]), 'walk');
  assert.equal(as([2.1, 0]), 'walk', 'a fast walk');
  assert.equal(as([2.3, 0]), 'run');
  assert.equal(as([1.5, 0], { runMode: true }), 'run', 'his run, at a jog');
  assert.equal(as([3, 0], { crawling: true }), 'crawl');
  assert.equal(as([0, 0], { state: 'down' }), 'crawl', 'lying');
});

test('by stance: a guard facing him makes him out at the stage\'s distance for each stance, and not past it', () => {
  // (Each pair: just inside and just outside the distance; the knight's own noise reaches under 5 m walking, under 14 m running.)
  const cases = [['run', 13, 15.5], ['walk', 9, 11], ['still', 4, 6], ['crawl', 1.6, 2.4]];
  for (const [stance, inside, outside] of cases) {
    assert.equal(watched(field(inside, Math.PI, NIGHT), stance), 'aggro', `${stance} at ${inside} m: seen`);
    assert.notEqual(watched(field(outside, Math.PI, NIGHT), stance), 'aggro', `${stance} at ${outside} m: not seen`);
  }
});

test('by stance: from behind only the near sense and hearing, as before', () => {
  assert.equal(watched(field(4, 0, NIGHT), 'still'), 'idle', 'still, 4 m behind him');
  assert.equal(watched(field(2, 0, NIGHT), 'still'), 'aggro', 'still, 2 m behind him: the near sense');
  assert.equal(watched(field(9, 0, NIGHT), 'walk'), 'idle', 'walking 9 m behind him: neither seen nor heard');
});

test('by stance: the stage\'s sprintUnseen false: a sprinter in front of a guard is seen; the default (true) still hides him', () => {
  assert.equal(watched(field(10, Math.PI, NIGHT), 'run', 0.3), 'aggro');
  const sprint = watched(field(10, Math.PI, { sightByStance: NIGHT.sightByStance }), 'run', 0.3);
  assert.notEqual(sprint, 'aggro', 'sprintUnseen as AWARE has it');
});

test('a stage with no watch settings is as before: the light\'s range, the crawl\'s share of it, the sprint unseen', () => {
  const world = field(6, Math.PI);
  assert.equal(world.stage.aware.config.sightByStance, null);
  assert.equal(world.stage.aware.config.sprintUnseen, AWARE.sprintUnseen);
  assert.equal(world.stage.aware.config.radius, AWARE.radius);
  // Still, 6 m ahead (past the night's 5): seen in full light (30 m) all the same; 25 m too; crawling 14 m ahead (half the 30), seen.
  assert.equal(watched(world, 'still'), 'aggro');
  assert.equal(watched(field(25, Math.PI), 'still'), 'aggro');
  assert.equal(watched(field(14, Math.PI), 'crawl'), 'aggro');
  assert.notEqual(watched(field(16, Math.PI), 'crawl'), 'aggro', 'crawling past half the range');
});

/** The field with a fixed light (`lights`) and men besides the guard (`more` spawns). */
function litField(x, { lights = [], more = [] } = {}) {
  const spawns = [{ id: 'g', preset: 'knight', role: 'enemy', tier: 1, post: [x, 0, 0], facing: Math.PI }, ...more];
  const section = { id: 'a', name: 'A', bounds: [{ at: [0, 0], size: [200, 200] }], terrain: [slabOf([0, 0], [200, 200], 0, { id: 'floor' })], portals: [], spawns, items: [], levers: [], gates: [], ladders: [] };
  const stage = { id: 'field', title: 'Field', sea: -8, start: { section: 'a', at: [0, 0, 0], facing: 0 }, sections: [section], lights, aware: { ...NIGHT, chase: false } };
  return createStageWorld(stage, structuredClone(PRESETS.knight), { seed: 7 });
}

test('light: standing still in a burning house\'s glow he is made out at 12 m, past the dark\'s 5; out of it, not', () => {
  const blaze = [{ at: [0, 0.5, 0], kind: 'blaze' }];
  assert.equal(watched(litField(12, { lights: blaze }), 'still'), 'aggro', 'lit: seen');
  assert.notEqual(watched(litField(12), 'still'), 'aggro', 'dark: not');
  // (A smouldering ruin's dull glow lengthens it less: half lit at its heart.)
  const world = litField(12, { lights: [{ at: [0, 0.5, 0], kind: 'smoulder' }] });
  const me = world.fighters[0];
  const lit = lightAt(world, me.x[0], me.x[1], me.x[2]);
  assert.ok(lit > 0 && lit <= AWARE.light.smoulder.strength, `${lit}`);
  assert.equal(lightAt(litField(12, { lights: blaze }), 30, 1, 30), 0, 'out of its reach: dark');
});

test('light: a man carrying a torch lights whoever is near him, wherever he goes (a moving light)', () => {
  // (A torch-bearer, neutral, beside the player; the guard 12 m off watches the player standing still.)
  const bearer = { id: 't', preset: 'unskilled', role: 'civilian', post: [0, 0, 2], facing: 0 };
  const world = litField(12, { more: [bearer] });
  const torch = world.fighters.find((fighter) => fighter.spawn?.id === 't');
  torch.carriesLight = { kind: 'torch' };
  assert.equal(watched(world, 'still'), 'aggro', 'by his torch: seen');
  // Carried off 20 m: the same man in the same place is in the dark again.
  const again = litField(12, { more: [bearer] });
  const off = again.fighters.find((fighter) => fighter.spawn?.id === 't');
  off.carriesLight = { kind: 'torch' };
  placeOnFloor(off, 0, 20, 0, 0);
  assert.notEqual(watched(again, 'still'), 'aggro', 'the torch gone by: not');
  const me = world.fighters[0];
  assert.ok(lightAt(world, me.x[0], me.x[1], me.x[2]) > 0.5);
});
