// The battle tutorial (spec goal 18): its battle as made, each step's done rule fed as the battle feeds it, the
// mistiming detector (fire too early or too late, a charge before the line is broken or into its face), the watcher's
// reading of a real world, and the words in both languages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { P } from '../src/body.js';
import {
  BATTLE_MISTAKES, BATTLE_STEPS, BATTLE_STEPS_ZH, BATTLE_TUTORIAL, createBattleRun, createBattleWatch, formedShare, fromRear,
  judgeFire, judgeStrike, mistakeWords, restartStepFor, struckFromBehind, tutorialBattle,
} from '../src/battletutorial.js';
import { giveFireOrder, giveOrder } from '../src/command.js';
import { CUSTOM_BATTLE, customSetup } from '../src/custombattle.js';
import { placeFighter } from '../src/physics.js';
import { createSim, simLevel } from '../src/sim.js';

const tick = 1 / 60;
const range = 14.3;
const at = (key) => {
  const run = createBattleRun();
  run.restartAt(key);
  return run;
};
// A frame of the battle as the watcher reads it: nothing happening, the spearmen far off and the fire held.
const quiet = (over = {}) => ({ order: null, formed: 0, advanced: 0, holding: true, wasHolding: true, nearest: 30, range, standing: 1, enemyLeft: 12, strikes: [], ...over });

function tutorialWorld(seed = 3) {
  const muster = customSetup(tutorialBattle());
  const setup = { mode: 'level', scenario: CUSTOM_BATTLE.key, muster, seed, place: BATTLE_TUTORIAL.map, general: { corner: 'red', index: 0 }, battleMode: true };
  const level = simLevel(setup);
  const cast = level.cast();
  setup.entries = ['red', 'blue'].flatMap((corner) => cast[corner].map((inputs) => ({ inputs, corner })));
  return createSim(setup, level);
}

test('the steps: line, toggle, march, fire, charge; each with words for a finger and a mouse, in English and Chinese', () => {
  assert.deepEqual(BATTLE_STEPS.map((step) => step.key), ['line', 'toggle', 'march', 'fire', 'charge']);
  for (const step of BATTLE_STEPS) {
    assert.ok(step.title && step.touch && step.mouse, `${step.key} in English`);
    const zh = BATTLE_STEPS_ZH[step.key];
    assert.ok(zh?.title && zh.touch && zh.mouse, `${step.key} in Chinese`);
  }
  for (const kind of Object.keys(BATTLE_MISTAKES)) {
    assert.ok(mistakeWords(kind, 'en').text && mistakeWords(kind, 'zh').text, `${kind} in both`);
  }
});

test('the battle: a mounted general, two mounted retainers, twelve matchlocks scattered, twelve spearmen', () => {
  const world = tutorialWorld();
  const red = world.fighters.filter((fighter) => fighter.corner === 'red');
  const blue = world.fighters.filter((fighter) => fighter.corner === 'blue');
  const general = world.fighters[world.commanders.red];
  assert.ok(general.mount, 'the general rides');
  const guards = red.filter((fighter) => fighter.guardOf === general.id);
  assert.equal(guards.length, 2);
  assert.ok(guards.every((guard) => guard.mount), 'his retainers ride');
  const gunners = red.filter((fighter) => fighter.weapon?.kind === 'matchlock');
  assert.equal(gunners.length, 12);
  assert.equal(blue.length, 12, 'no guards added to the spearmen');
  assert.ok(blue.every((fighter) => fighter.weapon?.kind === 'yari'), 'all spearmen');
  // Scattered: no line in them (their x spread several metres, not one or two ranks).
  const xs = gunners.map((fighter) => fighter.x[P.pelvis * 3]);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 6, 'scattered, not in ranks');
});

test('line: done once the line is ordered and most men stand in their places, not before', () => {
  const run = at('line');
  run.observe(quiet({ order: { kind: 'line', serial: 1 }, formed: 0.3 }), tick);
  assert.ok(!run.done, 'ordered but not yet formed');
  run.observe(quiet({ order: { kind: 'wedge', serial: 2 }, formed: 1 }), tick);
  assert.ok(!run.done, 'a wedge formed is not a line');
  run.observe(quiet({ order: { kind: 'line', serial: 3 }, formed: 0.85 }), tick);
  assert.ok(run.done);
});

test('formedShare counts the men within reach of their places, a man gone not at all', () => {
  const places = { 1: [0, 0], 2: [1, 0], 3: [2, 0], 4: [3, 0] };
  const spots = { 1: [0.2, 0], 2: [1, 0.5], 3: [5, 0], 4: null };
  assert.equal(formedShare(places, (id) => spots[id]), 2 / 3);
});

