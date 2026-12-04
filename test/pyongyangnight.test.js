// The Last Night's stage (levelmode/stages/pyongyang-night.js): laid on the story's Pyongyang, its rounds walkable on the town's own
// floors, the gap open and the rest of the town's edge shut, the same night every time, and a samurai who sees the civilian kills him.

import test from 'node:test';
import assert from 'node:assert/strict';
import { thinkAll } from '../src/ai.js';
import { P } from '../src/body.js';
import { createLevelWorld, levelThink } from '../src/levelmode/level.js';
import { levelPreset } from '../src/levelmode/presets.js';
import { checkStage, regionContains, updateStage } from '../src/levelmode/stage.js';
import { STAGES } from '../src/levelmode/stages.js';
import { NIGHT_CAST, NIGHT_GAP, NIGHT_GOAL, NIGHT_ROUTE, PYONGYANG_NIGHT } from '../src/levelmode/stages/pyongyang-night.js';
import { advance, placeOnFloor } from '../src/physics.js';
import { createTerrain, floorAt, rayBlocked } from '../src/physics/terrain.js';

const stage = PYONGYANG_NIGHT;
const terrain = createTerrain(stage.sections.flatMap((section) => section.terrain ?? []));
const spawns = stage.sections.flatMap((section) => section.spawns ?? []);
const guards = spawns.filter((spawn) => spawn.role === 'enemy');
const hips = (fighter) => [fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2]];

/**
 * Whether a straight walk from a to b ([x, z], starting on the floor at `y`) is open: no step over half a metre, no wall at the knee or the
 * chest. Null if it is (the floor at its end in `reached.floor`), else where it snags.
 */
const reached = { floor: 0 };
function walkable(a, b, y) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const count = Math.max(1, Math.ceil(length / 0.4));
  let floor = floorAt(terrain, a[0], a[1], y + 0.6);
  for (let k = 1; k <= count; k += 1) {
    const at = [a[0] + ((b[0] - a[0]) * k) / count, a[1] + ((b[1] - a[1]) * k) / count];
    const next = floorAt(terrain, at[0], at[1], floor + 0.6);
    if (!Number.isFinite(next) || Math.abs(next - floor) > 0.5) return { at, from: floor, to: next };
    const was = [a[0] + ((b[0] - a[0]) * (k - 1)) / count, a[1] + ((b[1] - a[1]) * (k - 1)) / count];
    if (rayBlocked(terrain, was, at, floor + 0.5, next + 0.5) || rayBlocked(terrain, was, at, floor + 1.3, next + 1.3)) return { at, blocked: true };
    floor = next;
  }
  reached.floor = floor;
  return null;
}

test('the stage is sound, registered, and has 6 to 8 samurai of the cast walking rounds', () => {
  assert.deepEqual(checkStage(stage), []);
  assert.equal(STAGES.pyongyangNight, stage);
  assert.ok(guards.length >= 6 && guards.length <= 8, `${guards.length} guards`);
  for (const guard of guards) {
    assert.equal(guard.preset, NIGHT_CAST.samurai);
    assert.ok(guard.patrol?.length >= 2, `${guard.id} walks a round`);
  }
  assert.deepEqual(stage.aware, { sightByStance: { run: 14, walk: 10, still: 5, crawl: 2 }, sprintUnseen: false });
  assert.equal(stage.fleeScream, true);
  assert.equal(stage.place, 'pyongyang');
  assert.equal(stage.townWeather.name, 'night');
  // (Three stretches, a hiding place between each: the second and the third begin at one.)
  assert.deepEqual(stage.sections.filter((section) => section.rest).map((section) => section.rest.id), ['hide1', 'hide2']);
});

test('every post stands on the town\'s floor, and every round and the route are walkable on it', () => {
  for (const guard of guards) {
    const [x, y, z] = guard.post;
    assert.ok(Math.abs(floorAt(terrain, x, z, y + 0.6) - y) < 0.3, `${guard.id}'s post at ${guard.post} is on ${floorAt(terrain, x, z, y + 0.6)}`);
    const path = [[x, z], ...guard.patrol];
    let floor = y;
    for (let k = 1; k < path.length; k += 1) {
      const snag = walkable(path[k - 1], path[k], floor);
      assert.equal(snag, null, `${guard.id}: ${path[k - 1]} to ${path[k]}: ${JSON.stringify(snag)}`);
      floor = reached.floor;
    }
  }
  let at = [stage.start.at[0], stage.start.at[2]];
  let floor = stage.start.at[1];
  for (const leg of NIGHT_ROUTE) {
    for (const point of leg.points) {
      const snag = walkable(at, point, floor);
      assert.equal(snag, null, `${leg.name}: ${at} to ${point}: ${JSON.stringify(snag)}`);
      floor = reached.floor;
      at = point;
    }
  }
  assert.ok(regionContains(NIGHT_GOAL.area, ...at), 'the route ends on the far bank');
});

