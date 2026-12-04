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
import { setLangNow, tname } from '../src/i18n/words.js';
import { PY_NIGHT_FIRES, pyongyangPlan } from '../src/places/pyongyang.js';
import { PY_SLAUGHTER, PY_SLAUGHTER_SWITCH, pySlaughterSolids } from '../src/places/pyongyang-slaughter.js';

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
  // (Seen, he is run down: the chase, levelmode/awareness.js AWARE.chase.)
  assert.deepEqual(stage.aware, { sightByStance: { run: 14, walk: 10, still: 5, crawl: 2 }, sprintUnseen: false, chase: true });
  assert.equal(stage.fleeScream, true);
  assert.equal(stage.place, 'pyongyang');
  assert.equal(stage.townWeather.name, 'night');
  // (Three stretches, a hiding place between each: the second and the third begin at one.)
  assert.deepEqual(stage.sections.filter((section) => section.rest).map((section) => section.rest.id), ['hide1', 'hide2']);
  // (A civilian's screen: no fighting controls, no run clock, no item row: levelmode/hud.js LEVEL_HUD.parts.)
  assert.deepEqual(stage.hud, { combat: false, timer: false, items: false });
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

test('the night\'s words in Chinese: the hiding places\' button is to hide (躲藏), not the kit\'s animal hide; their names and what is said there', () => {
  const rests = stage.sections.filter((section) => section.rest).map((section) => section.rest);
  setLangNow('zh');
  try {
    for (const rest of rests) {
      assert.equal(tname(rest.label), '躲藏');
      assert.match(tname(rest.name), /[\u4e00-\u9fff]/, rest.name);
    }
    assert.equal(tname('Hide'), '兽皮', 'the kit\'s hide is still a hide');
    assert.match(tname(stage.restText), /[\u4e00-\u9fff]/);
    for (const section of stage.sections.filter((each) => each.id !== 'town')) assert.match(tname(section.name), /[\u4e00-\u9fff]/, section.name);
    assert.match(tname(NIGHT_GOAL.name), /[\u4e00-\u9fff]/);
  } finally {
    setLangNow('en');
  }
  assert.equal(tname(rests[0].label), 'Hide');
});

test('the ruins are cover: their stubs, posts and roof slabs are the stage\'s solids, hiding a man low behind them; the dead are walked through', () => {
  const ruins = pySlaughterSolids(pyongyangPlan(), PY_NIGHT_FIRES);
  assert.ok(ruins.length > 7 * 4, `${ruins.length} solids`);
  const town = stage.sections.find((section) => section.id === 'town').terrain;
  for (const solid of ruins) assert.ok(town.some((each) => each.at[0] === solid.at[0] && each.at[1] === solid.at[1] && each.top === solid.top), 'in the town\'s terrain');
  // A roof slab come down (the highest of the low solids): a line across it at a crawling man's eye is blocked, a standing man's is not.
  const slab = ruins.filter((solid) => solid.size[0] > 2).sort((a, b) => b.top - a.top)[0];
  const [x, z] = slab.at;
  const across = [Math.sin(slab.yaw), Math.cos(slab.yaw)].map((value) => value * 4);
  const from = [x - across[0], z - across[1]];
  const to = [x + across[0], z + across[1]];
  const floor = floorAt(terrain, x, z, 2);
  assert.equal(rayBlocked(terrain, from, to, floor + 0.4, floor + 0.4), true, 'low behind the slab: hidden');
  assert.equal(rayBlocked(terrain, from, to, floor + 1.6, floor + 1.6), false, 'standing: seen over it');
  // (The dead: no solid where any of them lies.)
  for (const one of PY_SLAUGHTER.dead) assert.ok(!ruins.some((solid) => Math.hypot(solid.at[0] - one.at[0], solid.at[1] - one.at[1]) < 0.3), 'a body is no solid');
  // Switched off, the dressing is not drawn and nothing of it stands.
  PY_SLAUGHTER_SWITCH.on = false;
  try {
    assert.deepEqual(pySlaughterSolids(pyongyangPlan(), PY_NIGHT_FIRES), []);
  } finally {
    PY_SLAUGHTER_SWITCH.on = null;
  }
});
