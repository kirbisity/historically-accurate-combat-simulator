// The Mongol wars' battles (scenarios.js MOHI, AIN_JALUT, TUMU): their casts as the history has them, their armies for the
// setup screen, their air, their colours and their place in Battle Mode's list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BATTLE_THEMES, sameLook } from '../src/armythemes.js';
import { battleBranches } from '../src/battlebranches.js';
import { hungarian, mamluk, steppeWarrior } from '../src/cast.js';
import { kitRides } from '../src/horses.js';
import { MUSTER, unitOf, unitsOf } from '../src/muster.js';
import { factionOf } from '../src/outfits.js';
import { seededRandom } from '../src/physics.js';
import { climateOf } from '../src/physics/heat.js';
import { ARMIES, battleOf, SCENARIOS } from '../src/scenarios.js';

const LEVELS = ['mohi', 'ainJalut', 'tumu'];
const GUNS = ['matchlock', 'flintlock', 'threeEyed', 'handgun', 'rifle'];

test('the three battles: each side under the cap, one general a side and the right one, every man of a unit of its armies', () => {
  const generals = { mohi: ['Béla IV', 'Batu'], ainJalut: ['Qutuz', 'Kitbuqa'], tumu: ['Zhu Qizhen, the Zhengtong Emperor', 'Esen Taishi'] };
  for (const key of LEVELS) {
    const level = battleOf(key);
    const sides = level.cast(seededRandom(3));
    ['red', 'blue'].forEach((corner, index) => {
      assert.ok(sides[corner].length >= 24 && sides[corner].length <= MUSTER.cap, `${key} ${corner}: ${sides[corner].length}`);
      assert.deepEqual(sides[corner].filter((man) => man.leads).map((man) => man.name), [generals[key][index]], `${key} ${corner}`);
      const units = unitsOf(level, corner);
      for (const man of sides[corner]) assert.ok(unitOf(units, man), `${key} ${corner}: ${man.name} (${man.outfit.kind}, ${man.style})`);
    });
  }
});

test('the steppe rides: every Mongol and Oirat on his horse, most of them horse archers in the deel', () => {
  for (const key of LEVELS) {
    const steppe = battleOf(key).cast(seededRandom(1)).blue;
    assert.ok(steppe.every((man) => man.mounted && factionOf(man) === 'steppe'), key);
    assert.ok(steppe.filter((man) => man.outfit.kind === 'steppeLight' && man.style === 'steppeBow').length >= steppe.length * 0.5, key);
  }
  assert.ok(kitRides(steppeWarrior(seededRandom(2), 'spear', 'heavy', { mounted: true })));
  // (Mounted only when asked: the Last Gate's companions walk, as before.)
  assert.equal(steppeWarrior(seededRandom(2), 'spear', 'heavy').mounted, undefined);
});

test('the numbers as the history has them, as near as the game\'s scale goes', () => {
  const sides = Object.fromEntries(LEVELS.map((key) => [key, battleOf(key).cast(seededRandom(1))]));
  // Mohi: about even. Ain Jalut: the Mamluks the more. Tumu: the Ming two to one and more, with hardly a horse.
  assert.ok(Math.abs(sides.mohi.red.length - sides.mohi.blue.length) <= 6);
  assert.ok(sides.ainJalut.red.length >= 1.3 * sides.ainJalut.blue.length);
  assert.ok(sides.tumu.red.length >= 2 * sides.tumu.blue.length);
  assert.ok(sides.tumu.red.filter((man) => man.mounted).length <= 4);
  // Béla's knights ride, his foot walk; the Mamluks all ride, in mail and plate.
  assert.ok(sides.mohi.red.filter((man) => man.mounted).every((man) => man.outfit.kind === 'templar' && man.outfit.design === 3), 'mail, not plate, in 1241');
  assert.ok(sides.mohi.red.filter((man) => man.outfit.kind === 'footman').every((man) => !man.mounted));
  assert.ok(sides.ainJalut.red.every((man) => man.mounted));
  assert.ok(sides.ainJalut.red.filter((man) => man.outfit.kind === 'ottomanHeavy').length >= 12, 'a core of Mamluks among the light horse');
});

test('no gun before its time: none at Mohi or Ain Jalut, and no matchlock in 1449 (the hand gun only)', () => {
  for (const key of ['mohi', 'ainJalut']) for (const corner of ['red', 'blue']) for (const unit of unitsOf(battleOf(key), corner)) assert.ok(!GUNS.includes(unit.style), `${key}: ${unit.id}`);
  for (const unit of unitsOf(battleOf('tumu'), 'red')) assert.ok(!['matchlock', 'flintlock'].includes(unit.style), unit.id);
  assert.ok(battleOf('tumu').cast(seededRandom(1)).red.some((man) => man.style === 'nu'), 'the crossbow');
});

test('the new men: the Mamluk and the Hungarian, each built as his people', () => {
  const trooper = mamluk(seededRandom(4), 'steppeBow', 'trooper', { mounted: true });
  assert.equal(trooper.outfit.kind, 'ottomanHeavy');
  assert.ok(trooper.outfit.design <= 2, 'mail and plate with the chichak, not the krug of great plates');
  assert.ok(kitRides(trooper));
  assert.equal(hungarian(seededRandom(4), 'lance', 'knight', { mounted: true }).outfit.kind, 'templar');
  assert.equal(hungarian(seededRandom(4), 'crossbow').outfit.kind, 'footman');
  for (const army of ['mongols', 'oirats', 'hungary1241', 'mamluks', 'ming1449']) assert.ok(ARMIES[army], army);
});

test('each fought in its own air; the sides can be told apart; the battles listed under the Mongol wars', () => {
  assert.ok(climateOf(SCENARIOS.mohi.climate).air < 12, 'an April dawn by the Sajó');
  assert.ok(climateOf(SCENARIOS.ainJalut.climate).air > 25, 'a Levantine September');
  assert.ok(climateOf(SCENARIOS.tumu.climate).air > 22, 'the dry late summer at Tumu');
  for (const key of LEVELS) assert.ok(!sameLook(BATTLE_THEMES[key].red[0], BATTLE_THEMES[key].blue[0]), key);
  const branch = battleBranches().find((entry) => entry.key === 'mongols');
  assert.deepEqual(branch.battles, LEVELS);
});
