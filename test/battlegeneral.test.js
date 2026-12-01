import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kitLevel, KIT_LEVEL_SLACK } from '../src/armycost.js';
import { buildBody, P } from '../src/body.js';
import { armedFor, armGenerals, BATTLE_GENERAL, demote, guardCount, guardSlot, handOffTarget, isCommander } from '../src/battlegeneral.js';
import { canCommand, giveOrder, ordersBarred } from '../src/command.js';
import { newOrders } from '../src/control.js';
import { CUSTOM_BATTLE, customSetup, settleBattle } from '../src/custombattle.js';
import { knockOut, placeFighter, seededRandom } from '../src/physics.js';
import { placeMounted } from '../src/physics/mounted.js';
import { battleOf } from '../src/scenarios.js';
import { applyAction, createRecorder, createSim, newCommand, replayRecording, simLevel, stepSim, worldHash } from '../src/sim.js';
import { thinkAll } from '../src/ai.js';

const at = (fighter) => [fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2]];
const apart = (a, b) => Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]);
const sideOf = (world, corner) => world.fighters.filter((fighter) => fighter.corner === corner);

/**
 * A custom battle's setup, `count` a side (knights against ashigaru spears), each side in a block of its own, as the setup
 * screen draws one; the red general (the first red man, played) on horse, behind his block, if `mounted`.
 */
function customBattle(count, { battleMode = true, seed = 4, mounted = false } = {}) {
  const block = (unit, x) => Array.from({ length: count }, (_, index) => ({ unit, at: [x + (index % 2) * (x < 0 ? -1.2 : 1.2), (Math.floor(index / 2) - count / 4) * 1.1] }));
  const red = block('plate', -6);
  if (mounted) red[0] = { unit: 'plate.horse', at: [-13, 0] };
  const battle = settleBattle({ map: 'field', factions: { red: 'knights', blue: 'japanese' }, sides: { red: { men: red }, blue: { men: block('ashigaruSpear', 6) } } });
  const muster = customSetup(battle);
  const setup = { mode: 'level', scenario: CUSTOM_BATTLE.key, muster, seed, place: 'field', general: { corner: 'red', index: 0 }, battleMode };
  const level = simLevel(setup);
  const cast = level.cast();
  setup.entries = ['red', 'blue'].flatMap((corner) => cast[corner].map((inputs) => ({ inputs, corner })));
  return { setup, level };
}

/** That custom battle's world. */
function customWorld(count, options = {}) {
  const { setup, level } = customBattle(count, options);
  return createSim(setup, level);
}

/** A man stood at (x, z), on foot or on his horse. */
const standAt = (fighter, x, z) => (fighter.mount ? placeMounted(fighter, x, z, fighter.yaw) : placeFighter(fighter, x, z));
/** Where a man is on the floor: his horse's place if he rides. */
const ground = (fighter) => (fighter.mount ? fighter.mount.at : at(fighter));
/** A guard's own place round his general (guardSlot). */
const slotOf = (general, guard) => guardSlot(ground(general), general.mount ? general.mount.yaw : general.yaw, guard.guardIndex, guard.guardRing);
/** Whether a guard's way (goTo) is to his own place round his general. */
const toHisPlace = (general, guard) => Boolean(guard.goTo) && Math.hypot(guard.goTo[0] - slotOf(general, guard)[0], guard.goTo[2] - slotOf(general, guard)[1]) < 0.5;
/** The red general of a custom battle and his first guard. */
function generalAndGuard(world) {
  const general = world.fighters[world.commanders.red];
  return { general, guard: sideOf(world, 'red').find((fighter) => fighter.guardOf === general.id) };
}

/** A set battle's world (scenarios.js), the first red man played, in Battle Mode or not. */
function setBattle(key, { battleMode = true, seed = 2 } = {}) {
  const level = battleOf(key);
  const cast = level.cast(seededRandom(seed));
  const entries = ['red', 'blue'].flatMap((corner) => cast[corner].map((inputs) => ({ inputs, corner })));
  return createSim({ mode: 'level', scenario: key, muster: null, entries, seed, place: level.scene, general: { corner: 'red', index: 0 }, battleMode }, level);
}

