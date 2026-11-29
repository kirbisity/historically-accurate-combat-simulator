import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armyCost, manCost } from '../src/armycost.js';
import { isMounted } from '../src/horses.js';
import { STYLES } from '../src/moves.js';
import { factionOf, outfitOf } from '../src/outfits.js';
import { seededRandom } from '../src/physics.js';
import { WARRIORS } from '../src/roster.js';
import { ARMIES } from '../src/scenarios.js';
import { FACTION_ARMIES, FACTION_ERAS, GENERALS, generalsOf, gradeShares, RANDOM_ARMY, randomArmy, retainerOf } from '../src/randomarmy.js';

const FIELD = { halfX: 45, halfZ: 30 };
const ROLLED = ['chinese', 'japanese', 'knights', 'manchu', 'ottomans', 'romans', 'steppe', 'law', 'gladiators', 'mexica', 'ring'];
const share = (army, grade) => army.grades.filter((each) => each === grade).length / (army.cast.length - 1);
const plated = (inputs) => outfitOf(inputs).spec.metal === 'hardenedSteel';

test('the factions\' armies are ARMIES\', and every period has a general and a retainer the builder can make', () => {
  assert.deepEqual(FACTION_ARMIES.chinese, ['ming', 'qi', 'coast', 'koxinga', 'han']);
  for (const [faction, armies] of Object.entries(FACTION_ARMIES)) for (const army of armies) assert.ok(ARMIES[army], `${faction}: ${army}`);
  assert.equal(GENERALS.chinese.general, 'ironManBlade');
  assert.equal(GENERALS.chinese.retainer, 'mingGuandao');
  assert.equal(GENERALS.japanese.general, 'nanban');
  assert.equal(GENERALS.japanese.alt, 'odachi');
  assert.equal(GENERALS.knights.general, 'plate');
  assert.deepEqual(GENERALS.manchu, { general: 'bayara', retainer: 'bayara' });
  for (const faction of Object.keys(FACTION_ERAS)) assert.ok(retainerOf(faction), faction);
  for (const faction of ['ring', 'primates', 'machines']) assert.ok(WARRIORS.some((each) => each.key === generalsOf(faction).general), faction);
});

test('tier 0: no elite man but the general; levies the most', () => {
  for (const faction of ROLLED) {
    for (let seed = 1; seed <= 6; seed += 1) {
      const army = randomArmy(faction, { men: 30, tier: 0, random: seededRandom(seed), mapArena: FIELD });
      assert.equal(army.cast.length, 30);
      assert.equal(army.grades[0], 'general');
      assert.ok(!army.grades.includes('elite'), `${faction} ${seed}: ${army.units.join()}`);
    }
  }
});

test('tier 1: still a mix, elite a quarter at most; full plate rare but with the English of 1415', () => {
  for (const faction of ROLLED) {
    for (const men of [8, 20, 60]) {
      for (let seed = 1; seed <= 4; seed += 1) {
        const army = randomArmy(faction, { men, tier: 1, random: seededRandom(seed), mapArena: FIELD });
        assert.ok(share(army, 'elite') <= RANDOM_ARMY.eliteMost, `${faction} ${men} ${seed}: ${share(army, 'elite')}`);
        // (A period of one kind of man, the riflemen of the infantry, can be nothing else.)
        const era = FACTION_ERAS[faction]?.find((each) => each.key === army.era);
        const kinds = era ? era.armies.flatMap((key) => Object.values(ARMIES[key].ranks).flatMap((rank) => rank.styles)).length : Infinity;
        if (kinds > 1) assert.ok(new Set(army.units.slice(1)).size > 1, `${faction} ${men} ${seed}: a mix`);
      }
    }
  }
  const lords = randomArmy('knights', { men: 60, tier: 1, era: 'hundredYears', core: 'lords', random: seededRandom(2), mapArena: FIELD });
  assert.ok(lords.cast.slice(1).filter(plated).length <= RANDOM_ARMY.plateShare * 59, 'plate rare among the lords\' men');
  const england = randomArmy('knights', { men: 60, tier: 1, era: 'hundredYears', core: 'england', random: seededRandom(2), mapArena: FIELD });
  const plateShare = england.cast.slice(1).filter(plated).length / 59;
  assert.ok(plateShare > RANDOM_ARMY.plateShare && plateShare <= RANDOM_ARMY.eliteMost, `the English men-at-arms: ${plateShare.toFixed(2)}`);
});

test('a higher tier is a better army: more of the line and the elite, fewer levies', () => {
  const at = (tier) => randomArmy('chinese', { men: 60, tier, era: 'lateMing', core: 'ming', random: seededRandom(3), mapArena: FIELD });
  const [low, high] = [at(0), at(1)];
  assert.ok(share(low, 'levy') > share(high, 'levy'));
  assert.ok(armyCost(high.cast) > armyCost(low.cast));
  const shares = gradeShares(1, new Set(['levy', 'line', 'elite']));
  assert.ok(Math.abs(shares.levy + shares.line + shares.elite - 1) < 1e-9);
  assert.deepEqual(gradeShares(0, new Set(['line', 'elite'])), { levy: 0, line: 1, elite: 0 }, 'an army with no levies: its line');
});

test('the katana is rarely a samurai\'s main weapon: 15% at most over 200 rolls', () => {
  let samurai = 0;
  let katana = 0;
  for (let seed = 1; seed <= 200; seed += 1) {
    const army = randomArmy('japanese', { men: 30, tier: 1, random: seededRandom(seed), mapArena: FIELD });
    for (const inputs of army.cast.slice(1)) {
      if (!['samurai', 'samuraiTosei'].includes(inputs.outfit?.kind)) continue;
      samurai += 1;
      if (inputs.style === 'katana') katana += 1;
    }
  }
  assert.ok(samurai > 200, `${samurai} samurai`);
  assert.ok(katana / samurai <= 0.15, `${katana} of ${samurai} with the katana`);
});

