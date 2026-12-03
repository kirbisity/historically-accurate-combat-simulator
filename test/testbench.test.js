import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseInputs } from '../src/body.js';
import { armourRoster } from '../src/armourroster.js';
import { clearOrders } from '../src/command.js';
import { newOrders } from '../src/control.js';
import { openArmourRoster } from '../src/armourrosterview.js';
import { openUnitRoster } from '../src/unitrosterview.js';
import { openWeaponRoster } from '../src/weaponrosterview.js';
import { STYLES } from '../src/moves.js';
import { outfitOf } from '../src/outfits.js';
import { P } from '../src/body.js';
import { placeFighter } from '../src/physics.js';
import { createSim, newCommand, stepSim } from '../src/sim.js';
import { armourBench, benchClass, benchFoes, BENCH_KITS, GAUNTLET, unitBench, weaponBench } from '../src/testbench.js';
import { unitRoster } from '../src/unitroster.js';
import { weaponRoster } from '../src/weaponroster.js';
import { WEAPONS } from '../src/weapons.js';
import { UI_TABLES } from '../src/i18n/ui.js';
import { rosterButtons, withRosterDom } from './rosterdom.js';

const worn = (inputs) => { const outfit = outfitOf(normaliseInputs(structuredClone(inputs))); return `${outfit.kind}/${outfit.set}`; };
const armourEntry = (id) => armourRoster().find((entry) => entry.id === id);
const weaponEntry = (id) => weaponRoster().find((entry) => entry.id === id);
const unitEntry = (id) => unitRoster().find((entry) => entry.id === id);

/** A seeded 0..1 (mulberry32). */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A bench's world as main.js testBench makes it (newBoutSteps' setup), stepped `seconds` with nobody played; `before(world)`
 * once it is made, and the men `held` (ids, or a function of the world) not thought for (as a story scene holds them).
 * Returns the world and when each blue man first struck or loosed (`swung`, by id).
 */
function runBench(bench, seconds, { seed = 5, before = null, held = [] } = {}) {
  const entries = [{ inputs: normaliseInputs(structuredClone(bench.player)), corner: 'red' }, ...bench.opponents.map((inputs) => ({ inputs: normaliseInputs(structuredClone(inputs)), corner: 'blue' }))];
  const setup = { mode: 'versus', scenario: null, muster: null, entries, seed, place: bench.place, general: null, posts: bench.posts };
  const world = createSim(setup);
  before?.(world);
  const orders = newOrders();
  const swung = new Map();
  for (let index = 0; index < seconds * 60; index += 1) {
    const command = newCommand();
    command.mode = 'versus';
    command.standStill = bench.opponentMode === 'passive' ? 'blue' : '';
    command.held = typeof held === 'function' ? held(world) : held;
    stepSim(world, command, orders);
    for (const fighter of world.fighters) if (fighter.corner === 'blue' && fighter.punch && !swung.has(fighter.id)) swung.set(fighter.id, world.time);
  }
  return { world, blueSwung: swung.size, swung };
}

const hip = (fighter) => [fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2]];
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const redOf = (world) => world.fighters.find((fighter) => fighter.corner === 'red');
const bluesOf = (world) => world.fighters.filter((fighter) => fighter.corner === 'blue');

test('Test armour: he wears the set, hands empty, before a gauntlet of unarmoured men each with a weapon of another kind', () => {
  for (const id of ['knight/sallet', 'samurai/open', 'legionary/own', 'mingBrigandine/bell']) {
    const bench = armourBench(armourEntry(id));
    assert.equal(worn(bench.player), id);
    assert.equal(STYLES[bench.player.style].weapon ?? null, null, `${id}: no weapon`);
    assert.equal(bench.opponentMode, 'hold');
    assert.deepEqual(bench.weapons, GAUNTLET.weapons, id);
    const held = bench.opponents.map((inputs) => STYLES[inputs.style].weapon);
    assert.deepEqual(held, bench.weapons, `${id}: each holds his weapon`);
    assert.equal(new Set(held).size, held.length, `${id}: every weapon a different kind`);
    for (const inputs of bench.opponents) assert.equal(worn(inputs), `${BENCH_KITS.bare.kind}/${BENCH_KITS.bare.set}`);
    assert.equal(bench.posts.blue.length, bench.opponents.length);
    // The player in the middle, the four in the Colosseum's four corners.
    assert.equal(bench.place, 'colosseum');
    assert.deepEqual(bench.posts.red, [0, 0]);
    assert.equal(new Set(bench.posts.blue.map(([x, z]) => `${Math.sign(x)}${Math.sign(z)}`)).size, 4, id);
  }
  for (const key of GAUNTLET.weapons) assert.ok(WEAPONS[key], key);
  assert.equal(WEAPONS.longSpear.hands, 'two');
});

test('Test weapon: the player holds it; three still men stand before him, unarmoured, in mail, in plate', () => {
  for (const entry of weaponRoster()) {
    const bench = weaponBench(entry);
    const style = STYLES[bench.player.style];
    assert.ok(style, entry.id);
    if (entry.shield) assert.equal(style.shield, entry.key, entry.id);
    else assert.equal(style.weapon, entry.key, entry.id);
    assert.equal(bench.player.mounted, false);
    assert.equal(bench.opponentMode, 'passive');
    assert.deepEqual(bench.opponents.map(worn), Object.values(BENCH_KITS).map(({ kind, set }) => `${kind}/${set}`));
  }
});

