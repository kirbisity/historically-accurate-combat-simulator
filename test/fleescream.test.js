// The scream in flight (src/levelmode/awareness.js AWARE.flee, a stage's `fleeScream`): when it starts and stops, the breath between,
// its cost, the noise it makes; the cry director's handling of it (audio/cries.js FLIGHT_SCREAM) and the face's shout (faceexpr.js).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from '../src/body.js';
import { placeOnFloor } from '../src/physics.js';
import { slabOf } from '../src/physics/terrain.js';
import { readSounds } from '../src/audio/log.js';
import { isMapWide } from '../src/audio/ear.js';
import { FLIGHT_SCREAM, createCryDirector, flightScreamSeconds } from '../src/audio/cries.js';
import { AWARE, mindState, startScream, updateAwareness } from '../src/levelmode/awareness.js';
import { createStageWorld } from '../src/levelmode/stage.js';
import { FACE_EXPRESSION, createExpression, situationTargets } from '../src/faceexpr.js';

/** A flat field, the starved man at the origin facing +x, guards as given ([id, x, z, facing]); `fleeScream` the stage's switch. */
function field(guards, { fleeScream = true, sex = 'male' } = {}) {
  const spawns = guards.map(([id, x, z, facing]) => ({ id, preset: 'knight', role: 'enemy', tier: 1, post: [x, 0, z], facing }));
  const section = { id: 'a', name: 'A', bounds: [{ at: [0, 0], size: [300, 300] }], terrain: [slabOf([0, 0], [300, 300], 0, { id: 'floor' })], portals: [], spawns, items: [], levers: [], gates: [], ladders: [] };
  const stage = { id: 'field', title: 'Field', sea: -8, start: { section: 'a', at: [0, 0, 0], facing: 0 }, sections: [section], ...(fleeScream ? { fleeScream } : {}) };
  const world = createStageWorld(stage, { ...structuredClone(PRESETS.starved), sex }, { seed: 7 });
  world.ear = { x: 0, y: 1.6, z: 0, radius: 20 };
  return world;
}

const guardOf = (world, id) => world.fighters.find((fighter) => fighter.spawn?.id === id);

/**
 * The player held at a pace [vx, vz] (m/s; `run` his run mode) while the watch steps for `seconds` (no physics: he stays where he is), `each`
 * called after each step. Returns the scream voices heard.
 */
function hold(world, seconds, { velocity = [-4, 0], run = true, each = null } = {}) {
  const me = world.fighters[0];
  for (let t = 0; t < seconds - 1e-9; t += 0.05) {
    world.time += 0.05;
    me.rootVelocity[0] = velocity[0];
    me.rootVelocity[1] = velocity[1];
    me.runMode = run;
    updateAwareness(world);
    each?.(world);
  }
  return readSounds(world).events.filter((event) => event.type === 'voice' && event.kind === 'flee' && event.who === 0);
}

test('seen, he turns and runs: the scream starts, for his sex\'s take at his pitch; standing, or running at the man, it does not', () => {
  const world = field([['g', 6, 0, Math.PI]]);
  hold(world, 0.3, { velocity: [0, 0], run: false });
  // (Seen: aggro on him, or running at him already, the chase being on in every stage.)
  assert.ok(['aggro', 'charge'].includes(mindState(world, guardOf(world, 'g').id)), 'he is seen');
  assert.equal(world.fighters[0].screaming, null, 'standing: no scream');
  assert.equal(hold(world, 1, { velocity: [4, 0] }).length, 0, 'running at the man: none');
  const voices = hold(world, 0.2);
  assert.equal(voices.length, 1, 'running away: a scream');
  const scream = world.fighters[0].screaming;
  assert.ok(Math.abs(scream.until - scream.at - flightScreamSeconds(world.fighters[0])) < 1e-9);
  assert.ok(Math.abs(flightScreamSeconds(world.fighters[0]) - FLIGHT_SCREAM.seconds.male) < 0.15 * FLIGHT_SCREAM.seconds.male, 'about the male take');
  const her = field([['g', 6, 0, Math.PI]], { sex: 'female' });
  hold(her, 0.3, { velocity: [0, 0], run: false });
  hold(her, 0.2);
  const hers = her.fighters[0].screaming;
  assert.ok(Math.abs(hers.until - hers.at - FLIGHT_SCREAM.seconds.female) < 0.2 * FLIGHT_SCREAM.seconds.female, 'her take');
});

