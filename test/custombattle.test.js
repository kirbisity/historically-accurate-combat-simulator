import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normaliseInputs, P } from '../src/body.js';
import { canRide, isMounted } from '../src/horses.js';
import { createWorld } from '../src/physics.js';
import { WARRIORS } from '../src/roster.js';
import { inZone, MUSTER, musterLevel, roomFor, unitOf } from '../src/muster.js';
import { changeBattle, CUSTOM_BATTLE, customFactions, customLevel, customSetup, customUnitsOf, firstBattle, groundCaps, matchEnemy, readCustomBattle, rollSide, settleBattle, sideCost, writeCustomBattle } from '../src/custombattle.js';
import { manCost } from '../src/armycost.js';

const memoryStorage = () => {
  const kept = new Map();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), kept };
};
const brokenStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
const men = (unit, count, at = [0, 0]) => Array.from({ length: count }, () => ({ unit, at }));

test('every faction offered has fighters, and each of its units makes a man of itself: on foot, and on horse for any man', () => {
  const factions = customFactions();
  assert.ok(factions.length >= 10, factions.map((faction) => faction.key).join());
  for (const { key } of factions) {
    const units = customUnitsOf(key);
    assert.ok(units.length, key);
    assert.equal(new Set(units.map((unit) => unit.id)).size, units.length, `${key}: unit ids are unique`);
    for (const unit of units) {
      const man = unit.make();
      assert.equal(unitOf(units, man)?.id, unit.id, `${key}: ${unit.id} is known again`);
      assert.equal(isMounted(man), unit.mounted, `${key}: ${unit.id} rides as it says`);
      if (unit.mounted) assert.ok(canRide(man), `${key}: ${unit.id} rides a horse his kit has`);
    }
  }
  // Every fighter of the roster is offered by a faction (factions.js), in its look where it gives him one.
  for (const warrior of WARRIORS) assert.ok(factions.some(({ key }) => customUnitsOf(key).some((unit) => unit.warrior?.split('@')[0] === warrior.key)), warrior.key);
  // The knight is one unit in each European faction's look, each a unit of its own there.
  for (const [faction, look] of [['england', 'plate@england'], ['france', 'plate@france'], ['empire', 'plate@empire']]) assert.ok(customUnitsOf(faction).some((unit) => unit.warrior === look), look);
  // Any man may be put on a horse (2026-11-13, the user's call), the Mexica on the Spaniards' kind; beasts and machines not.
  assert.ok(customUnitsOf('mexica').some((unit) => unit.mounted));
  assert.ok(customUnitsOf('primates').every((unit) => !unit.mounted));
});

test('a custom battle is a level on its chosen ground: its floor, its units, the caps, each man where he was put', () => {
  const battle = settleBattle({ map: 'sengoku', factions: { red: 'romans', blue: 'steppe' }, sides: { red: { men: men('legionary', 6, [-8, 1]) }, blue: { men: men('steppeArcher.horse', 4, [9, -2]) } } });
  const level = customLevel(battle);
  assert.equal(level.scene, 'sengoku');
  assert.deepEqual(level.arena, CUSTOM_BATTLE.maps.sengoku.arena);
  assert.deepEqual(level.caps, { side: 500, total: 500 }, 'the valley holds the whole 500');
  assert.deepEqual(level.sideNames, { red: 'Rome', blue: 'Mongols' }, 'the old steppe key the Mongols now');
  const cast = level.cast();
  assert.equal(cast.red.length, 6);
  assert.equal(cast.blue.length, 4);
  assert.ok(cast.blue.every(isMounted), 'the horse archers ride');
  assert.deepEqual(level.places.red[0], [-8, 1]);
});

test('a custom battle is fought from its setup: every man where he was put, the riders on their horses', () => {
  const battle = settleBattle({ map: 'field', factions: { red: 'knights', blue: 'japanese' }, sides: { red: { men: [...men('plate', 3, [-6, 0]), { unit: 'plate.horse', at: [-12, 8] }] }, blue: { men: men('ashigaruSpear', 4, [7, -3]) } } });
  const setup = customSetup(battle);
  const level = musterLevel(customLevel(setup.battle), setup);
  const cast = level.cast();
  const world = createWorld(['red', 'blue'].flatMap((corner) => cast[corner].map((inputs) => ({ inputs: normaliseInputs(structuredClone(inputs)), corner }))), { seed: 2, arena: level.arena, formation: level.formation });
  assert.equal(world.fighters.length, 8);
  const rider = world.fighters.find((fighter) => fighter.corner === 'red' && fighter.mount);
  assert.ok(rider, 'the knight on horse rides');
  for (const fighter of world.fighters) {
    const at = [fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2]];
    const wanted = fighter.mount ? [-12, 8] : fighter.corner === 'red' ? [-6, 0] : [7, -3];
    assert.ok(Math.hypot(at[0] - wanted[0], at[1] - wanted[1]) < 1.5, `${fighter.corner} at ${at.map((v) => v.toFixed(1))}, put at ${wanted}`);
  }
});

