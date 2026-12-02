// The near miss (physics/suppression.js): what passes, how close and how many make a man flinch, and what the flinch does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseInputs, P, PRESETS } from '../src/body.js';
import { advance, createWorld, placeFighter, throwPunch } from '../src/physics.js';
import { feelHit, feelNearMiss, feelPasses, flinchShare, MISSILE_HIT, NEAR_MISS, passFalloff, passWeight, steadyUnderFire, VOLLEY_SHOCK, volleyShockLevel, volleyShockShare } from '../src/physics/suppression.js';
import { thinkAll, volleyFear } from '../src/ai.js';
import { arrowHit, firstHit } from '../src/physics/ranged.js';
import { ARROW, ARROW_MOMENTUM } from '../src/weapons.js';
import { WORLD } from '../src/physics/config.js';
import { beatOf, createHitFeel } from '../src/hitfeel.js';
import { FLINTLOCK, GUN, MATCHLOCK } from '../src/weapons.js';

const ARQUEBUSIER = { ...PRESETS.contender, name: 'Hans Brenner', sex: 'male', style: 'matchlock', outfit: { kind: 'footman', design: 1 }, accessories: [] };
const man = (style = 'unskilled') => normaliseInputs({ ...structuredClone(PRESETS.contender), sex: 'male', heightCm: 176, style, outfit: null, accessories: [] });

/** A gunner at x -3 and two men of the other side: one at x 3 on his line, one at `bystander` ([x, z]). */
function field(bystander = [0, 0.5], seed = 1) {
  const world = createWorld([{ inputs: structuredClone(ARQUEBUSIER), corner: 'red' }, { inputs: man(), corner: 'blue' }, { inputs: man('boxing'), corner: 'blue' }], { seed, arena: { halfX: 12, halfZ: 6 } });
  placeFighter(world.fighters[0], -3, 0);
  placeFighter(world.fighters[1], 3, 0);
  placeFighter(world.fighters[2], bystander[0], bystander[1]);
  advance(world, 0.5);
  return world;
}

test('what passes: a ball cracks and weighs most, a subsonic musket ball less, an arrow or a bolt under a fiftieth; the weight falls off to nothing within 1.6 m', () => {
  const ball = passWeight(MATCHLOCK.projectile.velocity, MATCHLOCK.energy);
  const musket = passWeight(FLINTLOCK.projectile.velocity, FLINTLOCK.energy);
  const pistol = passWeight(GUN.projectile.velocity, GUN.energy);
  const arrow = passWeight(55, 100);
  assert.ok(ball > musket && ball > pistol, `${ball} ${musket} ${pistol}`);
  assert.ok(arrow < ball / 50, `an arrow ${arrow}`);
  assert.equal(passFalloff(0.1), 1);
  assert.equal(passFalloff(NEAR_MISS.reach), 0);
  assert.ok(passFalloff(0.6) > passFalloff(1.0) && passFalloff(1.0) > passFalloff(1.4));
});

test('a man near a round\'s path is noted on the way (firstHit), the man it hits is not near-missed, and he flinches for a moment', () => {
  const world = field();
  const [gunner, target, bystander] = world.fighters;
  const from = [-2.5, 1.25, 0];
  const to = [12, 1.25, 0];
  const passing = new Map();
  const hit = firstHit(world, gunner, from, to, passing);
  assert.equal(hit.fighter, target);
  assert.ok(passing.has(bystander.id) && passing.get(bystander.id).miss < 0.7, 'the man beside the line is noted');
  const passed = new Map([...passing].filter(([id]) => id !== target.id).map(([id, pass]) => [id, { ...pass, speed: MATCHLOCK.projectile.velocity, joules: MATCHLOCK.energy }]));
  assert.equal(feelPasses(world, gunner, passed), 1);
  assert.ok(bystander.flinch > NEAR_MISS.least && bystander.flinch <= NEAR_MISS.most, `${bystander.flinch}`);
  const event = world.events.find((entry) => entry.kind === 'nearMiss');
  assert.equal(event.fighter, bystander.id);
  assert.equal(world.events.filter((entry) => entry.kind === 'nearMiss' && entry.fighter === target.id).length, 0);
});

