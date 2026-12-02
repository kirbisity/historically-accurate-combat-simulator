// A custom battle's side of several factions (custombattle.js `allies`): its units, its men's colours and guards, its
// random armies, its saved setups, and the battle fought.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FACTION_THEMES } from '../src/armythemes.js';
import { changeBattle, CUSTOM_BATTLE, customLevel, customSetup, freshSide, rollSide, settleBattle, sideFactions } from '../src/custombattle.js';
import { polityOfMan } from '../src/factions.js';
import { musterLevel } from '../src/muster.js';
import { noBetterKit } from '../src/armycost.js';
import { setupCode, setupFromCode } from '../src/savedsetups.js';
import { createSim, simLevel, SIM_STEP } from '../src/sim.js';
import { step } from '../src/physics.js';

const men = (unit, count, at, extra = {}) => Array.from({ length: count }, (_, index) => ({ unit, at: [at[0], at[1] + index * 1.1], ...extra }));
const empty = { red: { men: [] }, blue: { men: [] } };

/** England with France against Japan: `count` English longbowmen, `count` French knights (the first of them the general). */
function allied(lead = null, count = 3) {
  return settleBattle({
    map: 'field',
    factions: { red: 'england', blue: 'japanese' },
    allies: { red: ['france'], blue: [] },
    sides: { red: { men: [...men('england.archer.longbow', count, [-6, -8]), { unit: 'france1415.knight.longsword', at: [-11, 0], leads: true }, ...men('france1415.knight.longsword', count - 1, [-8, -8])] }, blue: { men: men('ashigaruSpear', 2 * count, [7, -10]) } },
    lead,
  });
}

test('a side holds its allies: known factions only, none twice nor its own, at most CUSTOM_BATTLE.allies; an old battle has none', () => {
  const settled = settleBattle({ map: 'field', factions: { red: 'england', blue: 'japanese' }, allies: { red: ['france', 'england', 'atlantis', 'france', 'goths', 'romans', 'huns', 'ming'], blue: 'ming' }, sides: empty });
  assert.deepEqual(settled.allies.red, ['france', 'goths', 'romans'].slice(0, CUSTOM_BATTLE.allies));
  assert.deepEqual(settled.allies.blue, []);
  assert.deepEqual(sideFactions(settled, 'red'), ['england', ...settled.allies.red]);
  assert.deepEqual(settleBattle({ map: 'field', factions: { red: 'england', blue: 'japanese' }, sides: empty }).allies, { red: [], blue: [] });
});

test('an allied side\'s units are its factions\' together, each man raised for his own, in his own faction\'s colours', () => {
  const battle = allied();
  assert.equal(battle.sides.red.men.length, 6, 'the French kept beside the English');
  const level = customLevel(battle);
  const ids = level.units.red.map((unit) => unit.id);
  assert.equal(new Set(ids).size, ids.length, 'unit ids unique');
  assert.ok(level.units.red.some((unit) => unit.faction === 'england') && level.units.red.some((unit) => unit.faction === 'france'));
  assert.deepEqual(level.units.blue.map((unit) => unit.faction).filter((key) => key !== 'japanese'), []);
  assert.equal(level.sideNames.red, 'England · France');
  assert.equal(level.factions.red, 'england', 'the emblem the side\'s own faction\'s');
  assert.deepEqual(level.allies, { red: ['france'], blue: [] });
  assert.deepEqual(level.themes.red, ['english', 'french']);
  const cast = level.cast().red;
  assert.deepEqual(cast.map(polityOfMan), ['england', 'england', 'england', 'france', 'france', 'france']);
  for (const inputs of cast) {
    const own = FACTION_THEMES[polityOfMan(inputs)];
    if (inputs.outfit.theme) assert.ok([own.main, own.alt].includes(inputs.outfit.theme), `${inputs.rankUnit}: ${inputs.outfit.theme}`);
  }
  assert.ok(cast.slice(3).every((inputs) => inputs.outfit.theme === 'french'), 'the French knights in France\'s colours');
  // Mustered for the fight (muster.js musterLevel dresses the side again), each man still in his own.
  const fought = musterLevel(level, customSetup(battle)).cast().red;
  assert.deepEqual(fought.map((inputs) => inputs.outfit.theme ?? null), cast.map((inputs) => inputs.outfit.theme ?? null));
});

