// The drawn record (src/drawnrecord.js): what the presentation reads of the simulation. Drawing blended from the record is the
// blend of the world's own numbers, bit for bit, the reader reads the same, and the world is put back exactly after (the
// simulation untouched by drawing). Also a record's layout read back from its buffer alone, as the other side of a thread reads it.

import test from 'node:test';
import assert from 'node:assert/strict';
import { newOrders } from '../src/control.js';
import { createSim, newCommand, stepSim, worldHash } from '../src/sim.js';
import { blendDrawn, createDrawnRecord, drawnReader, fillDrawn, recordFrom, DRAWN_RECORD } from '../src/drawnrecord.js';
import { CUSTOM_BATTLE, customLevel, customSetup, customUnitsOf, freshSide, settleBattle } from '../src/custombattle.js';
import { musterLevel } from '../src/muster.js';
import { P } from '../src/body.js';

/** A custom battle's setup as main.js boxer.customBattle makes it: `men` a side, `horse` riders. */
function battleSetup(men = 4, horse = 1, seed = 1) {
  const map = 'field';
  const factions = { red: 'england', blue: 'japanese' };
  const sides = Object.fromEntries(['red', 'blue'].map((corner, index) => {
    const made = freshSide(map, factions[corner], corner, { men, tier: CUSTOM_BATTLE.first.tier, seed: seed * 2 + index });
    const riders = customUnitsOf(factions[corner]).filter((unit) => unit.mounted);
    const flanks = made.men.map((man, at) => at).filter((at) => !made.men[at].leads).sort((a, b) => Math.abs(made.men[b].at[1]) - Math.abs(made.men[a].at[1]));
    if (riders.length) flanks.slice(0, horse).forEach((at, nth) => { made.men[at] = { ...made.men[at], unit: riders[nth % Math.min(3, riders.length)].id }; });
    return [corner, made];
  }));
  const battle = settleBattle({ map, factions, sides, lead: null, tier: CUSTOM_BATTLE.first.tier });
  const muster = customSetup(battle);
  const level = musterLevel(customLevel(battle), muster);
  const cast = level.cast();
  const entries = [...cast.red.map((inputs) => ({ inputs, corner: 'red' })), ...cast.blue.map((inputs) => ({ inputs, corner: 'blue' }))];
  return { mode: 'level', entries, seed, place: level.scene, general: { corner: 'red', index: 0 }, battleMode: true, scenario: CUSTOM_BATTLE.key, muster, simQuality: 'high' };
}

const watchCommand = () => Object.assign(newCommand(), { mode: 'level', view: { eye: [0, -30], ahead: [0, 1], half: 0.9, at: [0, 0] } });

test("blending from the record is the blend of the world's own numbers, and put back exactly", () => {
  const setup = battleSetup(4, 1);
  const world = createSim(setup);
  const orders = newOrders();
  for (let index = 0; index < 30; index += 1) stepSim(world, watchCommand(), orders);
  const record = createDrawnRecord(world);
  fillDrawn(record, 'before', world);
  const then = world.fighters.map((fighter) => Float64Array.from(fighter.x));
  stepSim(world, watchCommand(), orders);
  const hash = worldHash(world);
  const now = world.fighters.map((fighter) => Float64Array.from(fighter.x));
  fillDrawn(record, 'now', world);
  const reader = drawnReader().set(record, 0.25, world);
  const restore = blendDrawn(record, world, 0.25);
  const out = [0, 0, 0];
  for (const fighter of world.fighters) {
    const expected = then[fighter.id].map((value, at) => value + (now[fighter.id][at] - value) * 0.25);
    assert.deepEqual(Array.from(fighter.x), Array.from(expected));
    reader.particle(fighter.id, P.head, out);
    assert.deepEqual(out, Array.from(expected.slice(P.head * 3, P.head * 3 + 3)));
  }
  restore();
  assert.equal(worldHash(world), hash, 'the world put back bit for bit');
});

test('a record read back from its buffer alone has the same layout and numbers', () => {
  const world = createSim(battleSetup(3, 1));
  const orders = newOrders();
  for (let index = 0; index < 20; index += 1) stepSim(world, watchCommand(), orders);
  const record = createDrawnRecord(world);
  fillDrawn(record, 'before', world);
  fillDrawn(record, 'now', world);
  const copy = recordFrom(structuredClone(record.buffer));
  assert.deepEqual(copy.counts, record.counts);
  for (const list of ['man', 'horse', 'debris', 'arrow', 'prop']) {
    for (const [name] of DRAWN_RECORD[list]) assert.deepEqual(Array.from(copy.now[list][name]), Array.from(record.now[list][name]), `${list}.${name}`);
  }
});