test('the town gives onto the river bank only at the gap', () => {
  const middle = (NIGHT_GAP.x[0] + NIGHT_GAP.x[1]) / 2;
  assert.equal(rayBlocked(terrain, [middle, 122.6], [middle, 135], 1.5, 1.2), false);
  for (const x of [25, 45]) assert.equal(rayBlocked(terrain, [x, 122.6], [x, 135], 1.2, 1.2), true, `shut at x ${x}`);
});

/** The page's step for a stage: the stage keeps up, the level thinks, the fight AI thinks for the rest. */
function thinking(world, dt) {
  updateStage(world);
  levelThink(world, dt);
  thinkAll(world, dt, new Set([0]));
}

test('the same night every time: the rounds walk alike from the stage\'s seed', () => {
  const where = () => {
    const world = createLevelWorld(stage, levelPreset(NIGHT_CAST.father), { seed: stage.seed });
    advance(world, 12, thinking);
    return world.fighters.filter((fighter) => fighter.spawn?.role === 'enemy' && !fighter.dormant).map((fighter) => hips(fighter).map((v) => v.toFixed(3)).join());
  };
  const first = where();
  assert.ok(first.length >= 2, 'the first stretch\'s rounds are awake');
  assert.deepEqual(where(), first);
});

test('a samurai who sees the civilian walking at him comes on and kills him', () => {
  const world = createLevelWorld(stage, levelPreset(NIGHT_CAST.daughter), { seed: stage.seed });
  const me = world.fighters[0];
  const samurai = world.fighters.find((fighter) => fighter.spawn?.id === 'broad');
  // (Put in the broad street before him as he walks his round west, 6 m off: within any of the night's sight ranges.)
  const [sx, sz] = hips(samurai);
  placeOnFloor(me, sx - 6, sz, 0, 0);
  updateStage(world, true);
  let out = null;
  for (let t = 0; t < 90 && out === null; t += 0.5) {
    advance(world, 0.5, thinking);
    if (me.state === 'out') out = world.time;
  }
  assert.notEqual(out, null, 'the civilian is killed within 90 s');
});

test('the moon\'s shafts: every opening is a gap of a yard wall the light passes, the same each time', async () => {
  const { PY_NIGHT, pyGapOpenings, pyongyangPlan } = await import('../src/places/pyongyang.js');
  // (The way to the moon as the place has it: 70 degrees west of south less the town's turn of 25, 16 degrees up.)
  const [turn, up] = [((90 + PY_NIGHT.moon.bearing - 25) * Math.PI) / 180, (PY_NIGHT.moon.elevation * Math.PI) / 180];
  const way = [Math.cos(turn) * Math.cos(up), Math.sin(up), Math.sin(turn) * Math.cos(up)];
  const openings = pyGapOpenings(pyongyangPlan(), way, PY_NIGHT.gapShafts);
  assert.ok(openings.length > 20, `${openings.length} openings`);
  assert.deepEqual(pyGapOpenings(pyongyangPlan(), way, PY_NIGHT.gapShafts), openings);
  for (const { a, b, gain, dust } of openings) {
    // (The light passes the way of a x b: env/particles.js envBuildBeams makes no beam the other way.)
    const cross = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    assert.ok(-(cross[0] * way[0] + cross[1] * way[1] + cross[2] * way[2]) > 0);
    const wide = Math.hypot(a[0], a[2]);
    assert.ok(wide >= PY_NIGHT.gapShafts.least - 1e-6 && wide <= PY_NIGHT.gapShafts.gap[1] + 1e-6, `${wide} m wide`);
    assert.equal(gain, PY_NIGHT.gapShafts.gain);
    assert.equal(dust, 0);
  }
});

test('the hiding places\' markers are low and faint on this stage, and a stage that says nothing keeps the rest\'s own', async () => {
  const { MARKERS, markerLook } = await import('../src/levelmode/markers.js');
  const night = markerLook({ def: PYONGYANG_NIGHT }, 'rest');
  assert.ok(night.lift < 0.3 && night.dim < 1);
  assert.deepEqual(markerLook({ def: {} }, 'rest'), { size: MARKERS.size.rest, lift: MARKERS.lift.rest, dim: 1 });
  assert.deepEqual(markerLook({ def: PYONGYANG_NIGHT }, 'work'), { size: MARKERS.size.work, lift: MARKERS.lift.work, dim: 1 });
});