test('toggle: another shape and back to the line, formed; the line alone is not enough', () => {
  const run = at('toggle');
  run.observe(quiet({ order: { kind: 'line', serial: 4 }, formed: 1 }), tick);
  assert.ok(!run.done, 'still the line it began in');
  run.observe(quiet({ order: { kind: 'square', serial: 5 }, formed: 1 }), tick);
  assert.ok(!run.done, 'the square is not the way back');
  run.observe(quiet({ order: { kind: 'line', serial: 6 }, formed: 0.4 }), tick);
  assert.ok(!run.done, 'back in line, not yet dressed');
  run.observe(quiet({ order: { kind: 'line', serial: 6 }, formed: 0.9 }), tick);
  assert.ok(run.done);
});

test('march: an advance that carries, then fall back, then Hold; out of order it is not done', () => {
  const run = at('march');
  run.observe(quiet({ order: { kind: 'fallback', serial: 1 } }), tick);
  run.observe(quiet({ order: { kind: 'hold', serial: 2 } }), tick);
  assert.ok(!run.done, 'fall back and hold without an advance first');
  run.observe(quiet({ order: { kind: 'advance', serial: 3 }, advanced: 0.4 }), tick);
  run.observe(quiet({ order: { kind: 'fallback', serial: 4 } }), tick);
  assert.ok(!run.progress.fellBack, 'an advance of a step is not an advance');
  run.observe(quiet({ order: { kind: 'advance', serial: 5 }, advanced: 1.6 }), tick);
  run.observe(quiet({ order: { kind: 'fallback', serial: 6 } }), tick);
  assert.ok(!run.done, 'not halted yet');
  run.observe(quiet({ order: { kind: 'hold', serial: 7 } }), tick);
  assert.ok(run.done);
});

test('judgeFire: opened beyond the range is early, inside it good, held too long late', () => {
  assert.equal(judgeFire({ wasHolding: true, holding: false, nearest: 22, range }), 'early');
  assert.equal(judgeFire({ wasHolding: true, holding: false, nearest: range + 0.3, range }), 'good', 'a little slack at the edge');
  assert.equal(judgeFire({ wasHolding: true, holding: false, nearest: 10, range }), 'good');
  assert.equal(judgeFire({ wasHolding: true, holding: true, nearest: 10, range }), null, 'held, still outside the charge');
  assert.equal(judgeFire({ wasHolding: true, holding: true, nearest: range * BATTLE_TUTORIAL.lateShare - 0.1, range }), 'late');
  assert.equal(judgeFire({ wasHolding: false, holding: false, nearest: 22, range }), null, 'nothing changed');
});

test('fire: opened inside the range is done, not before; too early stops it with the range guide, and it goes on after', () => {
  const run = at('fire');
  run.observe(quiet({ nearest: 25 }), tick);
  assert.ok(!run.done && !run.mistake, 'holding while they come');
  run.observe(quiet({ nearest: 21, holding: false, wasHolding: true }), tick);
  assert.equal(run.mistake, 'earlyFire');
  assert.equal(BATTLE_MISTAKES.earlyFire.guide, 'range');
  run.observe(quiet({ nearest: 12, holding: false, wasHolding: true }), tick);
  assert.ok(!run.done, 'nothing counts while the mistake is shown');
  run.clearMistake();
  // Hold fire given again (main.js), then opened at the right distance.
  run.observe(quiet({ nearest: 16 }), tick);
  run.observe(quiet({ nearest: 13, holding: false, wasHolding: true }), tick);
  assert.ok(run.done);
});

test('fire: held till they are breaking into their charge is too late', () => {
  const run = at('fire');
  run.observe(quiet({ nearest: 9 }), tick);
  assert.equal(run.mistake, null);
  run.observe(quiet({ nearest: 7 }), tick);
  assert.equal(run.mistake, 'lateFire');
  assert.equal(restartStepFor('fire'), 'fire', 'a late volley starts the spearmen again');
});

test('fromRear reads the blow in the line\'s frame: behind their line is the rear, whatever way the man has turned', () => {
  // Their line faces -x (toward his men at -x); a striker at larger x is behind it.
  assert.equal(fromRear([10, 0], [12, 1], [-1, 0]), true);
  assert.equal(fromRear([10, 0], [8, 0], [-1, 0]), false);
});

test('judgeStrike: the general into an unbroken line is early; into its face front; from behind rear', () => {
  assert.equal(judgeStrike({ byGeneral: true, rear: true, standing: 0.9 }), 'early', 'from behind, but the line still whole');
  assert.equal(judgeStrike({ byGeneral: true, rear: false, standing: 0.5 }), 'front');
  assert.equal(judgeStrike({ byGeneral: true, rear: true, standing: 0.5 }), 'rear');
  assert.equal(judgeStrike({ byGeneral: false, rear: true, standing: 0.5 }), 'rear');
  assert.equal(judgeStrike({ byGeneral: false, rear: false, standing: 0.9 }), null, 'a retainer\'s blow is not his mistake');
});