test('a battle is kept inside its bounds: the caps a side and in all, known ground and units, every man on his side\'s ground', () => {
  const big = settleBattle({ map: 'nowhere', factions: { red: 'knights', blue: 'atlantis' }, sides: { red: { men: [...men('plate', 60, [-5, 0]), ...men('ghost', 3)] }, blue: { men: men('oyoroi', 40, [5, 0]) } } });
  assert.equal(big.map, CUSTOM_BATTLE.first.map);
  assert.equal(big.factions.blue, CUSTOM_BATTLE.first.factions.blue);
  assert.equal(big.sides.red.men.length + big.sides.blue.men.length, 100, 'the first ground holds them all (no ghosts among the knights)');
  // A small ground: a side no more than its zone holds, both together no more than twice that.
  const crowded = settleBattle({ map: 'port', factions: { red: 'knights', blue: 'japanese' }, sides: { red: { men: men('plate', 100, [-5, 0]) }, blue: { men: men('oyoroi', 90, [5, 0]) } } });
  const port = groundCaps(customLevel(crowded));
  assert.ok(port.side < 100 && port.side >= CUSTOM_BATTLE.least.side, `the harbour: ${port.side} a side`);
  assert.equal(crowded.sides.red.men.length, port.side);
  assert.equal(crowded.sides.red.men.length + crowded.sides.blue.men.length, Math.min(port.total, port.side + 90));
  // Never under the caps every ground had before.
  for (const map of Object.keys(CUSTOM_BATTLE.maps)) {
    const caps = customLevel(settleBattle({ map, factions: CUSTOM_BATTLE.first.factions, sides: { red: { men: [] }, blue: { men: [] } } })).caps;
    assert.ok(caps.side >= CUSTOM_BATTLE.least.side && caps.total >= CUSTOM_BATTLE.least.total && caps.total <= 500, `${map}: ${JSON.stringify(caps)}`);
  }
  // (An old battle's `plate`, the knight's own unit, is England's look of him now: factions.js.)
  assert.ok(big.sides.red.men.every((man) => man.unit === 'plate@england'), 'no unit the faction has not');
  // A man put on the enemy's ground is brought back onto his own.
  const strayed = settleBattle({ map: 'town', factions: { red: 'knights', blue: 'japanese' }, sides: { red: { men: men('plate', 1, [40, 30]) }, blue: { men: men('oyoroi', 1, [-40, 0]) } }, lead: { corner: 'blue', index: 5 } });
  const level = customLevel(strayed);
  assert.ok(inZone(level, 'red', strayed.sides.red.men[0].at));
  assert.ok(inZone(level, 'blue', strayed.sides.blue.men[0].at));
  assert.equal(strayed.lead, null, 'a man played who is not there is nobody');
  // The setup screen's room under the caps: a side's, then both together's.
  assert.equal(roomFor({ caps: CUSTOM_BATTLE.least }, { red: 50, blue: 0 }, 'red', 5), 2);
  assert.equal(roomFor({ caps: CUSTOM_BATTLE.least }, { red: 40, blue: 28 }, 'blue', 5), 2);
  assert.equal(roomFor({}, { red: 10, blue: 50 }, 'red', 5), 5, 'a set battle: MUSTER.cap a side, no cap in all');
  assert.equal(roomFor({}, { red: MUSTER.cap, blue: 0 }, 'red', 1), 0);
});