test('a breath between screams; each scream costs breath; a stage without the switch has none', () => {
  const world = field([['g', 6, 0, Math.PI]]);
  hold(world, 0.3, { velocity: [0, 0], run: false });
  const me = world.fighters[0];
  const starts = [];
  let last = null;
  me.stamina = 1;
  hold(world, 20, {
    each: (current) => {
      const scream = current.fighters[0].screaming;
      if (scream && scream !== last) starts.push(scream);
      last = scream;
    },
  });
  assert.ok(starts.length >= 3, `${starts.length} screams in 20 s`);
  for (let index = 1; index < starts.length; index += 1) {
    const gap = starts[index].at - starts[index - 1].until;
    assert.ok(gap >= AWARE.flee.breath[0] - 0.06 && gap <= AWARE.flee.breath[1] + 0.06, `a breath of ${gap.toFixed(2)} s`);
  }
  assert.ok(me.stamina < 1 - 0.5 * AWARE.flee.stamina * 15 / me.body.aerobic, `stamina ${me.stamina.toFixed(3)}`);
  const plain = field([['g', 6, 0, Math.PI]], { fleeScream: false });
  hold(plain, 0.3, { velocity: [0, 0], run: false });
  assert.equal(hold(plain, 5).length, 0);
  assert.equal(plain.fighters[0].screaming, null);
});

test('it stops at once when no man is aggro on him, or when he dies; a scream begun plays out if he only stops running', () => {
  const world = field([['g', 6, 0, Math.PI]]);
  hold(world, 0.3, { velocity: [0, 0], run: false });
  hold(world, 0.2);
  assert.ok(world.fighters[0].screaming);
  hold(world, 1, { velocity: [0, 0], run: false });
  assert.ok(world.fighters[0].screaming, 'stood still: the scream plays out');
  guardOf(world, 'g').state = 'out';
  hold(world, 0.1);
  assert.equal(world.fighters[0].screaming, null, 'the man after him is down');
  assert.equal(hold(world, 2).length, 1, 'and no more');
  const dies = field([['g', 6, 0, Math.PI]]);
  hold(dies, 0.3, { velocity: [0, 0], run: false });
  hold(dies, 0.2);
  dies.fighters[0].state = 'out';
  hold(dies, 0.1);
  assert.equal(dies.fighters[0].screaming, null, 'he is dead');
});

test('the scream is a noise: an unaware man within AWARE.flee.heard goes to look where it was; one beyond it does not', () => {
  assert.ok(AWARE.flee.heard >= 25 && AWARE.flee.heard <= 60, `${AWARE.flee.heard} m`);
  // (Both face away, to +z, and are beyond any shout's reach.)
  const world = field([['g', 6, 0, Math.PI], ['near', 0, 30, -Math.PI / 2], ['far', 0, 60, -Math.PI / 2]]);
  hold(world, 0.3, { velocity: [0, 0], run: false });
  assert.equal(mindState(world, guardOf(world, 'near').id), 'idle');
  hold(world, 0.6);
  assert.equal(mindState(world, guardOf(world, 'near').id), 'search', 'heard at 30 m');
  assert.equal(mindState(world, guardOf(world, 'far').id), 'idle', 'not at 60 m');
  const looked = world.stage.aware.minds[guardOf(world, 'near').id].lastSeen;
  assert.ok(Math.hypot(looked.x, looked.z) < 1, 'he goes to where it came from');
});

test('any man\'s scream is a noise: one a scene starts (the other one running off in the dark) draws the unaware near it, again where he is as he goes', () => {
  // (A civilian off to the east screams; the guards face away from the player, beyond his own noise and any shout's reach.)
  const guards = [['near', 20, 35, -Math.PI / 2], ['far', 20, 70, -Math.PI / 2]];
  const spawns = [...guards.map(([id, x, z, facing]) => ({ id, preset: 'knight', role: 'enemy', tier: 1, post: [x, 0, z], facing })), { id: 'other', preset: 'starved', role: 'civilian', post: [20, 0, 0], facing: 0 }];
  const section = { id: 'a', name: 'A', bounds: [{ at: [0, 0], size: [300, 300] }], terrain: [slabOf([0, 0], [300, 300], 0, { id: 'floor' })], portals: [], spawns, items: [], levers: [], gates: [], ladders: [] };
  const world = createStageWorld({ id: 'field', title: 'Field', sea: -8, start: { section: 'a', at: [0, 0, 0], facing: 0 }, sections: [section] }, structuredClone(PRESETS.starved), { seed: 7 });
  const other = guardOf(world, 'other');
  startScream(world, other);
  hold(world, 0.4, { velocity: [0, 0], run: false });
  assert.equal(mindState(world, guardOf(world, 'near').id), 'search', 'heard at 35 m');
  assert.equal(mindState(world, guardOf(world, 'far').id), 'idle', 'not at 70 m');
  const looked = world.stage.aware.minds[guardOf(world, 'near').id].lastSeen;
  assert.ok(Math.hypot(looked.x - 20, looked.z) < 1, 'he goes to where it came from');
  assert.notEqual(mindState(world, other.id), 'flee', 'his own scream is no fright to him');
  // Carried on to (20, 40) as he screams: heard there a breath later, 30 m from the far one.
  placeOnFloor(other, 20, 40, 0, 0);
  hold(world, AWARE.flee.noiseEvery + 0.3, { velocity: [0, 0], run: false });
  assert.equal(mindState(world, guardOf(world, 'far').id), 'search', 'heard as he goes');
});

