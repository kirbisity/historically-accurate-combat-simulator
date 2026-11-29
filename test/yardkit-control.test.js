// The training yard's things to take (spec goal 17): a bow laid out to be taken (physics.js layWeapon, `offered`) is offered
// whatever is in his hands, and taken by the special button; a harness on its frame (world.kitStands) is put on by it; a lesson
// may offer the wrestle (fighter.offerWrestle) to let the weapon fall.
import test from 'node:test';
import assert from 'node:assert/strict';
import { P, PRESETS } from '../src/body.js';
import { thinkAll } from '../src/ai.js';
import { advance, createWorld, layWeapon, point } from '../src/physics.js';
import { contextAction, directFighter, doAction, newOrders } from '../src/control.js';

const trainee = { ...PRESETS.ronin, style: 'katana', accessories: [] };
const partner = { ...PRESETS.knight, style: 'staff' };

function yard({ distance = 4 } = {}) {
  const world = createWorld([{ inputs: structuredClone(trainee), corner: 'red' }, { inputs: structuredClone(partner), corner: 'blue' }], { seed: 3, distance });
  const orders = newOrders();
  const step = (seconds) => advance(world, seconds, (current, dt) => {
    thinkAll(current, dt, new Set([0, 1]));
    directFighter(current, current.fighters[0], orders, dt);
  });
  return { world, orders, me: world.fighters[0], him: world.fighters[1], step };
}
const feet = (fighter) => point(fighter.x, P.pelvis);

test('a bow laid out to be taken: offered with a katana in hand (a plain loose bow is not), and taken, the katana let fall', () => {
  const plain = yard();
  const at = feet(plain.me);
  layWeapon(plain.world, 'yumi', [at[0] + 0.5, at[2] + 0.3]);
  plain.step(1);
  assert.notEqual(contextAction(plain.world, plain.me), 'pickUp', 'a lesser weapon than the katana is not wanted');

  const lit = yard();
  const here = feet(lit.me);
  const bow = layWeapon(lit.world, 'yumi', [here[0] + 0.5, here[2] + 0.3], { offered: true });
  lit.step(1);
  assert.ok(bow.resting, 'it has settled on the floor');
  assert.equal(contextAction(lit.world, lit.me), 'pickUp');
  assert.ok(doAction(lit.world, lit.me, 'pickUp'));
  lit.step(3);
  assert.ok(lit.me.weapon?.held && lit.me.weapon.spec.bow, 'the bow in his hands');
  assert.ok(lit.world.debris.some((debris) => debris.weapon === 'katana' && !debris.taken), 'the katana on the floor');
  assert.ok(['fire', 'drawSidearm'].includes(contextAction(lit.world, lit.me)), 'the bow\'s actions now');
});

test('a harness on its frame within reach: Put on, once; the event tells the page to dress him', () => {
  const { world, me, step } = yard();
  const at = feet(me);
  world.kitStands = [{ id: 0, x: [at[0] + 6, 0, at[2]], taken: false }];
  step(0.2);
  assert.notEqual(contextAction(world, me), 'putOn', 'too far');
  world.kitStands[0].x = [at[0] + 0.6, 0, at[2]];
  assert.equal(contextAction(world, me), 'putOn');
  assert.ok(doAction(world, me, 'putOn'));
  assert.equal(world.kitStands[0].taken, true);
  assert.ok(world.events.some((event) => event.kind === 'putOn' && event.fighter === me.id));
  assert.notEqual(contextAction(world, me), 'putOn', 'it is on him now');
  assert.equal(doAction(world, me, 'putOn'), false);
});

test('the brawl\'s offer: Wrestle up close when the lesson asks it, and his weapon is let fall for his fists', () => {
  const { world, me, step } = yard({ distance: 1.4 });
  step(0.3);
  me.offerWrestle = true;
  assert.equal(contextAction(world, me), 'wrestle');
  assert.ok(doAction(world, me, 'wrestle'));
  assert.equal(me.weapon?.held ?? false, false, 'his hands empty');
  assert.equal(me.style, 'ringen');
});