test('a real matchlock shot: the man close beside its line flinches; one 3 m off does not; replayed, the same', () => {
  const shoot = (bystander, seed) => {
    const world = field(bystander, seed);
    world.fighters[0].focus = 1;
    throwPunch(world, world.fighters[0], 'fireLong', 'body');
    advance(world, 2.5);
    return world;
  };
  for (const seed of [1, 2, 3]) {
    const near = shoot([0, 0.45], seed);
    const flinches = near.events.filter((event) => event.kind === 'nearMiss');
    assert.ok(near.events.some((event) => event.kind === 'shot'), 'he fired');
    assert.ok(flinches.some((event) => event.fighter === 2), `seed ${seed}: the man by the line flinched`);
    const again = shoot([0, 0.45], seed).events.filter((event) => event.kind === 'nearMiss');
    assert.deepEqual(again.map((event) => [event.fighter, event.seconds]), flinches.map((event) => [event.fighter, event.seconds]), 'deterministic');
    const far = shoot([0, 3], seed);
    assert.equal(far.events.filter((event) => event.kind === 'nearMiss' && event.fighter === 2).length, 0, 'not 3 m off');
  }
});

test('a single stray ball a metre off does not hold a man long; a volley about his head adds up, with diminishing returns, to no more than NEAR_MISS.most', () => {
  const world = field([0, 4]);
  const fighter = world.fighters[2];
  const weight = passWeight(MATCHLOCK.projectile.velocity, MATCHLOCK.energy);
  feelNearMiss(world, fighter, weight * passFalloff(1.0));
  assert.ok((fighter.flinch ?? 0) <= 0.3, `a stray ball: ${fighter.flinch}`);
  const steps = [];
  for (let ball = 0; ball < 8; ball += 1) {
    feelNearMiss(world, fighter, weight * passFalloff(0.5));
    steps.push(fighter.flinch);
  }
  assert.ok(steps[1] > steps[0] && steps[7] - steps[6] < steps[1] - steps[0], `${steps}`);
  assert.ok(steps[7] <= NEAR_MISS.most);
});

test('a veteran, armour and running in steady a man; a machine does not flinch', () => {
  const world = field([0, 4]);
  const fighter = world.fighters[2];
  const ordinary = steadyUnderFire(world, fighter);
  fighter.body.skill = 0.9;
  assert.ok(steadyUnderFire(world, fighter) < ordinary);
  fighter.running = true;
  fighter.move = 1;
  const running = steadyUnderFire(world, fighter);
  assert.ok(running < steadyUnderFire(world, { ...fighter, running: false }));
  fighter.body.gear.machine = true;
  assert.equal(feelNearMiss(world, fighter, 5), 0);
});

test('flinching: an AI man begins no blow and goes forward far less until it passes; it wears off', () => {
  const walked = (flinch) => {
    const world = field([0, 4]);
    const fighter = world.fighters[2];
    if (flinch) {
      feelNearMiss(world, fighter, 3);
      assert.ok(fighter.flinch > 0.3 && flinchShare(fighter) === 1);
      assert.equal(throwPunch(world, fighter, 'jab', world.fighters[0]), false, 'no blow while he flinches');
    }
    const x = fighter.x[P.pelvis * 3];
    for (let step = 0; step < 5; step += 1) {
      fighter.move = 1;
      advance(world, 0.1);
    }
    const moved = Math.abs(fighter.x[P.pelvis * 3] - x);
    advance(world, 0.5);
    assert.equal(fighter.flinch ?? 0, 0, 'worn off');
    return moved;
  };
  const free = walked(false);
  const held = walked(true);
  assert.ok(held < free * 0.6, `held ${held.toFixed(2)} m, free ${free.toFixed(2)} m`);
});