test('the last custom battle is kept in the browser and comes back as it was; a browser that will not keep it, or a garbled memory, starts afresh', () => {
  const storage = memoryStorage();
  assert.deepEqual(readCustomBattle(storage), firstBattle(), 'a first visit');
  const battle = settleBattle({ map: 'cajamarca', factions: { red: 'ottomans', blue: 'chinese' }, sides: { red: { men: men('janissary', 5, [-5, 2]), formation: 'wedge' }, blue: { men: men('mingSpear', 7, [6, -1]), formation: 'hand' } }, lead: { corner: 'blue', index: 2 } });
  assert.ok(writeCustomBattle(battle, storage));
  assert.deepEqual(readCustomBattle(storage), battle);
  storage.setItem(CUSTOM_BATTLE.storageKey, '{not json');
  assert.deepEqual(readCustomBattle(storage), firstBattle());
  assert.equal(writeCustomBattle(battle, brokenStorage), false);
  assert.deepEqual(readCustomBattle(brokenStorage), firstBattle());
  assert.deepEqual(readCustomBattle(null), firstBattle());
});

test('a first visit has men on both sides; a new faction starts its side afresh; new ground draws both sides up on it', () => {
  const first = firstBattle();
  assert.ok(first.sides.red.men.length && first.sides.blue.men.length);
  const changed = changeBattle(first, { factions: { blue: 'gladiators' } });
  assert.deepEqual(changed.sides.red, first.sides.red, 'the side not changed is kept');
  assert.ok(changed.sides.blue.men.every((man) => customUnitsOf('gladiators').some((unit) => unit.id === man.unit)));
  const moved = changeBattle(changed, { map: 'port' });
  const level = customLevel(moved);
  for (const corner of ['red', 'blue']) {
    assert.equal(moved.sides[corner].men.length, changed.sides[corner].men.length);
    assert.ok(moved.sides[corner].men.every((man) => inZone(level, corner, man.at, 1e-9)), `${corner} on the port's floor`);
  }
});

test('the walls of Pyongyang: the battle\'s own wall, both sides drawn up before it, the place\'s weathers offered, the first by default', async () => {
  const { PYONGYANG_1593 } = await import('../src/story/battles/03-pyongyang.js');
  const { PYONGYANG_WEATHER } = await import('../src/places/pyongyang.js');
  const { changeBattle, firstBattle, customLevel, customWeathersOf } = await import('../src/custombattle.js');
  const battle = changeBattle(firstBattle(), { map: 'pyongyang' });
  const level = customLevel(battle);
  const walls = level.arena.works.walls[0].points;
  assert.equal(walls[0][0], PYONGYANG_1593.wall.x);
  assert.equal(level.arena.works.ditches[0].profile[1][1], PYONGYANG_1593.wall.height);
  // The ground under it is the place's own field, as the battle's is (feet land where the place draws it).
  const { pyongyangPlan } = await import('../src/places/pyongyang.js');
  assert.equal(level.arena.works.ground[0], pyongyangPlan().outside);
  assert.equal(level.arena.works.placeDraws, true);
  for (const corner of ['red', 'blue']) for (const man of battle.sides[corner].men) assert.ok(man.at[0] < PYONGYANG_1593.wall.x - 5, `${corner} stands before the wall (${man.at})`);
  const weathers = customWeathersOf('pyongyang');
  // (The night is the story's own, walked: not a weather of Battle Mode.)
  assert.deepEqual(weathers.map((weather) => weather.key).sort(), Object.keys(PYONGYANG_WEATHER).filter((key) => key !== 'night').sort());
  assert.equal(battle.weather, weathers[0].key);
  assert.equal(level.weather.town.name, 'snow');
  const hazy = changeBattle(battle, { weather: 'hazy' });
  assert.equal(customLevel(hazy).weather.town.name, 'hazy');
  assert.equal(changeBattle(hazy, { map: 'field' }).weather, null, 'a ground without weathers of its own has none');
  assert.equal(customLevel(changeBattle(hazy, { map: 'field' })).weather, undefined);
});

