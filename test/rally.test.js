// The rallying gesture (spec goal 12): an order given, its giver raises his weapon overhead for about a second, then takes up
// his guard again. Looks only: nobody is thought for here, so the order moves no one and only the gesture is seen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { P, PRESETS } from '../src/body.js';
import { giveFireOrder, giveOrder } from '../src/command.js';
import { CUSTOM_BATTLE, customSetup, settleBattle } from '../src/custombattle.js';
import { advance, createWorld, placeFighter, throwPunch, WORLD } from '../src/physics.js';
import { createSim, simLevel } from '../src/sim.js';

const heightOf = (fighter, index) => fighter.x[index * 3 + 1];
/** How far (m) a hand is over the top of his head (negative: below it). */
const overHead = (fighter, side) => heightOf(fighter, P[`${side}Hand`]) - (heightOf(fighter, P.head) + fighter.radius[P.head]);
const weaponHand = (fighter) => (fighter.weapon?.held ? fighter.weapon.main : 'r');

/** Four men of `preset` against four heavyweights, the first red man the one who gives the orders, the sides well apart; in Battle Mode unless `battleMode` is false. */
function squad(preset, seed = 3, battleMode = true) {
  const entries = [
    ...Array.from({ length: 4 }, () => ({ inputs: structuredClone(PRESETS[preset]), corner: 'red' })),
    ...Array.from({ length: 4 }, () => ({ inputs: structuredClone(PRESETS.heavy), corner: 'blue' })),
  ];
  // (No standards: the first man would bear his side's in his hands in place of his own weapon.)
  const world = createWorld(entries, { seed, arena: { halfX: 40, halfZ: 40 }, rules: { noStandards: true } });
  // (Battle Mode: the gesture is a general's to his army, nowhere else.)
  world.battleMode = battleMode;
  // (Each side's first man its commander, as armGenerals would make him: in Battle Mode only he gives the gesture.)
  if (battleMode) world.commanders = { red: world.fighters[0].id, blue: world.fighters[4].id };
  world.fighters.forEach((fighter, index) => placeFighter(fighter, fighter.corner === 'red' ? -14 : 14, (index % 4) * 2 - 3));
  // (Settled into his guard before anything is asked of him.)
  advance(world, 0.5);
  return { world, general: world.fighters[0] };
}

/** How far over his head his hand is `seconds` from now. */
function watch(world, fighter, side, seconds) {
  advance(world, seconds);
  return { end: overHead(fighter, side) };
}

test('an order given: the weapon hand up over his head within 0.4 s, back down below it by 1.6 s', () => {
  const { world, general } = squad('maceShield');
  assert.ok(general.shield && general.weapon.spec.hands === 'one', 'a mace in one hand, a shield on the other arm');
  const side = weaponHand(general);
  assert.ok(overHead(general, side) < 0, 'at his guard the hand is below his head');
  assert.ok(giveOrder(world, general, 'hold'));
  assert.ok(general.rally && general.rally.until === world.time + WORLD.rally.seconds, 'the gesture set on him for its time');
  const rising = watch(world, general, side, 0.4);
  assert.ok(rising.end > 0, `up over his head by 0.4 s (${rising.end.toFixed(2)} m)`);
  // (The shield kept before him: only the weapon goes up.)
  assert.ok(overHead(general, 'l') < 0, 'the shield hand below his head');
  const after = watch(world, general, side, 1.2);
  assert.ok(after.end < 0, `back below his head by 1.6 s (${after.end.toFixed(2)} m)`);
  assert.equal(general.rally, null, 'the gesture over');
});

test('outside Battle Mode (a Story or Level squad) the order is given but no gesture: his hands stay as they were', () => {
  const { world, general } = squad('maceShield', 3, false);
  const twin = squad('maceShield', 3, false).world;
  assert.ok(giveOrder(world, general, 'hold'), 'the order is given');
  assert.ok(!general.rally, 'no gesture set on him');
  for (let t = 0; t < 1; t += 0.1) {
    advance(world, 0.1);
    advance(twin, 0.1);
  }
  for (const index of [P.rHand, P.lHand]) assert.equal(heightOf(general, index), heightOf(twin.fighters[0], index), 'his hands as a man given no order');
});

test('a two-handed weapon goes up in both hands; Hold fire and Free raise it too', () => {
  const { world, general } = squad('swordSaint');
  assert.ok(general.weapon.twoHanded);
  giveFireOrder(world, general, true);
  advance(world, 0.4);
  for (const side of ['l', 'r']) assert.ok(overHead(general, side) > 0, `${side} hand over his head (${overHead(general, side).toFixed(2)} m)`);
  advance(world, 1.2);
  for (const side of ['l', 'r']) assert.ok(overHead(general, side) < 0, `${side} hand down again`);
  // Free takes the order back, and is an order given all the same.
  giveOrder(world, general, 'free');
  assert.ok(general.rally);
});