test('the man played feels a near miss: a jolt (hitfeel beat \'flinch\'), never a hold', () => {
  assert.deepEqual(beatOf({ kind: 'nearMiss', fighter: 4 }, 4), { beat: 'flinch', way: 'flinched' });
  assert.equal(beatOf({ kind: 'nearMiss', fighter: 5 }, 4), null);
  const feel = createHitFeel();
  const felt = feel.hear({ kind: 'nearMiss', fighter: 4, strength: 0.6, normal: [0, 0, 1] }, 4, 10);
  assert.ok(felt && felt.strength > 0);
  assert.equal(feel.pace(10.01), 1, 'no hit-stop');
  const jolt = feel.offset(10.02);
  assert.ok(Math.hypot(...jolt) > 0);
});

test('volley shock: one stray ball shakes a man little, a volley about him much more; an arrow\'s passing next to nothing; it fades by half in VOLLEY_SHOCK.halfLife', () => {
  const world = field([0, 4]);
  const fighter = world.fighters[2];
  const ball = passWeight(MATCHLOCK.projectile.velocity, MATCHLOCK.energy) * passFalloff(0.6);
  feelNearMiss(world, fighter, ball);
  const stray = volleyShockShare(world, fighter);
  assert.ok(stray < 0.15, `one stray ball: ${stray.toFixed(2)}`);
  for (let pass = 0; pass < 3; pass += 1) feelNearMiss(world, fighter, ball);
  const volley = volleyShockShare(world, fighter);
  assert.ok(volley > 3 * stray, `a volley's four: ${volley.toFixed(2)}, one: ${stray.toFixed(2)}`);
  const level = volleyShockLevel(world, fighter);
  world.time += VOLLEY_SHOCK.halfLife;
  assert.ok(Math.abs(volleyShockLevel(world, fighter) - level / 2) < 1e-9);
  const other = field([0, 4]).fighters[2];
  for (let pass = 0; pass < 8; pass += 1) feelNearMiss(world, other, passWeight(55, 100) * passFalloff(0.3));
  assert.ok(volleyShockShare(world, other) < 0.01, `eight arrows by him: ${volleyShockShare(world, other)}`);
});

test('volley shock: a steady veteran is shaken far less than a levy, and fears it the less', () => {
  const world = field([0, 4]);
  const levy = world.fighters[2];
  levy.body.skill = 0.2;
  feelNearMiss(world, levy, 4);
  const veteran = field([0, 4]).fighters[2];
  veteran.body.skill = 0.85;
  veteran.body.gear.courage = 0.5;
  feelNearMiss(world, veteran, 4);
  assert.ok(volleyShockShare(world, veteran) < 0.5 * volleyShockShare(world, levy), `veteran ${volleyShockShare(world, veteran).toFixed(2)}, levy ${volleyShockShare(world, levy).toFixed(2)}`);
  assert.ok(volleyFear(world, veteran) < volleyFear(world, levy));
});

test('volley shock: a comrade hit by a missile beside him shakes him, one far off does not', () => {
  const world = field([0, 1]);
  const [gunner, target, near] = world.fighters;
  world.events.push({ time: world.time, kind: 'arrow', attacker: gunner.id, defender: target.id, point: [3, 1, 0] });
  const far = field([0, 4]);
  far.events.push({ time: far.time, kind: 'arrow', attacker: far.fighters[0].id, defender: far.fighters[1].id, point: [3, 1, 0] });
  advance(world, 0.1, (current, dt) => thinkAll(current, dt));
  advance(far, 0.1, (current, dt) => thinkAll(current, dt));
  assert.ok(volleyShockLevel(world, near) > 0.5 * VOLLEY_SHOCK.hit * (1 - (Math.hypot(3, 1) - VOLLEY_SHOCK.near) / (VOLLEY_SHOCK.within - VOLLEY_SHOCK.near)), `beside: ${volleyShockLevel(world, near)}`);
  assert.equal(volleyShockLevel(far, far.fighters[2]), 0);
  assert.equal(volleyShockLevel(world, target), 0, 'not the man hit himself');
});

