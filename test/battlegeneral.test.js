import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBody, P } from '../src/body.js';
import { armGenerals, BATTLE_GENERAL, demote, guardCount, handOffTarget, isCommander } from '../src/battlegeneral.js';
import { canCommand } from '../src/command.js';
import { CUSTOM_BATTLE, customSetup, settleBattle } from '../src/custombattle.js';
import { placeFighter, seededRandom } from '../src/physics.js';
import { battleOf } from '../src/scenarios.js';
import { createSim, simLevel } from '../src/sim.js';
import { thinkAll } from '../src/ai.js';

const at = (fighter) => [fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2]];
const apart = (a, b) => Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]);
const sideOf = (world, corner) => world.fighters.filter((fighter) => fighter.corner === corner);

/** A custom battle of `count` a side (knights against ashigaru spears), each side in a block of its own, as the setup screen draws one. */
function customWorld(count, { battleMode = true, seed = 4 } = {}) {
  const block = (unit, x) => Array.from({ length: count }, (_, index) => ({ unit, at: [x + (index % 2) * (x < 0 ? -1.2 : 1.2), (Math.floor(index / 2) - count / 4) * 1.1] }));
  const battle = settleBattle({ map: 'field', factions: { red: 'knights', blue: 'japanese' }, sides: { red: { men: block('plate', -6) }, blue: { men: block('ashigaruSpear', 6) } } });
  const muster = customSetup(battle);
  const setup = { mode: 'level', scenario: CUSTOM_BATTLE.key, muster, seed, place: 'field', general: { corner: 'red', index: 0 }, battleMode };
  const level = simLevel(setup);
  const cast = level.cast();
  setup.entries = ['red', 'blue'].flatMap((corner) => cast[corner].map((inputs) => ({ inputs, corner })));
  return createSim(setup, level);
}

/** A set battle's world (scenarios.js), the first red man played, in Battle Mode or not. */
function setBattle(key, { battleMode = true, seed = 2 } = {}) {
  const level = battleOf(key);
  const cast = level.cast(seededRandom(seed));
  const entries = ['red', 'blue'].flatMap((corner) => cast[corner].map((inputs) => ({ inputs, corner })));
  return createSim({ mode: 'level', scenario: key, muster: null, entries, seed, place: level.scene, general: { corner: 'red', index: 0 }, battleMode }, level);
}

test('a general has a guard for every ten men of his side, none under ten', () => {
  assert.deepEqual([5, 9, 10, 19, 20, 30, 35].map(guardCount), [0, 0, 1, 1, 2, 3, 3]);
  assert.deepEqual(BATTLE_GENERAL, { skill: 1.5, strength: 1.1, guardsPer: 10, follow: 2.5, keep: 6, ring: 1.5 });
});

test('a custom battle: each general bumped, his guards added on top of his men, in a ring round him', () => {
  const world = customWorld(20);
  assert.equal(world.battleMode, true);
  const red = sideOf(world, 'red');
  assert.equal(world.commanders.red, red[0].id, 'the man played commands his side');
  assert.equal(world.commanders.blue, world.standards.blue.leader, 'the AI side, its standard leader');
  for (const corner of ['red', 'blue']) {
    const men = sideOf(world, corner);
    assert.equal(men.length, 22, `${corner}: 20 men and 2 guards`);
    const guards = men.filter((fighter) => fighter.guardOf === world.commanders[corner]);
    assert.equal(guards.length, 2, corner);
    const general = world.fighters[world.commanders[corner]];
    for (const guard of guards) {
      assert.ok(apart(guard, general) < BATTLE_GENERAL.ring + 0.6, `${corner}: a guard ${apart(guard, general).toFixed(2)} m from his general`);
      assert.equal(guard.slot ?? null, null, 'no place in the ranks');
      assert.ok(!guard.body.inputs.leads, 'a guard leads nobody');
      assert.notEqual(guard.body.inputs.name, general.body.inputs.name, 'a name of his own');
    }
    assert.equal(new Set(world.fighters.map((fighter) => fighter.id)).size, world.fighters.length);
    assert.ok(world.fighters.every((fighter, index) => fighter.id === index), 'ids are places in the list');
    // The bump: his skill half as much again (at most 1), his muscles a tenth stronger; nobody else's.
    const base = buildBody(general.body.inputs);
    assert.equal(general.body.skill, Math.min(1, base.skill * BATTLE_GENERAL.skill));
    assert.ok(Math.abs(general.body.muscleForce[P.rHand] - base.muscleForce[P.rHand] * BATTLE_GENERAL.strength) < 1e-9);
    const man = men.find((fighter) => fighter !== general && fighter.guardOf === undefined);
    assert.equal(man.body.skill, buildBody(man.body.inputs).skill, 'a man of the ranks as he was');
    for (const guard of guards) assert.equal(guard.body.skill, buildBody(guard.body.inputs).skill, 'a guard unbumped');
  }
  // The world thinks with them in it.
  for (let step = 0; step < 30; step += 1) thinkAll(world, 1 / 60, new Set([world.commanders.red]));
});