test('no gesture for an order refused, nor while he is mid-blow', () => {
  const { world, general } = squad('maceShield');
  // A side with no places of its own drawn up cannot be told to form.
  assert.equal(giveOrder(world, general, 'form'), null);
  assert.ok(!general.rally);
  // The same blow thrown in two worlds alike, one with an order given as it begins: his body goes the same way through it.
  const twin = squad('maceShield').world;
  // (At the empty air before him: nobody near enough to be struck.)
  for (const current of [world, twin]) assert.ok(throwPunch(current, current.fighters[0], 'maceSide', 'body', { at: [general.root[0] + 1, 1.2, general.root[1]] }));
  assert.ok(general.punch, 'striking');
  giveOrder(world, general, 'hold');
  assert.ok(general.rally, 'the order is given');
  const other = twin.fighters[0];
  for (let t = 0; general.punch && t < 2; t += 0.05) {
    advance(world, 0.05);
    advance(twin, 0.05);
    if (general.punch) for (const index of [P.rHand, P.lHand, P.head]) assert.equal(heightOf(general, index), heightOf(other, index), 'no gesture through the blow');
  }
});

test('a rider raises it from the saddle', () => {
  const block = (unit, x) => Array.from({ length: 10 }, (_, index) => ({ unit, at: [x + (index % 2) * (x < 0 ? -1.2 : 1.2), (Math.floor(index / 2) - 2.5) * 1.1] }));
  const red = block('plate', -6);
  red[0] = { unit: 'plate.horse', at: [-13, 0] };
  const battle = settleBattle({ map: 'field', factions: { red: 'knights', blue: 'japanese' }, sides: { red: { men: red }, blue: { men: block('ashigaruSpear', 6) } } });
  const setup = { mode: 'level', scenario: CUSTOM_BATTLE.key, muster: customSetup(battle), seed: 4, place: 'field', general: { corner: 'red', index: 0 }, battleMode: true };
  const level = simLevel(setup);
  const cast = level.cast();
  setup.entries = ['red', 'blue'].flatMap((corner) => cast[corner].map((inputs) => ({ inputs, corner })));
  const world = createSim(setup, level);
  const general = world.fighters[world.commanders.red];
  assert.ok(general.mount, 'on his horse');
  advance(world, 0.5);
  // A man who is not his side's commander gives no gesture (Battle Mode: the order is the general's).
  const soldier = world.fighters.find((fighter) => fighter.corner === 'red' && fighter !== general);
  giveOrder(world, soldier, 'hold');
  assert.ok(!soldier.rally);
  giveOrder(world, general, 'hold');
  advance(world, 0.4);
  const side = weaponHand(general);
  assert.ok(overHead(general, side) > 0, `up from the saddle (${overHead(general, side).toFixed(2)} m)`);
  advance(world, 1.2);
  assert.ok(overHead(general, side) < 0, 'and down again');
});

test('orders 0.5 s apart: the hand stays up between them (no dip), and comes down a second after the last', () => {
  const { world, general } = squad('maceShield');
  const side = weaponHand(general);
  giveOrder(world, general, 'hold');
  advance(world, 0.5);
  assert.ok(overHead(general, side) > 0, 'up by the time the second is given');
  giveOrder(world, general, 'charge');
  assert.equal(general.rally.until, world.time + WORLD.rally.seconds, 'lengthened, not begun again');
  let lowest = Infinity;
  while (world.time < general.rally.until - WORLD.rally.fall) {
    advance(world, 0.05);
    lowest = Math.min(lowest, overHead(general, side));
  }
  assert.ok(lowest > 0, `never below his head between the orders (${lowest.toFixed(2)} m)`);
  advance(world, WORLD.rally.fall + 0.9);
  assert.ok(overHead(general, side) < 0, 'down again');
});

test('an order given while the hand is coming down eases it up again from where it has got to', () => {
  const { world, general } = squad('maceShield');
  giveOrder(world, general, 'hold');
  advance(world, 0.9);
  const falling = general.rally;
  assert.ok(falling && falling.until - world.time < WORLD.rally.fall, 'in its fall');
  const lifted = (falling.until - world.time) / WORLD.rally.fall;
  giveOrder(world, general, 'charge');
  // (Its share now is where it was a moment ago, not zero: the rise is entered part-way.)
  const share = (world.time - general.rally.since) / WORLD.rally.rise;
  assert.ok(Math.abs(share - lifted) < 1e-9 && share > 0, `restarted at ${share.toFixed(2)} of the rise`);
  assert.equal(general.rally.until, world.time + WORLD.rally.seconds);
});