test('the hit: a missile that strikes him makes him flinch by the energy it put in, a ball longer than an arrow, one turned off his shield or a hard face less; into his shield or a guarding arm, his guard reels out of line', () => {
  const world = field();
  const [, target, other] = world.fighters;
  const event = () => ({ effects: [] });
  const arrow = feelHit(world, target, { joules: ARROW.joules, momentum: ARROW_MOMENTUM, event: event() });
  target.flinch = 0;
  const ball = feelHit(world, target, { joules: MATCHLOCK.energy, momentum: MATCHLOCK.impulse, event: event() });
  target.flinch = 0;
  const spared = feelHit(world, target, { joules: ARROW.joules, momentum: ARROW_MOMENTUM, spared: true, event: event() });
  assert.ok(arrow > NEAR_MISS.least && ball > arrow && ball <= MISSILE_HIT.most && spared < arrow, `${arrow} ${ball} ${spared}`);
  // His guarding arm: a ball's momentum jars it out of line (a reel: his stroke gone, his guard down as a stagger's).
  const knocked = event();
  feelHit(world, other, { joules: MATCHLOCK.energy, momentum: MATCHLOCK.impulse, guard: 'r', event: knocked });
  assert.ok(other.stagger >= WORLD.deflect.reel[0] && other.stagger <= WORLD.deflect.reel[1] && knocked.effects.some((effect) => effect.startsWith('reels')), `${other.stagger}`);
});

test('the hit: an arrow in his guarding forearm (arrowHit) makes him flinch and jars the arm out of line; a man down feels nothing', () => {
  const world = field();
  const [gunner, target] = world.fighters;
  const point = [(target.x[P.rElbow * 3] + target.x[P.rHand * 3]) / 2, (target.x[P.rElbow * 3 + 1] + target.x[P.rHand * 3 + 1]) / 2, (target.x[P.rElbow * 3 + 2] + target.x[P.rHand * 3 + 2]) / 2];
  arrowHit(world, gunner, { fighter: target, capsule: { key: 'rForearm', a: P.rElbow, b: P.rHand }, point, target: 'body' }, [1, 0, 0]);
  assert.equal(target.state, 'up');
  assert.ok(target.flinch > NEAR_MISS.least, `${target.flinch}`);
  assert.ok(target.stagger >= WORLD.deflect.reel[0], `${target.stagger}`);
  target.flinch = 0;
  target.state = 'out';
  assert.equal(feelHit(world, target, { joules: 1000, momentum: 5 }), 0);
});

test('a side come in worn starts short of breath and recovers slower; a side taken by surprise stands unaware till its moment or till an enemy comes close', () => {
  const make = (formation) => createWorld([{ inputs: man(), corner: 'red' }, { inputs: man(), corner: 'red' }, { inputs: man(), corner: 'blue' }], { seed: 1, arena: { halfX: 30, halfZ: 6 }, formation });
  const fresh = make({});
  const worn = make({ red: { worn: 1 } });
  assert.ok(Math.abs(worn.fighters[0].stamina - fresh.fighters[0].stamina * (1 - WORLD.worn.stamina)) < 1e-9);
  assert.equal(fresh.fighters[0].worn, undefined);
  const surprised = make({ red: { surprised: 10 } });
  const [first, second, foe] = surprised.fighters;
  assert.equal(first.unawareUntil, 0);
  assert.ok(second.unawareUntil > 0 && second.unawareUntil < 10);
  placeFighter(foe, 20, 0);
  placeFighter(second, -20, 0);
  advance(surprised, 0.2, (current, dt) => thinkAll(current, dt));
  assert.equal(first.unawareUntil, undefined, 'his moment is the start: awake');
  assert.ok(second.unawareUntil !== undefined, 'not yet');
  placeFighter(foe, -20 + WORLD.surprise.near / 2, 0);
  advance(surprised, 0.1, (current, dt) => thinkAll(current, dt));
  assert.equal(second.unawareUntil, undefined, 'an enemy close by wakes him');
});
