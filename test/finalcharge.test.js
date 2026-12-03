// The last charge (finalcharge.js, command.js giveFinalCharge, battleend.js lastChargeDue) and a people's charge cry
// (audio/chargecry.js): the banzai for a Japanese side, once for its charge and once for its last charge; the last charge's
// fear immunity and its return; the shot running in; the Japanese side giving it of itself once when all but beaten; the
// button once a battle.
import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseInputs, P, PRESETS } from '../src/body.js';
import { advance, createWorld, placeFighter } from '../src/physics.js';
import { thinkAll } from '../src/ai.js';
import { canFinalCharge, giveFinalCharge, giveOrder, standingHold } from '../src/command.js';
import { FINAL_CHARGE, finalChargeMade, finalChargeNerve, finalChargeTradition, sidePeople } from '../src/finalcharge.js';
import { judgeBattle, lastChargeDue } from '../src/battleend.js';
import { CHARGE_CRY, chargeCryOf, chargeCryOfFighter, createChargeCryWatcher } from '../src/audio/chargecry.js';
import { SAMPLE_SETS } from '../src/audio/samples.js';
import { applyAction } from '../src/sim.js';

const kit = (kind) => normaliseInputs({ name: 'x', sex: 'male', heightCm: 168, weightKg: 64, age: 28, style: 'spear', outfit: { kind, design: 0 } });

/** `red` men of one kit against `blue` of another, in two lines `gap` m apart. */
function battle({ red = 'ashigaru', blue = 'mingGarrison', men = 6, gap = 6 } = {}) {
  const world = createWorld([...Array.from({ length: men }, () => ({ inputs: kit(red), corner: 'red' })), ...Array.from({ length: men }, () => ({ inputs: kit(blue), corner: 'blue' }))], { seed: 3, arena: { halfX: 30, halfZ: 20 } });
  for (const corner of ['red', 'blue']) {
    world.fighters.filter((fighter) => fighter.corner === corner).forEach((fighter, index) => placeFighter(fighter, corner === 'red' ? -gap / 2 : gap / 2, index * 1.2 - 3));
  }
  return world;
}
const side = (world, corner) => world.fighters.filter((fighter) => fighter.corner === corner);

test('the charge cry: the banzai for a Japanese side (samurai, ashigaru, the Imperial Army), none for the Ming', () => {
  for (const [lead, answer] of Object.values(CHARGE_CRY.peoples).map((cry) => [cry.lead, cry.answer])) {
    assert.ok(SAMPLE_SETS[lead]?.length && SAMPLE_SETS[answer]?.length, `${lead} and ${answer} are sample sets`);
  }
  const world = battle();
  assert.equal(sidePeople(world, 'red'), 'japanese');
  assert.deepEqual(chargeCryOf(world, 'red'), { lead: 'banzai-solo', answer: 'banzai-group' });
  assert.equal(chargeCryOf(world, 'blue'), null);
  assert.equal(finalChargeTradition(world, 'red'), true);
  assert.equal(finalChargeTradition(world, 'blue'), false);
  for (const kind of ['samurai', 'ashigaru', 'imperialArmy', 'sohei']) assert.ok(chargeCryOfFighter({ body: { inputs: kit(kind) } }), kind);
  assert.equal(chargeCryOfFighter({ body: { inputs: PRESETS.mingMatchlock } }), null);
});

test('the cry is heard once for the side\'s charge and once for its last charge, never again', () => {
  const world = battle({ men: 5 });
  const watcher = createChargeCryWatcher();
  assert.deepEqual(watcher.tick(world, null), []);
  // The Ming charging: no cry of theirs.
  assert.deepEqual(watcher.tick(world, { blue: { charging: true, count: 5, at: [3, 0] } }), []);
  const [cry, more] = watcher.tick(world, { red: { charging: true, count: 5, at: [-3, 0] } });
  assert.equal(more, undefined);
  assert.deepEqual([cry.corner, cry.why, cry.cry.lead, cry.cry.answer], ['red', 'charge', 'banzai-solo', 'banzai-group']);
  assert.equal(cry.answerAt[0], -3, 'the crowd from the middle of the men charging');
  assert.deepEqual(watcher.tick(world, { red: { charging: true, count: 5, at: [-3, 0] } }), [], 'once');
  giveFinalCharge(world, 'red', { auto: true });
  const final = watcher.tick(world, null);
  assert.deepEqual(final.map((each) => each.why), ['final']);
  assert.deepEqual(watcher.tick(world, { red: { charging: true, count: 5, at: [-3, 0] } }), [], 'once');
  // A fresh battle whose first charge is its last: one cry, the last charge's, and no charge cry after it.
  const other = battle({ men: 5 });
  const fresh = createChargeCryWatcher();
  fresh.tick(other, null);
  giveFinalCharge(other, 'red', { auto: true });
  assert.deepEqual(fresh.tick(other, { red: { charging: true, count: 5, at: [-3, 0] } }).map((each) => each.why), ['final']);
  assert.deepEqual(fresh.tick(other, { red: { charging: true, count: 5, at: [-3, 0] } }), []);
});