test('a general has a guard at ten men, one more each time his side doubles, five at most', () => {
  assert.deepEqual([5, 9, 10, 19, 20, 30, 35, 39, 40, 79, 80, 159, 160, 500, 5000].map(guardCount), [0, 0, 1, 1, 2, 2, 2, 2, 3, 3, 4, 4, 5, 5, 5]);
  assert.equal(BATTLE_GENERAL.guardsMost, 5);
});

test('each guard has his own place round his general, a ring apart from the others and from him, the front left open', () => {
  const places = Array.from({ length: 5 }, (_, index) => guardSlot([0, 0], 0, index, 2));
  for (let a = 0; a < places.length; a += 1) {
    assert.ok(Math.abs(Math.hypot(...places[a]) - 2) < 1e-9, 'on the ring');
    // (Facing yaw 0 is +x: before him is +x.)
    assert.ok(places[a][0] < 1.01, 'none straight before him');
    for (let b = a + 1; b < places.length; b += 1) assert.ok(Math.hypot(places[a][0] - places[b][0], places[a][1] - places[b][1]) > 1.99, `${a}, ${b} apart`);
  }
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
      assert.ok(Math.abs(apart(guard, general) - BATTLE_GENERAL.ring) < 0.6, `${corner}: a guard ${apart(guard, general).toFixed(2)} m from his general`);
      for (const other of guards) if (other !== guard) assert.ok(apart(guard, other) > BATTLE_GENERAL.ring - 0.3, `${corner}: guards ${apart(guard, other).toFixed(2)} m apart`);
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

/** Whether `guard` is no better equipped than `general` (armycost.js kitLevel, within its slack). */
const noBetter = (guard, general) => kitLevel(guard.body.inputs) <= kitLevel(general.body.inputs) * (1 + KIT_LEVEL_SLACK);

test('a custom battle\'s guards are his faction\'s retainers in his side\'s colours: plate for the knight; never better than him', () => {
  const world = customWorld(20);
  const guardsOf = (corner) => sideOf(world, corner).filter((fighter) => fighter.guardOf === world.commanders[corner]);
  for (const guard of guardsOf('red')) {
    assert.equal(guard.body.inputs.rankUnit, 'lords.knightFoot.longsword');
    assert.equal(guard.body.inputs.outfit.theme, world.fighters[world.commanders.red].body.inputs.outfit.theme, 'his general\'s colours');
  }
  // The Japanese side's general is one of its ashigaru (its standard leader): the daimyō's samurai would be better
  // equipped than he is, so his guards are ashigaru as he is.
  const blue = world.fighters[world.commanders.blue];
  for (const guard of guardsOf('blue')) {
    assert.equal(guard.body.inputs.rankUnit, blue.body.inputs.rankUnit);
    assert.ok(noBetter(guard, blue));
  }
  const [first, second] = guardsOf('red');
  assert.notDeepEqual(first.body.inputs.look, second.body.inputs.look, 'two men, not one twice');
});

test('a garrison man picked as general: his guards are garrison men or worse, never the elite', () => {
  // The player's general a Ming garrison spearman, the rest of his side the Ming elite (whose retainer, the guandao men, is better kit).
  const red = Array.from({ length: 20 }, (_, index) => ({ unit: index ? 'ming.elite.guandao' : 'ming.garrison.spear', at: [-6 - (index % 2) * 1.2, (Math.floor(index / 2) - 5) * 1.1] }));
  const blue = Array.from({ length: 20 }, (_, index) => ({ unit: 'ashigaruSpear', at: [6 + (index % 2) * 1.2, (Math.floor(index / 2) - 5) * 1.1] }));
  const muster = customSetup(settleBattle({ map: 'field', factions: { red: 'ming', blue: 'japanese' }, sides: { red: { men: red }, blue: { men: blue } } }));
  const setup = { mode: 'level', scenario: CUSTOM_BATTLE.key, muster, seed: 4, place: 'field', general: { corner: 'red', index: 0 }, battleMode: true };
  const level = simLevel(setup);
  const cast = level.cast();
  setup.entries = ['red', 'blue'].flatMap((corner) => cast[corner].map((inputs) => ({ inputs, corner })));
  const world = createSim(setup, level);
  const general = world.fighters[world.commanders.red];
  assert.equal(general.body.inputs.rankUnit, 'ming.garrison.spear');
  const guards = sideOf(world, 'red').filter((fighter) => fighter.guardOf === general.id);
  assert.equal(guards.length, 2);
  for (const guard of guards) {
    assert.ok(noBetter(guard, general), `${guard.body.inputs.rankUnit}: ${kitLevel(guard.body.inputs)} against ${kitLevel(general.body.inputs)}`);
    assert.equal(guard.body.inputs.rankUnit, 'ming.garrison.spear', 'a garrison man as he is');
  }
  assert.notDeepEqual(guards[0].body.inputs.look, guards[1].body.inputs.look, 'fresh men, not copies of him');
});

test('a set battle\'s default general is its best-equipped man (sidegeneral.js), and his guards no better equipped than he is', () => {
  // (Nobody played: each side's standard leader commands; Agincourt names no commander, so each side's is its best equipped.)
  const world = setBattle('agincourt', { battleMode: false });
  armGenerals(world);
  for (const corner of ['red', 'blue']) {
    const general = world.fighters[world.commanders[corner]];
    assert.ok(sideOf(world, corner).every((fighter) => noBetter(fighter, general)), `${corner}: nobody better equipped than his general`);
    for (const guard of sideOf(world, corner).filter((fighter) => fighter.guardOf === general.id)) assert.ok(noBetter(guard, general), corner);
  }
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
  assert.ok(toHisPlace(general, guard), 'to his place by him');
  // At his place, nobody near: he stands there, his way back dropped.
  placeFighter(guard, ...slotOf(general, guard));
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
  // armGenerals is what makes a fight Battle Mode's: on the same world, its commanders, bump and guards.
  const red = sideOf(plain, 'red');
  const skill = red[0].body.skill;
  armGenerals(plain, { playerCorner: 'red', playerIndex: 0 });
  assert.equal(plain.commanders.red, red[0].id);
  assert.equal(red[0].body.skill, Math.min(1, skill * BATTLE_GENERAL.skill));
  assert.equal(red.filter((fighter) => fighter.guardOf === red[0].id).length, guardCount(red.length));
  assert.equal(isCommander(plain, red[1]), false);
});

test('a guard goes for an enemy upon his general first, wherever that takes him', () => {
  const world = customWorld(20);
  const { general, guard } = generalAndGuard(world);
  const foe = sideOf(world, 'blue')[0];
  // (The guard past keep on the far side, out of the foe's reach: only the threat sends him on rather than back.)
  standAt(foe, general.root[0] + 2, general.root[1]);
  standAt(guard, general.root[0] - (BATTLE_GENERAL.keep + 1), general.root[1]);
  thinkAll(world, 1 / 60, new Set([general.id]));
  assert.equal(world.generals.red.threat, foe.id, 'the man within AI.general threat of him');
  assert.ok(world.generals.red.guards.includes(guard.id), 'his own guard first');
  assert.equal(guard.focus, foe.id);
  assert.ok(guard.move > 0, 'he goes at him');
  assert.equal(guard.guardWay, undefined, 'not merely called back to his general');
});

test('a guard goes in when his general charges, and is called back past keep', () => {
  const world = customWorld(20);
  const { general, guard } = generalAndGuard(world);
  // At his place and idle: he stands.
  standAt(guard, ...slotOf(general, guard));
  thinkAll(world, 1 / 60, new Set([general.id]));
  assert.equal(guard.move, 0, 'idle by him');
  // The general at a run: the guard goes in with him, on his own footwork.
  general.running = true;
  general.move = 1;
  thinkAll(world, 1 / 60, new Set([general.id]));
  assert.ok(guard.move > 0, 'he charges with him');
  assert.equal(guard.guardWay, undefined);
  // Charging, but past keep: back to him at a run.
  standAt(guard, general.root[0] - (BATTLE_GENERAL.keep + 2), general.root[1]);
  thinkAll(world, 1 / 60, new Set([general.id]));
  assert.ok(toHisPlace(general, guard), 'to his place by him');
  assert.ok(guard.running);
  // His Charge given (standing still himself): they go in as well.
  general.running = false;
  general.move = 0;
  assert.ok(giveOrder(world, general, 'charge', { dir: [1, 0] }));
  standAt(guard, general.root[0] - 1.5, general.root[1] + 1);
  thinkAll(world, 1 / 60, new Set([general.id]));
  assert.ok(guard.move > 0, 'on his Charge');
});

test('a guard with a man on him fights where he is, but no further than keep from his general', () => {
  const world = customWorld(20);
  const { general, guard } = generalAndGuard(world);
  const foe = sideOf(world, 'blue')[0];
  // (The foe beyond AI.general threat of the general: on the guard, not on him.)
  standAt(guard, general.root[0] - 4.3, general.root[1]);
  standAt(foe, general.root[0] - 5.3, general.root[1]);
  guard.focus = foe.id;
  thinkAll(world, 1 / 60, new Set([general.id]));
  assert.equal(world.generals.red.threat, null);
  assert.equal(guard.guardWay, undefined, 'within keep: he fights him');
  standAt(guard, general.root[0] - (BATTLE_GENERAL.keep + 1.5), general.root[1]);
  standAt(foe, general.root[0] - (BATTLE_GENERAL.keep + 2.5), general.root[1]);
  guard.focus = foe.id;
  thinkAll(world, 1 / 60, new Set([general.id]));
  assert.ok(toHisPlace(general, guard), 'past keep: back to him');
});

test('a mounted general\'s guards ride, and ride back to him', () => {
  const world = customWorld(20, { mounted: true });
  const { general, guard } = generalAndGuard(world);
  assert.ok(general.mount, 'the general rides');
  assert.ok(guard.mount, 'his guard rides as he does');
  assert.equal(world.horses.length, sideOf(world, 'red').filter((fighter) => fighter.mount).length);
  // Far off: his horse's goal is toward his place by the general, at a canter.
  const there = ground(general);
  standAt(guard, there[0] - 10, there[1] + 4);
  thinkAll(world, 1 / 60, new Set([general.id]));
  const horse = guard.mount;
  const place = slotOf(general, guard);
  const way = [place[0] - horse.at[0], place[1] - horse.at[1]];
  const length = Math.hypot(way[0], way[1]);
  // (A heading's way on the floor is [cos, -sin].)
  const along = (Math.cos(horse.goal.heading) * way[0] - Math.sin(horse.goal.heading) * way[1]) / length;
  assert.ok(along > 0.99, `heading toward his place (${along.toFixed(3)})`);
  assert.equal(horse.goal.speed, horse.paces.canter);
  // At his place by him: reined in.
  standAt(guard, ...slotOf(general, guard));
  thinkAll(world, 1 / 60, new Set([general.id]));
  assert.equal(guard.mount.goal.speed, 0);
});

test('a Battle Mode custom battle (guards added, horses and all) replays bit for bit from its recording', () => {
  const { setup, level } = customBattle(20, { mounted: true, seed: 9 });
  const world = createSim(setup, level);
  const orders = newOrders();
  const recorder = createRecorder(setup, { orders: () => orders, world, hashEvery: 30 });
  const player = world.commanders.red;
  for (let index = 0; index < 120; index += 1) {
    if (index === 60) {
      const action = { kind: 'order', fighter: player, order: 'charge', dir: [1, 0] };
      recorder.action(action);
      applyAction(world, action, orders);
      recorder.actionDone();
    }
    const command = newCommand();
    command.mode = 'level';
    command.player = player;
    command.stick = { keys: index % 60 < 30 ? ['w'] : [], axes: { ahead: [1, 0], right: [0, 1] }, running: false, throttle: 0 };
    recorder.step(command);
    stepSim(world, command, orders);
    recorder.stepDone(world);
  }
  const recording = JSON.parse(JSON.stringify(recorder.finish(world)));
  assert.equal(recording.setup.battleMode, true);
  const again = replayRecording(recording, { newOrders });
  assert.deepEqual(again.parted, []);
  assert.equal(again.hash, worldHash(world));
  assert.equal(again.world.fighters.length, world.fighters.length);
  assert.deepEqual(again.world.commanders, world.commanders);
});

/** The red side of a 20-a-side custom battle drawn off to an open corner: `fallen` there, the men named at `distances` m east of him, the rest far off. */
function handOffField(distances) {
  const world = customWorld(20);
  const red = sideOf(world, 'red');
  const fallen = red[0];
  standAt(fallen, 40, 40);
  const near = distances.map((distance, index) => {
    const man = red[index + 1];
    standAt(man, 40 + distance, 40);
    return man;
  });
  return { world, fallen, near, red };
}

test('the hand-off: the nearest of his side still on his feet, never the fled, the crawling or the out; none left, nobody', () => {
  const { world, fallen, near, red } = handOffField([1, 1.5, 2, 2.5, 3]);
  fallen.state = 'out';
  assert.equal(handOffTarget(world, fallen), near[0], 'the nearest');
  near[0].fled = true;
  near[1].crawling = true;
  near[2].state = 'out';
  assert.equal(handOffTarget(world, fallen), near[3], 'past the fled, the crawling and the out');
  near[3].state = 'down';
  assert.equal(handOffTarget(world, fallen), near[4], 'nor one lying down');
  assert.notEqual(handOffTarget(world, fallen).corner, 'blue');
  for (const man of red) if (man !== fallen) man.state = 'out';
  assert.equal(handOffTarget(world, fallen), null, 'his whole side gone: nobody to wake as');
});

test('the hand-off of a man who began as an ordinary fighter: the nearest the same way, never his living general', () => {
  const { world, near } = handOffField([1, 2, 4]);
  const general = world.fighters[world.commanders.red];
  // (He plays the man 2 m east of the corner; his general stands half a metre from him, the next man 1 m off, the last 2 m.)
  const played = near[1];
  standAt(general, 42.5, 40);
  assert.equal(isCommander(world, played), false);
  played.state = 'out';
  const next = handOffTarget(world, played);
  assert.ok(next && next !== general && next.corner === 'red', 'an ordinary soldier, not the general');
  assert.equal(next, near[0], 'the nearest after the general');
  assert.equal(isCommander(world, next), false);
});

test('the hand-off after the commander fell: never the AI successor leading the side, though he stands nearest', () => {
  const { world, fallen, near } = handOffField([1, 2, 3]);
  // The commander (the man played) fell and is demoted; the AI appointed the man nearest him as its general (ai.js keepGenerals).
  fallen.state = 'out';
  demote(world, 'red');
  world.generals = { red: { id: near[0].id, fellAt: null, fellWhere: null, threat: null, guards: [] } };
  assert.equal(handOffTarget(world, fallen), near[1], 'the nearest who is not the AI general');
});

test('the order bar: barred (greyed) for a man of a side big enough for orders who is not its general; not for the general, nor outside Battle Mode', () => {
  const world = customWorld(20);
  const general = world.fighters[world.commanders.red];
  const man = handOffTarget(world, general);
  assert.equal(ordersBarred(world, general), false, 'the general commands');
  assert.equal(ordersBarred(world, man), true, 'an ordinary man of a big side is barred');
  man.state = 'out';
  assert.equal(ordersBarred(world, man), false, 'nor a man out of the fight (no bar at all)');
  const plain = customWorld(20, { battleMode: false });
  assert.equal(ordersBarred(plain, sideOf(plain, 'red')[3]), false, 'outside Battle Mode anyone commands');
});

test('a Battle Mode battle whose man played is killed and handed off at a fixed step replays bit for bit', () => {
  const { setup, level } = customBattle(20, { seed: 5 });
  const world = createSim(setup, level);
  let orders = newOrders();
  const recorder = createRecorder(setup, { orders: () => orders, world, hashEvery: 20 });
  // (The death is the test's, at the same step in both runs: the hand-off is what is recorded.)
  const KILL_AT = 40;
  const WAKE_AT = 70;
  const kill = (into, steps) => {
    if (steps === KILL_AT) knockOut(into, into.fighters[into.commanders.red], { time: into.time, effects: [] }, 'is struck down', 'killed');
  };
  const general = world.commanders.red;
  let player = general;
  let woke = null;
  for (let index = 0; index < 120; index += 1) {
    if (index === WAKE_AT) {
      // (As main.js wakes him: the nearest of his side, and his orders begun afresh.)
      woke = handOffTarget(world, world.fighters[general]);
      player = woke.id;
      orders = newOrders();
    }
    const command = newCommand();
    command.mode = 'level';
    command.player = player;
    command.stick = { keys: index % 40 < 20 ? ['w'] : ['a'], axes: { ahead: [1, 0], right: [0, 1] }, running: false, throttle: 0 };
    recorder.step(command);
    stepSim(world, command, orders);
    kill(world, index + 1);
    recorder.stepDone(world);
  }
  assert.ok(woke && woke.id !== general && woke.corner === 'red');
  assert.equal(world.fighters[general].state, 'out');
  assert.equal(world.commanders.red, null, 'the fallen general demoted');
  assert.equal(world.fighters[woke.id].player, true, 'the man woken as is the one played');
  const recording = JSON.parse(JSON.stringify(recorder.finish(world)));
  const again = replayRecording(recording, { newOrders, onStep: kill });
  assert.deepEqual(again.parted, []);
  assert.equal(again.hash, worldHash(world));
  assert.deepEqual(again.world.commanders, world.commanders);
});

test('an ordinary man of Battle Mode is refused every order, the new Original too; his general is not', () => {
  const world = customWorld(20);
  const general = world.fighters[world.commanders.red];
  const man = handOffTarget(world, general);
  for (const kind of ['hold', 'original']) {
    assert.equal(giveOrder(world, man, kind), null, `${kind} refused`);
    assert.equal(world.commands?.red, undefined);
    assert.ok(!man.rally, 'no gesture');
  }
  assert.ok(giveOrder(world, general, 'original'));
  assert.equal(world.commands.red.kind, 'original');
});

test('armed for the side played: a world made for red\'s player is not armed for blue\'s, and one made for blue is', () => {
  const red = customWorld(20);
  assert.equal(armedFor(red, 'red', 0), true);
  const other = sideOf(red, 'blue').findIndex((fighter) => fighter.id !== red.commanders.blue);
  assert.equal(armedFor(red, 'blue', other), false, 'blue led by its standard leader, not the man the player would take');
  const { setup, level } = customBattle(20);
  setup.general = { corner: 'blue', index: 0 };
  const blue = createSim(setup, level);
  assert.equal(armedFor(blue, 'blue', 0), true);
  assert.equal(blue.commanders.blue, sideOf(blue, 'blue')[0].id);
  assert.equal(armedFor(customWorld(20, { battleMode: false }), 'blue', 0), true, 'outside Battle Mode there is nothing to arm');
});