test('allies added keep the side; an ally taken off takes his men, the man played found again; a side of none it had starts afresh', () => {
  const first = settleBattle({ map: 'field', factions: { red: 'england', blue: 'japanese' }, sides: { red: { men: men('england.archer.longbow', 3, [-6, 0]) }, blue: { men: men('ashigaruSpear', 6, [7, -3]) } }, lead: { corner: 'red', index: 2 } });
  const added = changeBattle(first, { allies: { red: ['france'] } });
  assert.deepEqual(added.allies.red, ['france']);
  assert.deepEqual(added.sides.red, first.sides.red, 'the English kept as they were');
  const battle = allied({ corner: 'red', index: 4 });
  const without = changeBattle(battle, { allies: { red: [] } });
  assert.equal(without.sides.red.men.length, 3);
  assert.ok(without.sides.red.men.every((man) => man.unit === 'england.archer.longbow'));
  assert.deepEqual(without.lead, { corner: 'red', index: 0 }, 'the Frenchman played gone: the side\'s first man');
  // The side's own faction taken off: the ally is its own now, his men kept.
  const french = changeBattle(battle, { factions: { red: 'france' }, allies: { red: [] } });
  assert.deepEqual(sideFactions(french, 'red'), ['france']);
  assert.equal(french.sides.red.men.length, 3);
  assert.deepEqual(french.lead, { corner: 'red', index: 1 }, 'the same Frenchman played');
  const fresh = changeBattle(battle, { factions: { red: 'romans' } });
  assert.deepEqual(sideFactions(fresh, 'red'), ['romans']);
  assert.ok(fresh.sides.red.men.length && fresh.sides.red.men.every((man) => customLevel(fresh).units.red.find((unit) => unit.id === man.unit)?.faction === 'romans'));
});

test('a random side of several factions: an army of each under one general, the enemy rolled again when its allies change', () => {
  const side = freshSide('field', ['england', 'france'], 'red', { men: 20, seed: 5 });
  assert.equal(side.men.length, 20);
  assert.equal(side.men.filter((man) => man.leads).length, 1);
  assert.equal(side.general, side.men.findIndex((man) => man.leads));
  const battle = settleBattle({ map: 'field', factions: { red: 'england', blue: 'japanese' }, allies: { red: ['france'], blue: [] }, sides: { red: side, blue: { men: [] } } });
  const level = customLevel(battle);
  const factions = new Set(battle.sides.red.men.map((man) => level.units.red.find((unit) => unit.id === man.unit).faction));
  assert.deepEqual([...factions].sort(), ['england', 'france']);
  // The game's enemy, given an ally, is rolled again of both.
  const rolled = rollSide({ ...battle, lead: { corner: 'red', index: side.general } }, 'blue');
  assert.ok(rolled.sides.blue.generated);
  const joined = changeBattle(rolled, { allies: { blue: ['ming'] } });
  const joinedLevel = customLevel(joined);
  const blue = new Set(joined.sides.blue.men.map((man) => joinedLevel.units.blue.find((unit) => unit.id === man.unit).faction));
  assert.deepEqual([...blue].sort(), ['japanese', 'ming']);
  // The same battle, the same armies.
  assert.deepEqual(changeBattle(rolled, { allies: { blue: ['ming'] } }), joined);
});