test('Test unit: the opponent is always of his class, drawn anew and different each press', () => {
  const roster = unitRoster();
  for (const entry of roster) {
    const kind = benchClass(entry.inputs);
    const pool = benchFoes(entry, roster);
    assert.ok(pool.length && !pool.includes(entry), entry.id);
    assert.ok(pool.every((other) => benchClass(other.inputs) === kind), `${entry.id}: ${kind}`);
    for (let seed = 1; seed <= 4; seed += 1) assert.equal(benchClass(unitBench(entry, roster, seeded(seed * 31 + entry.id.length)).opponents[0]), kind, entry.id);
  }
  const plate = unitEntry('plate@england');
  const foes = new Set();
  let last = null;
  for (let seed = 1; seed <= 12; seed += 1) {
    const bench = unitBench(plate, roster, seeded(seed), last);
    assert.notEqual(bench.foe, last);
    assert.equal(bench.opponentMode, 'fight');
    assert.equal(bench.player.style, plate.inputs.style);
    last = bench.foe;
    foes.add(bench.foe);
  }
  assert.ok(foes.size > 3, 'different seeds, different opponents');
  // A horse archer never draws a man on foot, nor heavy foot a rider or a shooter.
  const horseArcher = unitEntry('parthians.archer.steppeBow');
  for (let seed = 1; seed <= 40; seed += 1) {
    assert.equal(benchClass(unitBench(horseArcher, roster, seeded(seed)).opponents[0]), 'horse');
    assert.equal(benchClass(unitBench(plate, roster, seeded(seed)).opponents[0]), 'blade');
  }
  // The band is wide: half to twice his rating, where that holds enough.
  assert.ok(benchFoes(plate, roster).every((other) => !other.rating || (other.rating >= plate.rating / 2 && other.rating <= plate.rating * 2)));
});

test('the gauntlet fights headless: the man he walks up to goes for him, the others keep their posts', () => {
  const bench = armourBench(armourEntry('knight/sallet'));
  const target = bench.weapons.indexOf('longSpear');
  // A man set `back` m from a post, toward the middle of the floor.
  const before = (post, back) => [post[0] - Math.sign(post[0]) * back, post[1]];
  const held = (world) => [redOf(world).id];
  // Set down a couple of paces before the spearman and held there, his hands empty.
  const run = runBench(bench, 5, { held, before: (world) => placeFighter(redOf(world), ...before(bench.posts.blue[target], 2.2)) });
  assert.equal(redOf(run.world).weapon?.held ? redOf(run.world).weapon.kind : null, null);
  const men = bluesOf(run.world);
  assert.equal(men.length, bench.opponents.length);
  assert.ok(run.swung.has(men[target].id), 'the spearman struck at him');
  assert.ok(run.swung.get(men[target].id) < 4, 'within a few seconds');
  for (const [index, man] of men.entries()) {
    if (index === target) continue;
    assert.ok(!run.swung.has(man.id), `${bench.weapons[index]} kept his hand`);
    assert.ok(apart(hip(man), bench.posts.blue[index]) < 1, `${bench.weapons[index]} kept his post`);
  }
  // Walked up to a shooter, he looses at him.
  const post = bench.posts.blue[0];
  const shot = runBench(bench, 6, { held, before: (world) => placeFighter(redOf(world), ...before(post, GAUNTLET.hold.shootWithin - 2)) });
  assert.ok(shot.swung.has(bluesOf(shot.world)[0].id), `the ${bench.weapons[0]} loosed`);
  // Where he starts, nobody comes for him or shoots (the hold outlasting the orders cleared as play is taken up: main.js).
  const still = runBench(bench, 4, { held, before: (world) => clearOrders(world) });
  assert.equal(still.blueSwung, 0);
  for (const [index, man] of bluesOf(still.world).entries()) assert.ok(apart(hip(man), bench.posts.blue[index]) < 1, bench.weapons[index]);
});

test('the other benches fight headless: the still men never swing', () => {
  const weapon = runBench(weaponBench(weaponEntry('longsword')), 4);
  assert.equal(weapon.world.fighters.filter((fighter) => fighter.corner === 'blue').length, 3);
  assert.equal(weapon.world.fighters.find((fighter) => fighter.corner === 'red').weapon?.kind, 'longsword');
  assert.equal(weapon.blueSwung, 0);
  const unit = runBench(unitBench(unitEntry('plate@england') ?? unitRoster()[0], unitRoster(), seeded(3)), 3);
  assert.ok(unit.world.fighters.every((fighter) => fighter.x.every(Number.isFinite)));
});

test('each roster\'s pop-up has its Test button, which closes the page and runs the bench; none in picker mode', async () => {
  const ran = [];
  await withRosterDom(async ({ body }) => {
    for (const [open, label] of [[openArmourRoster, 'bench.armour'], [openWeaponRoster, 'bench.weapon'], [openUnitRoster, 'bench.unit']]) {
      open({ onTest: (entry) => ran.push(entry.id) });
      const page = body.children.at(-1);
      rosterButtons(page)[0].onclick();
      const pop = body.children.at(-1);
      const button = pop.all((node) => node.className === 'roster-test')[0];
      assert.ok(button, label);
      assert.equal(button.textContent, UI_TABLES.UI_CARDS[label].en);
      button.onclick();
      assert.ok(!body.children.includes(page) && !body.children.includes(pop), `${label}: page and pop-up closed`);
    }
    openArmourRoster({ onTest: () => {}, onPick: () => {} });
    const picker = body.children.at(-1);
    assert.equal(picker.all((node) => node.className === 'roster-test').length, 0);
  });
  assert.equal(ran.length, 3);
});

test('the Test labels are in both languages', () => {
  for (const key of ['bench.armour', 'bench.weapon', 'bench.unit', 'bench.armourTitle', 'bench.weaponTitle', 'bench.unitTitle', 'bench.kicker', 'bench.newOpponent']) {
    const entry = Object.values(UI_TABLES).find((table) => table[key])?.[key];
    assert.ok(entry?.en && entry?.zh, key);
  }
});
