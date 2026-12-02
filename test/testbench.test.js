import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseInputs } from '../src/body.js';
import { armourRoster } from '../src/armourroster.js';
import { newOrders } from '../src/control.js';
import { openArmourRoster } from '../src/armourrosterview.js';
import { openUnitRoster } from '../src/unitrosterview.js';
import { openWeaponRoster } from '../src/weaponrosterview.js';
import { STYLES } from '../src/moves.js';
import { outfitOf } from '../src/outfits.js';
import { P } from '../src/body.js';
import { createSim, newCommand, stepSim } from '../src/sim.js';
import { armourBench, BENCH_GROUND_SETS, BENCH_KITS, similarUnits, unitBench, weaponBench } from '../src/testbench.js';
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

/** A bench's world as main.js testBench makes it (newBoutSteps' setup), stepped `seconds` with nobody played. */
function runBench(bench, seconds, seed = 5) {
  const entries = [{ inputs: normaliseInputs(structuredClone(bench.player)), corner: 'red' }, ...bench.opponents.map((inputs) => ({ inputs: normaliseInputs(structuredClone(inputs)), corner: 'blue' }))];
  const setup = { mode: 'versus', scenario: null, muster: null, entries, seed, place: bench.place, general: null, groundWeapons: bench.groundWeapons };
  const world = createSim(setup);
  const orders = newOrders();
  let blueSwung = 0;
  for (let index = 0; index < seconds * 60; index += 1) {
    const command = newCommand();
    command.mode = 'versus';
    command.standStill = bench.opponentMode === 'passive' ? 'blue' : '';
    stepSim(world, command, orders);
    for (const fighter of world.fighters) if (fighter.corner === 'blue' && fighter.punch) blueSwung += 1;
  }
  return { world, blueSwung };
}

test('Test armour: both men wear the set, a weapon of each kind lies behind the player, the other stands still', () => {
  for (const id of ['knight/sallet', 'samurai/open', 'legionary/own', 'mingBrigandine/bell']) {
    const bench = armourBench(armourEntry(id));
    assert.equal(worn(bench.player), id);
    assert.equal(bench.opponents.length, 1);
    assert.equal(worn(bench.opponents[0]), id);
    assert.equal(bench.opponentMode, 'passive');
    assert.ok(bench.groundWeapons.length >= 5, id);
    for (const key of bench.groundWeapons) assert.ok(WEAPONS[key], key);
  }
  assert.deepEqual(armourBench(armourEntry('samurai/open')).groundWeapons, BENCH_GROUND_SETS.japan);
  for (const set of Object.values(BENCH_GROUND_SETS)) for (const key of set) assert.ok(WEAPONS[key], key);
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

test('Test unit: the opponent is one of the nearest in rating, drawn anew each time', () => {
  const roster = unitRoster();
  const entry = unitEntry('plate@england') ?? roster[0];
  const near = similarUnits(entry, roster);
  assert.ok(near.length > 1 && !near.includes(entry));
  const farthest = Math.max(...near.map((other) => Math.abs(Math.log(other.rating / entry.rating))));
  const nearerLeftOut = roster.filter((other) => other !== entry && other.rating && !near.includes(other) && Math.abs(Math.log(other.rating / entry.rating)) < farthest - 1e-9);
  assert.deepEqual(nearerLeftOut, []);
  const foes = new Set();
  for (let seed = 1; seed <= 12; seed += 1) {
    const bench = unitBench(entry, roster, seeded(seed));
    assert.ok(near.some((other) => other.id === bench.foe));
    assert.equal(bench.opponentMode, 'fight');
    assert.equal(bench.player.style, entry.inputs.style);
    foes.add(bench.foe);
  }
  assert.ok(foes.size > 1, 'different seeds, different opponents');
});

test('the benches fight headless: the ground weapons lie behind the player, the still men never swing', () => {
  const armour = runBench(armourBench(armourEntry('knight/sallet')), 4);
  const red = armour.world.fighters.find((fighter) => fighter.corner === 'red');
  const blue = armour.world.fighters.find((fighter) => fighter.corner === 'blue');
  const loose = armour.world.debris.filter((debris) => debris.kind === 'weapon' && debris.offered);
  assert.equal(loose.length, BENCH_GROUND_SETS.europe.length);
  const facing = [blue.x[P.pelvis * 3] - red.x[P.pelvis * 3], blue.x[P.pelvis * 3 + 2] - red.x[P.pelvis * 3 + 2]];
  for (const debris of loose) assert.ok(Number.isFinite(debris.x[1]));
  assert.ok(loose.every((debris) => (debris.x[0] - red.x[P.pelvis * 3]) * facing[0] + (debris.x[2] - red.x[P.pelvis * 3 + 2]) * facing[1] < 0), 'behind him');
  assert.equal(armour.blueSwung, 0);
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