test('the last charge: no fear for its first seconds, the broken turned back, then fear returns by degrees', () => {
  const world = battle({ men: 6 });
  assert.equal(finalChargeNerve(world, 'red'), 1);
  const runner = side(world, 'red')[0];
  runner.panicked = true;
  runner.fear = 0.95;
  world.time = 5;
  giveFinalCharge(world, 'red', { auto: true });
  assert.equal(finalChargeNerve(world, 'red'), 0);
  assert.equal(finalChargeNerve(world, 'blue'), 1, 'the enemy is not');
  advance(world, 0.5, (current, dt) => thinkAll(current, dt));
  assert.equal(runner.panicked, false, 'turned back');
  assert.equal(runner.fear, 0);
  const at = (seconds) => {
    world.time = 5 + seconds;
    return finalChargeNerve(world, 'red');
  };
  assert.equal(at(FINAL_CHARGE.immune - 0.1), 0);
  const quarter = at(FINAL_CHARGE.immune + FINAL_CHARGE.recover * 0.25);
  const half = at(FINAL_CHARGE.immune + FINAL_CHARGE.recover * 0.5);
  assert.ok(quarter > 0 && quarter < half && half < 1, `${quarter} ${half}`);
  assert.equal(at(FINAL_CHARGE.immune + FINAL_CHARGE.recover), 1);
});

test('the last charge takes the archers in with the rest: the bow let fall, at a run for the enemy', () => {
  const red = Array.from({ length: 6 }, () => ({ inputs: structuredClone(PRESETS.archerYumi), corner: 'red' }));
  const blue = Array.from({ length: 6 }, () => ({ inputs: structuredClone(PRESETS.samurai), corner: 'blue' }));
  const world = createWorld([...red, ...blue], { seed: 4, arena: { halfX: 40, halfZ: 40 } });
  world.fighters.forEach((fighter, index) => placeFighter(fighter, fighter.corner === 'red' ? -16 : 16, (index % 6) * 1.5 - 4));
  // (The samurai stand where they are: the gap closes only by the archers' run.)
  standingHold(world, 'blue');
  const archers = side(world, 'red');
  const gap = () => archers.reduce((sum, fighter) => sum + Math.min(...side(world, 'blue').map((foe) => Math.abs(foe.x[P.pelvis * 3] - fighter.x[P.pelvis * 3]))), 0) / archers.length;
  giveFinalCharge(world, 'red', { auto: true });
  const before = gap();
  advance(world, 4, (current, dt) => thinkAll(current, dt));
  const bows = archers.filter((fighter) => fighter.weapon?.held && fighter.weapon.spec.ranged && !fighter.weapon.spent).length;
  assert.equal(bows, 0, 'no bow still shooting');
  assert.ok(gap() < before - 6, `closed from ${before.toFixed(1)} to ${gap().toFixed(1)} m`);
});

test('a Japanese side all but beaten makes its last charge of itself, once; the Ming do not; nor a side the player commands', () => {
  const world = battle({ men: 8 });
  world.contactAt = 0;
  assert.equal(lastChargeDue(world, 'red'), false, 'not beaten');
  for (const fighter of side(world, 'red').slice(1)) fighter.panicked = true;
  world.time = 1;
  judgeBattle(world);
  assert.equal(finalChargeMade(world, 'red'), true);
  const made = world.finalCharge.red;
  assert.equal(made.auto, true);
  assert.equal(world.commands.red.final, true);
  // Once a battle.
  for (const fighter of side(world, 'red')) fighter.panicked = true;
  world.time = 2;
  judgeBattle(world);
  assert.equal(world.finalCharge.red, made);
  // The Ming in the same straits: no last charge of themselves.
  const ming = battle({ red: 'mingGarrison', men: 8 });
  ming.contactAt = 0;
  for (const fighter of side(ming, 'red').slice(1)) fighter.panicked = true;
  ming.time = 1;
  judgeBattle(ming);
  assert.equal(finalChargeMade(ming, 'red'), false);
  // A Japanese side the man played commands: his call.
  const played = battle({ men: 8 });
  played.contactAt = 0;
  side(played, 'red')[0].player = true;
  for (const fighter of side(played, 'red').slice(1)) fighter.panicked = true;
  played.time = 1;
  judgeBattle(played);
  assert.equal(finalChargeMade(played, 'red'), false);
});

test('the button: the commander orders the last charge once; no order after it is heard', () => {
  const world = battle({ red: 'mingGarrison', men: 6 });
  const general = side(world, 'red')[0];
  general.player = true;
  assert.equal(canFinalCharge(world, general), true, 'any side may');
  const made = applyAction(world, { kind: 'finalCharge', fighter: general.id });
  assert.equal(made.by, general.id);
  assert.equal(made.auto, false);
  assert.equal(canFinalCharge(world, general), false);
  assert.equal(applyAction(world, { kind: 'finalCharge', fighter: general.id }), null, 'once a battle');
  assert.equal(giveOrder(world, general, 'hold'), null, 'past hearing another order');
  assert.equal(world.commands.red.kind, 'charge');
  // Not the enemy's to give for him, nor an ordinary man's in Battle Mode.
  assert.equal(giveFinalCharge(world, 'blue', { by: general }), null);
});