test('a saved setup keeps its side\'s allies; a code made before sides held several reads with none', () => {
  const battle = allied();
  const cast = customLevel(battle).cast().red;
  const side = { faction: 'england', allies: ['france'], edits: {}, men: battle.sides.red.men.map((man, index) => ({ unit: man.unit, inputs: cast[index], at: man.at, ...(man.leads ? { leads: true } : {}) })) };
  const back = setupFromCode(setupCode(side));
  assert.equal(back.faction, 'england');
  assert.deepEqual(back.allies, ['france']);
  assert.deepEqual(back.men.map((man) => man.inputs.polity), cast.map((inputs) => inputs.polity));
  assert.deepEqual(setupFromCode(setupCode({ ...side, allies: [] })).allies, []);
  const old = 'HS1.PYiOwiHQxFgiM0DERrNxpM5oOhzEUGMsDPZ9gx1gZbLYiOBsMJ0igsgBuMJtig6ERON5iNhlEBLhkOOkSERzMp4hJtMMumpoMsNh5DNsDGI3HEGMxyk0oEUfORnkQiMNRgYzGETPBlORjNM3gYwFw2pAiMc8N5yNJliI6Gg0GQ1gxzOh5nspNhvNxnOZ3tBkmpzNZpNhssAuG9xpxvN5ris2wRuKl5ppsoM0gxoMJpORTul2ERtNJkJl5M8-zRyIZvvByhIjMY5MNwqRmMNdnhI1EJMRlMJyv8TPJl1Ws3ZsOsUi4iN51OhmNM0HUAyF_lMLy01MlrhpusHK2xjtZztFqtkcjx1k4iLsGORvudbJZlPMJj0g5PsjhmxZ0IRvHdEkkUxCRFXplRzGgIGkXoYn_Tt3VyThOk8VJP2WUNRQ3DJSVLepKUnGQaXpTVVEoDINlZVtXVfDpYQ4ihZVnWla0DDQMQwVhNmeU2DYAXJgmEYYNGJXhjGOYEaWRZNOhliGI2YahnV1jwdYQCJmWbcRaGuDIYQxl4ME1bVtxsblm0JG6S3BcNq5bSlmR6GVhXKcxznQY51EJfsbx0g92XbGd3Q6DJ3xjeEc3jjN5nsCJ7nwHJ8n0Sme39f8Ih9F2jFEDpG1YDMLFYVgMX5QVcUFqGpAsXGG4Ch4ImSG0IH-HdwmtRcMKZH0';
  const oldBack = setupFromCode(old);
  assert.ok(oldBack);
  assert.deepEqual(oldBack.allies, []);
});

test('an allied side fights: the battle builds, the French general\'s guards are of France and no better kitted, and it runs', () => {
  const battle = allied({ corner: 'red', index: 10 }, 10);
  const setup = { mode: 'level', scenario: CUSTOM_BATTLE.key, muster: customSetup(battle), seed: 3, place: 'field', general: { corner: 'red', index: 10 }, battleMode: true };
  const level = simLevel(setup);
  const cast = level.cast();
  setup.entries = ['red', 'blue'].flatMap((corner) => cast[corner].map((inputs) => ({ inputs, corner })));
  const world = createSim(setup, level);
  const red = world.fighters.filter((fighter) => fighter.corner === 'red');
  const general = red[10];
  assert.equal(polityOfMan(general.body.inputs), 'france');
  const guards = world.fighters.filter((fighter) => fighter.guardOf === general.id);
  assert.ok(guards.length, 'the general has guards');
  for (const guard of guards) {
    assert.equal(polityOfMan(guard.body.inputs), 'france', `${guard.body.inputs.rankUnit ?? guard.body.inputs.rosterKey}`);
    assert.ok(noBetterKit(guard.body.inputs, general.body.inputs));
  }
  for (let at = 0; at < 3 / SIM_STEP; at += 1) step(world, SIM_STEP);
  assert.ok(world.time >= 2.9);
  assert.ok(world.fighters.every((fighter) => fighter.x.every(Number.isFinite)), 'every body still a body');
});