test('the cry director: a scream in flight is let through whole and held, at his pitch, heard at any distance and carried map-wide', () => {
  const world = field([]);
  const me = world.fighters[0];
  const director = createCryDirector({ random: () => 0.9 });
  const far = { x: 60, y: 1.6, z: 0 };
  const out = director.tick([{ type: 'voice', kind: 'flee', who: 0, strength: 1, x: 0, y: 1.6, z: 0 }], world.fighters, far, 0);
  const cry = out.find((event) => event.cry?.kind === 'flee');
  assert.ok(cry, 'heard 60 m off');
  assert.equal(cry.cry.held, true);
  assert.ok(Math.abs(cry.cry.seconds - flightScreamSeconds(me)) < 1e-9, 'the length the simulation timed');
  assert.equal(isMapWide(cry), true);
  // Never rationed: a second at once is let through too.
  const again = director.tick([{ type: 'voice', kind: 'flee', who: 0, strength: 1, x: 0, y: 1.6, z: 0 }], world.fighters, far, 0.1);
  assert.ok(again.some((event) => event.cry?.kind === 'flee'));
});

test('the face shouts while he screams, a scream\'s width, and shuts when it is cut short; a scene may start one itself', () => {
  const world = field([]);
  const me = world.fighters[0];
  const face = createExpression(5);
  assert.equal(situationTargets(face, me, world).shout, 0);
  startScream(world, me);
  world.time += 0.5;
  assert.ok(situationTargets(face, me, world).shout >= FACE_EXPRESSION.voice.strength.scream * 0.5);
  me.screaming = null;
  assert.equal(situationTargets(face, me, world).shout, 0);
});

test('a noise is heard across height: the sentry on the river wall\'s run hears a scream on the bank below him and comes down to look', async () => {
  // (The night's third stretch, as the review's case had it, tools in the night's spec: the other one screaming on the bank 6 m from the
  // wall run's bend and below it; the player far off in the market, no factor.)
  const { thinkAll } = await import('../src/ai.js');
  const { createLevelWorld, levelThink } = await import('../src/levelmode/level.js');
  const { levelPreset } = await import('../src/levelmode/presets.js');
  const { heldMen, releaseHeld, updateStage } = await import('../src/levelmode/stage.js');
  const { NIGHT_CAST, PYONGYANG_NIGHT } = await import('../src/levelmode/stages/pyongyang-night.js');
  const { advance } = await import('../src/physics.js');
  const { floorAt } = await import('../src/physics/terrain.js');
  const world = createLevelWorld(PYONGYANG_NIGHT, levelPreset(NIGHT_CAST.father), { seed: PYONGYANG_NIGHT.seed });
  const me = world.fighters[0];
  placeOnFloor(me, 40, 112, floorAt(world.arena.terrain, 40, 112, 2), 0);
  updateStage(world, true);
  const screamer = heldMen(world, 'decoy')[0];
  const at = [16, 178];
  const y = floorAt(world.arena.terrain, at[0], at[1], 2);
  releaseHeld(world, screamer, { at: [at[0], y, at[1]], section: 'river' });
  const sentry = guardOf(world, 'riverrun');
  const height = () => sentry.x[1 * 3 + 1];
  assert.ok(sentry.lift > 2, `the sentry is up on the wall's run, ${sentry.lift?.toFixed(1)} m`);
  let heard = null;
  for (let t = 0; t < 8 && heard === null; t += 1) {
    if (!screamer.screaming || world.time >= screamer.screaming.until) startScream(world, screamer);
    placeOnFloor(screamer, at[0], at[1], y, 0);
    advance(world, 1, (current, dt) => {
      updateStage(current);
      levelThink(current, dt);
      thinkAll(current, dt, new Set([0]));
    });
    if (mindState(world, sentry.id) === 'search') heard = world.time;
  }
  assert.notEqual(heard, null, `the sentry ${height().toFixed(1)} m up stays ${mindState(world, sentry.id)}`);
});
