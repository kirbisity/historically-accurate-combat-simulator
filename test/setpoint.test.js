import { test } from 'node:test';
import assert from 'node:assert/strict';
import { P, PRESETS } from '../src/body.js';
import { thinkAll } from '../src/ai.js';
import { contextAction, doAction } from '../src/control.js';
import { advance, createWorld, perform, placeFighter, point, WORLD } from '../src/physics.js';
import { placeMounted } from '../src/physics/mounted.js';
import { canSetForHorse } from '../src/physics/setpoint.js';
import { WEAPONS } from '../src/weapons.js';

const still = (world, seconds) => advance(world, seconds, () => {});

test('who sets for horse: the pike, the war spear and the yari; not the cutting polearms, the one-handed spear, the lance', () => {
  for (const kind of ['pike', 'longSpear', 'yari']) assert.ok(WEAPONS[kind].setsForHorse, kind);
  for (const kind of ['halberd', 'naginata', 'guandao', 'zhanmadao', 'qinglong', 'spear', 'lance', 'kontos', 'manchuLance', 'dangpa', 'langxian', 'pitchfork', 'stoneSpear', 'trident']) assert.ok(!WEAPONS[kind].setsForHorse, kind);
});

test('the special button sets the pike for horse and stands him up out of it; set, he takes no step and has no dodge', () => {
  const world = createWorld([{ inputs: structuredClone(PRESETS.pike), corner: 'red' }, { inputs: structuredClone(PRESETS.knight), corner: 'blue' }], { seed: 2 });
  const [me] = world.fighters;
  assert.ok(canSetForHorse(me));
  assert.equal(contextAction(world, me), 'brace');
  assert.ok(doAction(world, me, 'brace'));
  assert.equal(contextAction(world, me), 'unbrace', 'the button says Recover now');
  still(world, WORLD.mount.setPoint.into + 0.1);
  assert.ok(me.brace.set, 'set after its moment');
  // The butt on the ground by his rear foot, the point up.
  const butt = point(me.x, P[`${me.weapon.main}Hand`]).map((value, axis) => value - me.weapon.dir[axis] * me.weapon.spec.handle);
  assert.ok(butt[1] < 0.15, `butt ${butt[1].toFixed(2)} m off the ground`);
  assert.ok(me.weapon.dir[1] > 0.15, 'the point raised');
  assert.equal(perform(world, me, 'stepBack'), false, 'no dodge');
  const from = [...me.root];
  me.move = 1;
  me.running = true;
  still(world, 1);
  assert.ok(Math.hypot(me.root[0] - from[0], me.root[1] - from[1]) < 0.15, 'no step taken');
  assert.ok(doAction(world, me, 'unbrace'));
  still(world, WORLD.mount.setPoint.out + 0.1);
  assert.equal(me.brace, undefined, 'out of it');
  assert.equal(me.weapon.spec, WEAPONS.pike, 'the pike gripped as listed again');
});

test('the AI sets its pikes against a horse coming at it, and one rank set is a hedge the horse balks at where the same rank levelled is not', () => {
  const charge = (allowed) => {
    const world = createWorld([{ inputs: { ...structuredClone(PRESETS.cuman), mounted: true, rideWith: 'own' }, corner: 'red' }, ...Array.from({ length: 6 }, () => ({ inputs: structuredClone(PRESETS.pike), corner: 'blue' }))], { seed: 7, arena: { halfX: 40, halfZ: 20 }, formation: {} });
    const rider = world.fighters[0];
    placeMounted(rider, -30, 0, 0);
    const men = world.fighters.slice(1);
    men.forEach((man, index) => {
      placeFighter(man, 0, index - 2.5);
      man.yaw = Math.PI;
    });
    let slowest = Infinity;
    let set = 0;
    for (let t = 0; t < 5; t += 1 / 60) {
      advance(world, 1 / 60, (current, dt) => {
        thinkAll(current, dt);
        for (const man of men) {
          man.move = 0;
          man.strafe = 0;
          man.running = false;
          if (!allowed) man.brace = undefined;
        }
        rider.mount.goal = { heading: 0, speed: rider.mount.paces.gallop };
        rider.mount.goalAt = current.time + 1;
        rider.cooldown = 1;
      });
      const off = Math.min(...men.map((man) => man.root[0])) - rider.mount.at[0];
      if (off < 12 && off > 3) slowest = Math.min(slowest, rider.mount.speed);
      set = Math.max(set, men.filter((man) => man.brace?.set).length);
    }
    return { slowest, set, paces: rider.mount.paces };
  };
  const braced = charge(true);
  const levelled = charge(false);
  assert.ok(braced.set >= 4, `${braced.set} set`);
  assert.ok(braced.slowest <= braced.paces.canter + 0.5, `set rank: down to ${braced.slowest.toFixed(1)} m/s`);
  assert.ok(levelled.slowest > levelled.paces.canter + 2, `levelled rank: down to ${levelled.slowest.toFixed(1)} m/s`);
});