test('the Jiangnan canal town: the wokou battle\'s court on the place\'s square, its weathers offered, the first by default', async () => {
  const { CANAL_TOWN, CANAL_TOWN_WEATHER } = await import('../src/places/canaltown.js');
  const { wokouBattle } = await import('../src/story/battles/02-wokou.js');
  const { changeBattle, firstBattle, customLevel, customWeathersOf } = await import('../src/custombattle.js');
  const battle = changeBattle(firstBattle(), { map: 'canaltown' });
  const level = customLevel(battle);
  // The same place and floor as the battle (test/story-places.test.js holds the court clear, level paving).
  assert.equal(level.scene, wokouBattle.view.scene);
  assert.deepEqual(level.arena, CANAL_TOWN.court);
  for (const corner of ['red', 'blue']) for (const man of battle.sides[corner].men) assert.ok(Math.abs(man.at[0]) <= CANAL_TOWN.court.halfX && Math.abs(man.at[1]) <= CANAL_TOWN.court.halfZ, `${corner} stands on the court (${man.at})`);
  const weathers = customWeathersOf('canaltown');
  assert.deepEqual(weathers.map((weather) => weather.key).sort(), Object.keys(CANAL_TOWN_WEATHER).sort());
  assert.equal(weathers[0].key, Object.keys(CANAL_TOWN_WEATHER)[0]);
  assert.equal(level.weather.town.name, 'damp');
  assert.equal(customLevel(changeBattle(battle, { weather: 'rain' })).weather.town.name, 'rain');
});

test('a side\'s units are its period armies\' ranks first, then its named fighters', () => {
  const units = customUnitsOf('japanese');
  const firstWarrior = units.findIndex((unit) => unit.warrior);
  assert.ok(firstWarrior > 0 && units.slice(0, firstWarrior).every((unit) => unit.army && unit.rank && unit.style));
  assert.ok(units.slice(firstWarrior).every((unit) => unit.warrior));
  const yari = units.find((unit) => unit.id === 'east.samurai.yari');
  assert.equal(yari.make(0).style, 'yari');
  assert.notDeepEqual(yari.make(0).look, yari.make(1).look, 'each man of a rank his own');
  assert.deepEqual(yari.make(3), yari.make(3));
});

test('a first visit: the player\'s side a random army under its general, played; the enemy generated to cost as much', () => {
  const first = firstBattle();
  const red = first.sides.red.men;
  assert.equal(red.length, CUSTOM_BATTLE.first.men);
  assert.deepEqual(first.lead, { corner: 'red', index: red.findIndex((man) => man.leads) });
  assert.equal(red[first.lead.index].unit, 'plate@england', 'the English Knight his side\'s general');
  const blue = first.sides.blue.men;
  assert.equal(blue.filter((man) => man.leads).length, 1);
  assert.ok(['nanban', 'odachi'].includes(blue.find((man) => man.leads).unit));
  const cast = customLevel(first).cast();
  assert.ok(!cast.red[first.lead.index].leads, 'the man played holds his own weapon, not the standard');
  assert.ok(cast.blue.some((inputs) => inputs.leads), 'the enemy\'s general leads it');
  // The men costed are the men fought: the enemy no dearer than the player's side, and short of it by less than a man.
  const within = (battle) => {
    const [own, enemy] = [sideCost(battle, 'red'), sideCost(battle, 'blue')];
    const dearest = Math.max(...customLevel(battle).cast().blue.map((inputs) => manCost(inputs).total));
    assert.ok(enemy <= own + 1e-9 && own - enemy < 1.5 * dearest, `${own.toFixed(1)} against ${enemy.toFixed(1)}`);
  };
  within(first);
  assert.ok(first.sides.blue.generated && first.sides.red.generated);
  // The enemy's faction changed: generated again to the player's side's cost.
  const chinese = changeBattle(first, { factions: { blue: 'chinese' } });
  within(chinese);
  assert.deepEqual(chinese.lead, first.lead);
  // The player's side changed: a rolled enemy rolled again to its new cost; one set up by hand kept as it was.
  const romans = changeBattle(first, { factions: { red: 'romans' } });
  within(romans);
  assert.notDeepEqual(romans.sides.blue, first.sides.blue);
  assert.equal(romans.sides.red.men[romans.lead.index].unit, 'centurion');
  const byHand = settleBattle({ ...first, sides: { ...first.sides, blue: { ...first.sides.blue, generated: false } } });
  assert.deepEqual(changeBattle(byHand, { factions: { red: 'romans' } }).sides.blue, byHand.sides.blue);
  const edited = settleBattle({ ...first, sides: { ...first.sides, red: { ...first.sides.red, men: first.sides.red.men.slice(0, 6) } } });
  within(matchEnemy(edited));
  assert.equal(matchEnemy(byHand), byHand);
  // The same faction rolled again is another army.
  const again = changeBattle(changeBattle(first, { factions: { blue: 'chinese' } }), { factions: { blue: 'japanese' } });
  assert.notDeepEqual(again.sides.blue.men, first.sides.blue.men);
  assert.ok(again.rolls > first.rolls);
});