test('charge: the general and a retainer both striking from behind a broken line is done; too soon or from the front is a flank guide', () => {
  const run = at('charge');
  run.observe(quiet({ standing: 0.9, strikes: [{ byGeneral: true, byGuard: false, rear: true }] }), tick);
  assert.equal(run.mistake, 'earlyCharge');
  assert.equal(BATTLE_MISTAKES.earlyCharge.guide, 'flank');
  run.clearMistake();
  // Within the grace after a guide, another mistake does not stop the fight again.
  run.observe(quiet({ standing: 0.6, strikes: [{ byGeneral: true, byGuard: false, rear: false }] }), tick);
  assert.equal(run.mistake, null, 'in the grace');
  for (let t = 0; t < BATTLE_TUTORIAL.mistakeGrace + 1; t += 0.5) run.observe(quiet({ standing: 0.6 }), 0.5);
  run.observe(quiet({ standing: 0.6, strikes: [{ byGeneral: true, byGuard: false, rear: false }] }), tick);
  assert.equal(run.mistake, 'frontCharge');
  run.clearMistake();
  run.observe(quiet({ standing: 0.6, strikes: [{ byGeneral: true, byGuard: false, rear: true }] }), tick);
  assert.ok(!run.done, 'his alone');
  run.observe(quiet({ standing: 0.55, strikes: [{ byGeneral: false, byGuard: true, rear: true }] }), tick);
  assert.ok(run.done, 'his and a retainer\'s');
  // Once he has gone in from behind, a blow from their front in the press is no mistake.
  const among = at('charge');
  among.observe(quiet({ standing: 0.6, strikes: [{ byGeneral: true, byGuard: false, rear: true }] }), tick);
  among.observe(quiet({ standing: 0.6, strikes: [{ byGeneral: true, byGuard: false, rear: false }] }), tick);
  assert.equal(among.mistake, null);
  assert.equal(restartStepFor('charge'), 'fire', 'a defeat in the charge starts again at the fire');
  assert.equal(restartStepFor('toggle'), 'toggle');
});

test('the run goes on through the steps to the finish', () => {
  const run = createBattleRun();
  for (const step of BATTLE_STEPS) {
    assert.equal(run.step.key, step.key);
    run.next();
  }
  assert.ok(run.finished);
});

test('the watcher on a real world: the line ordered and its men put in their places reads formed; fire opened reads the change', () => {
  const world = tutorialWorld();
  const general = world.fighters[world.commanders.red];
  giveFireOrder(world, general, true);
  const watch = createBattleWatch(world, { generalId: general.id });
  assert.ok(watch.range > 10 && watch.range < 20, 'the matchlock\'s effective range');
  const command = giveOrder(world, general, 'line', { dir: [1, 0] });
  assert.ok(command, 'the general may order');
  let seen = watch.see();
  assert.equal(seen.order.kind, 'line');
  assert.ok(seen.formed < 0.5, 'scattered still');
  for (const [id, [x, z]] of Object.entries(command.places)) placeFighter(world.fighters[Number(id)], x, z);
  seen = watch.see();
  assert.ok(seen.formed >= BATTLE_TUTORIAL.formedShare, `formed ${seen.formed}`);
  assert.equal(seen.holding, true);
  giveFireOrder(world, general, false);
  seen = watch.see();
  assert.equal(seen.wasHolding, true);
  assert.equal(seen.holding, false);
  assert.equal(seen.enemyLeft, 12);
  assert.ok(seen.nearest > range, 'the spearmen start out of range');
});

test('the watcher reads a blow by the general on a spearman from behind their line as rear', () => {
  const world = tutorialWorld();
  const general = world.fighters[world.commanders.red];
  const watch = createBattleWatch(world, { generalId: general.id });
  const spearman = world.fighters.find((fighter) => fighter.corner === 'blue');
  const behind = spearman.x[P.pelvis * 3] + 3;
  placeFighter(general, behind, spearman.x[P.pelvis * 3 + 2]);
  world.events.push({ time: world.time, kind: 'landed', attacker: general.id, defender: spearman.id, effects: [] });
  const guard = world.fighters.find((fighter) => fighter.guardOf === general.id);
  world.events.push({ time: world.time, kind: 'trampled', attacker: guard.id, fighter: spearman.id, effects: [] });
  const seen = watch.see();
  assert.equal(seen.strikes.length, 2);
  assert.deepEqual(seen.strikes[0], { byGeneral: true, byGuard: false, rear: true });
  assert.equal(seen.strikes[1].byGuard, true);
});

test('a man running (broken) is struck from behind by the way he runs, not by his line', () => {
  const body = (x, z, over = {}) => ({ x: Object.assign(new Array(P.pelvis * 3 + 3).fill(0), { [P.pelvis * 3]: x, [P.pelvis * 3 + 2]: z }), ...over });
  // Their line faces -x; he runs away, +x; the rider comes after him from -x: behind the running man, though in front of the line.
  const runner = body(10, 0, { panicked: true, rootVelocity: [3, 0] });
  assert.equal(struckFromBehind(runner, body(8, 0), [-1, 0]), true);
  assert.equal(struckFromBehind(runner, body(12, 0), [-1, 0]), false, 'met head on as he runs');
  // Standing in his line: the line's frame.
  assert.equal(struckFromBehind(body(10, 0), body(8, 0), [-1, 0]), false);
});
