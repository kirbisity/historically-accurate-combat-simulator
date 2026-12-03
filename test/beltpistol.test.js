import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from '../src/body.js';
import { orderMan } from '../src/cast.js';
import { advance, createWorld, placeFighter, seededRandom } from '../src/physics.js';
import { BELT_PISTOL, WEAPONS, WHEELLOCK_PISTOL } from '../src/weapons.js';
import { atRange } from '../src/physics/ballistics.js';
import { manCost } from '../src/armycost.js';
import { carriedPistol, heavyArmour, pistolChoice, pistolShot } from '../src/physics/beltpistol.js';
import { think } from '../src/ai.js';

const ARENA = { halfX: 40, halfZ: 40 };

function field(men, seed = 3) {
  const world = createWorld(men.map(({ inputs, corner }) => ({ inputs, corner })), { seed, arena: ARENA });
  world.fighters.forEach((fighter, index) => placeFighter(fighter, men[index].at[0], men[index].at[1]));
  return world;
}

const knight = () => ({ ...PRESETS.knight });
const casual = () => ({ ...PRESETS.contender, style: 'dao', outfit: { kind: 'casual', design: 0 } });
const beta = (seed = 1) => orderMan(seededRandom(seed), 'beta', 'warhammer');
const energyAt = (m) => 0.5 * WHEELLOCK_PISTOL.projectile.kg * atRange(WHEELLOCK_PISTOL.projectile, m).speed ** 2;

test('wheellock pistol: a ~15 g ball at 250-350 m/s, one charge, fired once, carried at the belt', () => {
  const spec = WEAPONS.wheellockPistol;
  assert.ok(spec.belt && spec.firesOnce && spec.ranged);
  assert.equal(spec.shot.ammo, 1);
  assert.ok(WHEELLOCK_PISTOL.projectile.velocity >= 250 && WHEELLOCK_PISTOL.projectile.velocity <= 350);
  assert.ok(WHEELLOCK_PISTOL.energy > 600 && WHEELLOCK_PISTOL.energy < 900);
});

test('wheellock pistol: through a knight\'s pistol-proof harness (650 J) at point-blank, not at range', () => {
  assert.ok(energyAt(BELT_PISTOL.fireAt) > 650, 'at its firing distance the ball has more than the harness is proof to');
  assert.ok(energyAt(30) < 650, 'thirty metres off it is turned');
  assert.ok(energyAt(BELT_PISTOL.fireAt) < 900, 'a coat proof to 900 J (the Ming elite) turns it even close');
});

test('wheellock pistol: fired at a plate knight 2.5 m off it wounds through the plate; at 35 m it only dents', () => {
  let near = 0;
  let far = 0;
  let farHits = 0;
  for (let seed = 1; seed <= 12; seed += 1) {
    for (const [distance, count] of [[2.5, (e) => { if (e.harm > 0) near += 1; }], [35, (e) => { farHits += 1; if (e.harm > 0) far += 1; }]]) {
      const world = field([{ inputs: { ...beta(seed), pistol: 'wheellockPistol' }, corner: 'red', at: [0, 0] }, { inputs: knight(), corner: 'blue', at: [distance, 0] }], seed);
      world.rules = { ...world.rules };
      const [me, him] = world.fighters;
      pistolShot(world, me, 'l', 'wheellockPistol', him);
      for (const event of world.events) if (event.kind === 'shot' && event.defender === him.id && event.region !== 'limb') count(event);
    }
  }
  assert.ok(near > 0, 'some balls through the plate at 2.5 m');
  assert.equal(far, 0, `no ball through the trunk or helmet at 35 m (of ${farHits} hits)`);
});

test('belt pistol: carried by the Kirbisity beta and pikeman (and paid for), not by the shot or the epsilon; a man\'s own null takes it off', () => {
  assert.deepEqual(carriedPistol(createWorld([{ inputs: beta(), corner: 'red' }], { seed: 1 }).fighters[0].body.gear), { kind: 'wheellockPistol', left: 1 });
  const pike = orderMan(seededRandom(2), 'pike', 'pike');
  assert.equal(pike.pistol, 'wheellockPistol');
  assert.equal(orderMan(seededRandom(2), 'epsilon', 'spearGun').pistol, undefined);
  assert.equal(orderMan(seededRandom(2), 'shot', 'matchlock').pistol, undefined);
  const without = createWorld([{ inputs: { ...beta(), pistol: null }, corner: 'red' }], { seed: 1 }).fighters[0];
  assert.equal(without.beltPistol, undefined);
  assert.ok(manCost(beta()).kit > manCost({ ...beta(), pistol: null }).kit, 'the pistol costs silver');
});

test('belt pistol: heavily armoured is a plated kit with a ball-holding trunk', () => {
  const world = field([{ inputs: knight(), corner: 'red', at: [0, 0] }, { inputs: casual(), corner: 'blue', at: [5, 0] }, { inputs: { ...PRESETS.swordShield }, corner: 'blue', at: [10, 0] }]);
  const [k, c, brigandine] = world.fighters;
  assert.equal(heavyArmour(k), true);
  assert.equal(heavyArmour(c), false);
  assert.equal(heavyArmour(brigandine), false, 'a Ming brigandine is not plate');
});

/** A beta 4 m from `foe`, thinking for both, until `until` s. */
function closeOn(foe, until = 6, seed = 1) {
  const world = field([{ inputs: { ...beta(seed), pistol: 'wheellockPistol' }, corner: 'red', at: [0, 0] }, { inputs: foe, corner: 'blue', at: [4, 0] }], seed);
  advance(world, until, (current, dt) => current.fighters.forEach((fighter) => think(current, fighter, dt)));
  return world;
}

test('belt pistol: a beta closing on a plate knight draws, fires once within reach, lets it fall and fights on with his hammer', () => {
  let fired = 0;
  for (let seed = 1; seed <= 4 && !fired; seed += 1) {
    const world = closeOn(knight(), 6, seed);
    const me = world.fighters[0];
    const shots = world.events.filter((e) => (e.kind === 'shot' || e.kind === 'misfire') && (e.attacker === 0 || e.fighter === 0));
    if (!shots.length) continue;
    fired += 1;
    assert.equal(shots.length, 1, 'one charge, one shot');
    assert.equal(me.beltPistol.left, 0, 'never reloaded');
    assert.ok(world.debris.some((d) => d.weapon === 'wheellockPistol' && d.owner === 0), 'let fall');
    assert.equal(me.weapon?.kind, 'warhammer', 'his own weapon still in hand');
  }
  assert.ok(fired > 0, 'he fired in one of four tries');
});

test('belt pistol: never drawn on an unarmoured man', () => {
  const world = closeOn(casual(), 6);
  assert.equal(world.events.filter((e) => e.weapon === 'wheellockPistol').length, 0);
  assert.equal(world.fighters[0].beltPistol.left, 1);
  assert.equal(pistolChoice(world, world.fighters[0], world.fighters[1]), false);
});