test('a side\'s unit edits are kept and made into its men: only that unit\'s men change, and the cost moves with them', () => {
  const battle = firstBattle();
  const unit = battle.sides.red.men[1].unit;
  const edited = settleBattle({ ...battle, sides: { ...battle.sides, red: { ...battle.sides.red, edits: { [unit]: { fed: 1, women: 1, bogus: 3 }, nobody: { fed: 'lots' } } } } });
  assert.deepEqual(edited.sides.red.edits, { [unit]: { fed: 1, women: 1 } });
  const before = customLevel(battle).cast().red;
  const after = customLevel(edited).cast().red;
  edited.sides.red.men.forEach((man, index) => {
    if (man.unit === unit) assert.equal(after[index].sex, 'female');
    else assert.deepEqual(after[index], before[index]);
  });
  const fed = (share) => sideCost(settleBattle({ ...battle, sides: { ...battle.sides, red: { ...battle.sides.red, edits: { [unit]: { fed: share } } } } }), 'red');
  assert.ok(fed(0) < fed(1), `${fed(0)} < ${fed(1)}`);
});

test('a man loaded from a saved setup fights as he was saved, even of a unit his faction lacks', () => {
  const battle = firstBattle();
  const stranger = { ...structuredClone(WARRIORS.find((warrior) => warrior.faction === 'romans').inputs), rosterKey: 'nobodyKnows', heightCm: 201, saved: true };
  const own = { ...battle.sides.red.men[0], inputs: { ...customLevel(battle).cast().red[0], heightCm: 150, saved: true } };
  const loaded = settleBattle({ ...battle, sides: { ...battle.sides, red: { ...battle.sides.red, men: [own, { unit: 'nobodyKnows', at: [-10, 0], inputs: stranger }] } } });
  assert.equal(loaded.sides.red.men.length, 2);
  const level = customLevel(loaded);
  const cast = level.cast().red;
  assert.equal(cast[0].heightCm, 150);
  assert.equal(cast[1].heightCm, 201);
  assert.ok(level.units.red.some((unit) => unit.id === 'nobodyKnows' && unit.saved));
  // (A man of an unknown unit with no inputs of his own is still dropped.)
  assert.equal(settleBattle({ ...battle, sides: { ...battle.sides, red: { men: [{ unit: 'nobodyKnows', at: [-10, 0] }] } } }).sides.red.men.length, 0);
});

test('the sliders are kept: the tier, and the enemy budget as a scale held to its bounds', () => {
  const battle = settleBattle({ ...firstBattle(), tier: 0.9, budgetScale: 99 });
  assert.equal(battle.tier, 0.9);
  assert.equal(battle.budgetScale, CUSTOM_BATTLE.budget[1]);
  assert.equal(settleBattle({ ...battle, tier: 'x', budgetScale: null }).budgetScale, 1);
});

test('Random rolls a side at the tier: the player\'s keeps its size and its general played, the enemy costs the player\'s cost times the budget', () => {
  const battle = settleBattle({ ...firstBattle(), tier: 0.2, budgetScale: 2 });
  const mine = rollSide(battle, 'red');
  assert.equal(mine.sides.red.men.length, battle.sides.red.men.length);
  assert.equal(mine.sides.red.generated, undefined);
  assert.equal(mine.lead?.corner, 'red');
  assert.ok(mine.sides.red.men[mine.lead.index].leads);
  const enemy = rollSide(battle, 'blue');
  assert.equal(enemy.sides.blue.generated, true);
  const target = 2 * sideCost(battle, 'red');
  assert.ok(sideCost(enemy, 'blue') <= target && sideCost(enemy, 'blue') > target * 0.8, `${sideCost(enemy, 'blue')} for ${target}`);
});

test('the enemy is matched to the budget scale, and left alone while the player\'s side has nobody', () => {
  const battle = settleBattle({ ...firstBattle(), budgetScale: 0.5 });
  const matched = matchEnemy(battle);
  assert.ok(sideCost(matched, 'blue') <= sideCost(battle, 'red') * 0.5 + 1);
  const empty = settleBattle({ ...battle, lead: null, sides: { ...battle.sides, red: { men: [] } } });
  assert.equal(matchEnemy(empty), empty);
});