test('a set battle: its men unchanged in number, the guards drawn from them', () => {
  const plain = setBattle('agincourt', { battleMode: false });
  const world = setBattle('agincourt');
  for (const corner of ['red', 'blue']) {
    const men = sideOf(world, corner);
    assert.equal(men.length, sideOf(plain, corner).length, `${corner}: no man added`);
    const guards = men.filter((fighter) => fighter.guardOf === world.commanders[corner]);
    assert.equal(guards.length, guardCount(men.length), corner);
    assert.ok(guards.every((guard) => !guard.slot), 'out of the ranks');
    assert.ok(!guards.some((guard) => guard.id === world.standards[corner]?.leader), 'not the standard');
    const formation = world.formations?.[corner];
    if (formation) assert.ok(guards.every((guard) => !formation.members.includes(guard.id)));
  }
});

test('the peasant rising: the lord\'s four have no guards, nothing throws', () => {
  const world = setBattle('rebellion');
  assert.equal(sideOf(world, 'red').length, 4);
  assert.ok(sideOf(world, 'red').every((fighter) => fighter.guardOf === undefined), 'a side under ten: just the lord');
  assert.equal(world.commanders.red, sideOf(world, 'red')[0].id);
  // (The twenty rebels are a side of twenty, and their leader has his two, drawn from them.)
  assert.equal(sideOf(world, 'blue').filter((fighter) => fighter.guardOf !== undefined).length, guardCount(sideOf(world, 'blue').length));
  for (let step = 0; step < 30; step += 1) thinkAll(world, 1 / 60, new Set([world.commanders.red]));
});

test('only the commander commands: the man played once his general is not', () => {
  const world = customWorld(20);
  const general = world.fighters[world.commanders.red];
  assert.ok(isCommander(world, general));
  assert.ok(canCommand(world, general));
  const next = handOffTarget(world, general);
  assert.ok(next && next.corner === 'red' && next !== general, 'the nearest of his side');
  assert.equal(isCommander(world, next), false);
  assert.equal(canCommand(world, next), false, 'an ordinary soldier has no orders');
  demote(world, 'red');
  assert.equal(world.commanders.red, null);
  assert.equal(canCommand(world, general), false);
});

test('the general falls: demoted for good, his guards fight on loose, the man played after him never leads', () => {
  const world = customWorld(20);
  const general = world.fighters[world.commanders.red];
  const guards = sideOf(world, 'red').filter((fighter) => fighter.guardOf === general.id);
  general.player = true;
  thinkAll(world, 1 / 60, new Set([general.id]));
  assert.equal(world.generals.red.id, general.id);
  general.state = 'out';
  const next = handOffTarget(world, general);
  next.player = true;
  general.player = false;
  thinkAll(world, 1 / 60, new Set([next.id]));
  assert.equal(world.commanders.red, null, 'demoted');
  assert.ok(guards.every((guard) => guard.guardOf === null), 'his guards let go');
  assert.notEqual(world.generals.red.id, next.id, 'the side led by an AI successor, not the man played');
  assert.notEqual(world.generals.red.id, general.id);
});

test('a guard keeps by his general: back to him from afar, standing by him with nothing to do', () => {
  const world = customWorld(20);
  const general = world.fighters[world.commanders.red];
  const guard = sideOf(world, 'red').find((fighter) => fighter.guardOf === general.id);
  // Far from him, before anyone is near: he goes back to him.
  placeFighter(guard, general.root[0] - 9, general.root[1]);
  thinkAll(world, 1 / 60, new Set([general.id]));
  assert.equal(guard.move, 1);
  assert.ok(guard.running, 'at a run from past keep');
  assert.ok(guard.goTo && Math.hypot(guard.goTo[0] - at(general)[0], guard.goTo[2] - at(general)[1]) < 0.5, 'to him');
  // By him, nobody near: he stands there, his way back dropped.
  placeFighter(guard, general.root[0] - 1.2, general.root[1] + 0.6);
  thinkAll(world, 1 / 60, new Set([general.id]));
  assert.equal(guard.move, 0);
  assert.equal(guard.goTo, null);
  // A man of the ranks as far off is not called back to him.
  const man = sideOf(world, 'red').find((fighter) => fighter !== general && fighter.guardOf === undefined);
  placeFighter(man, general.root[0] - 9, general.root[1] + 3);
  thinkAll(world, 1 / 60, new Set([general.id]));
  assert.ok(!man.goTo || Math.hypot(man.goTo[0] - at(general)[0], man.goTo[2] - at(general)[1]) > 0.5);
});

test('without Battle Mode: no commanders, no bump, no guards', () => {
  const world = customWorld(20, { battleMode: false });
  assert.equal(world.commanders, undefined);
  assert.equal(world.battleMode, undefined);
  assert.equal(sideOf(world, 'red').length, 20);
  assert.ok(world.fighters.every((fighter) => fighter.guardOf === undefined));
  for (const fighter of world.fighters) assert.equal(fighter.body.skill, buildBody(fighter.body.inputs).skill);
  const plain = setBattle('agincourt', { battleMode: false });
  assert.equal(plain.commanders, undefined);
  assert.ok(isCommander(plain, plain.fighters[0]), 'anyone may command outside Battle Mode');
  // (armGenerals is Battle Mode's alone: called only by createSim with `battleMode`.)
  assert.equal(typeof armGenerals, 'function');
});