test('the general leads, centre-back; the shooters before the line, the horse on its wings', () => {
  for (const corner of ['red', 'blue']) {
    const army = randomArmy('chinese', { men: 40, tier: 0.8, era: 'lateMing', core: 'ming', random: seededRandom(5), mapArena: FIELD, corner });
    const sign = corner === 'red' ? -1 : 1;
    const back = (index) => sign * army.places[index][0];
    assert.equal(army.lead, 0);
    assert.equal(army.cast[0].leads, true);
    assert.ok(army.cast.slice(1).every((inputs) => !inputs.leads), 'one leads');
    assert.ok(army.cast.every((_, index) => index === 0 || back(index) < back(0)), `${corner}: the general behind them all`);
    assert.equal(army.places[0][1], 0, 'in the middle');
    const roles = army.cast.map((inputs) => (isMounted(inputs) ? 'horse' : STYLES[inputs.style]?.ranged ? 'shot' : 'foot'));
    const of = (role) => roles.map((each, index) => (each === role && index ? index : null)).filter((index) => index !== null);
    assert.ok(of('shot').length && of('horse').length && of('foot').length, roles.join());
    assert.ok(Math.max(...of('shot').map(back)) < Math.min(...of('foot').map(back)), 'the shooters in front');
    const widest = Math.max(...of('foot').map((index) => Math.abs(army.places[index][1])));
    assert.ok(of('horse').every((index) => Math.abs(army.places[index][1]) > widest), 'the horse outside the foot');
  }
});

test('a faction with no period army rolls from its named fighters', () => {
  for (const faction of ['gladiators', 'ring', 'mexica', 'primates', 'machines']) {
    assert.equal(FACTION_ARMIES[faction], undefined);
    const army = randomArmy(faction, { men: 15, tier: 0.6, random: seededRandom(4), mapArena: FIELD });
    assert.equal(army.cast.length, 15);
    assert.equal(army.era, null);
    for (const inputs of army.cast) {
      assert.ok(WARRIORS.some((each) => each.key === inputs.rosterKey && each.faction === faction), `${faction}: ${inputs.rosterKey}`);
      assert.equal(factionOf(inputs), faction);
    }
    // (A legend is one man: the general, if anyone.)
    assert.ok(army.cast.slice(1).every((inputs) => !WARRIORS.find((each) => each.key === inputs.rosterKey).legend), faction);
  }
});

test('deterministic for a seed; another seed another army', () => {
  const roll = (seed) => randomArmy('knights', { men: 25, tier: 0.5, random: seededRandom(seed), mapArena: FIELD });
  assert.deepEqual(roll(9), roll(9));
  assert.notDeepEqual(roll(9).units, roll(10).units);
});

test('a budget buys men until the next would pass it', () => {
  const budget = 400;
  const army = randomArmy('japanese', { budget, tier: 0.5, random: seededRandom(6), mapArena: FIELD });
  assert.ok(armyCost(army.cast) <= budget);
  // The same roll without the budget: the same men, and one more passes it.
  const more = randomArmy('japanese', { men: army.cast.length + 1, tier: 0.5, random: seededRandom(6), mapArena: FIELD });
  assert.deepEqual(more.cast.slice(0, army.cast.length), army.cast);
  assert.ok(armyCost(more.cast) > budget);
  assert.ok(budget - armyCost(army.cast) < manCost(more.cast.at(-1)).total, 'within one man\'s cost');
  // A dearer army buys fewer men for the same silver.
  const knights = randomArmy('knights', { budget, tier: 0.5, random: seededRandom(6), mapArena: FIELD });
  assert.ok(knights.cast.length < army.cast.length);
});

test('the retainer: the Iron Man\'s general\'s retainers, the daimyō\'s samurai, plate for plate, Bayara for the Bayara', () => {
  assert.equal(retainerOf('chinese').rosterKey, 'mingGuandao');
  assert.equal(retainerOf('manchu').rosterKey, 'bayara');
  const samurai = retainerOf('japanese');
  assert.ok(['samurai', 'samuraiTosei'].includes(samurai.outfit.kind) && samurai.style === 'yari', `${samurai.outfit.kind} ${samurai.style}`);
  assert.ok(plated(retainerOf('knights')), 'a knight in plate');
  for (const faction of Object.keys(FACTION_ERAS)) assert.ok(!retainerOf(faction).leads, `${faction}: a retainer leads nobody`);
  // On horse with a general on horse; the same each time for the same guard, another man for the next.
  const rider = { ...structuredClone(WARRIORS.find((each) => each.key === 'plate').inputs), mounted: true };
  assert.ok(isMounted(retainerOf('knights', rider)));
  assert.ok(!isMounted(retainerOf('knights')));
  assert.deepEqual(retainerOf('knights', null, 1), retainerOf('knights', null, 1));
  assert.notDeepEqual(retainerOf('knights', null, 1), retainerOf('knights', null, 2));
  // A general of another period has its retainers: the Han general's are Han horse, not the Ming's.
  const han = randomArmy('chinese', { men: 5, era: 'han', random: seededRandom(1), mapArena: FIELD });
  assert.equal(han.cast[0].rosterKey, 'hanCrossbow');
  assert.equal(retainerOf('chinese', han.cast[0]).rankUnit, 'han.horse.dao');
});
