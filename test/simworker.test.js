// The simulation's worker (src/simworker.js) and the page's mirror (src/simhost.js, src/drawnrecord.js), headless: the worker's
// answers called directly, as its thread would, and a mirror made from the same setup kept by what they post. The mirror must
// hold what the worker's world holds in every field the record carries, the worker's steps must be the page's own steps (the
// same world, bit for bit, as sim.js stepSim gives).

import test from 'node:test';
import assert from 'node:assert/strict';
import { newOrders } from '../src/control.js';
import { WARRIORS } from '../src/roster.js';
import { createSim, newCommand, stepSim, worldHash, SIM_STEP } from '../src/sim.js';
import { workerAnswer } from '../src/simworker.js';
import { applyDrawn, applyDrawnSlow, appendDrawnEvents, appendDrawnSounds, recordFrom, DRAWN_RECORD } from '../src/drawnrecord.js';
import { CUSTOM_BATTLE, customLevel, customSetup, customUnitsOf, freshSide, settleBattle } from '../src/custombattle.js';
import { musterLevel } from '../src/muster.js';

const inputsOf = (key) => structuredClone(WARRIORS.find((warrior) => warrior.key === key).inputs);
const duelSetup = () => ({ mode: 'sandbox', scenario: null, muster: null, entries: [{ inputs: inputsOf('plate'), corner: 'red' }, { inputs: inputsOf('tosei'), corner: 'blue' }], seed: 11, place: 'meadow', general: null });

/** A custom battle's setup as main.js boxer.customBattle makes it (tools/crowdbench.js mobileWorld): `men` a side, `horse` riders. */
function battleSetup(men = 10, horse = 2, seed = 1) {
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

const watchCommand = (mode = 'level') => Object.assign(newCommand(), { mode, view: { eye: [0, -30], ahead: [0, 1], half: 0.9, at: [0, 0] } });

/** The worker's answers, through structuredClone as a thread's messages go, the mirror kept by them. */
function runPair(setup, ticks, { seconds = SIM_STEP * 1.5, command = watchCommand(setup.mode) } = {}) {
  const host = { world: null, orders: newOrders(), accumulator: 0, pool: [], tracker: null, eventCursor: 0, soundCursor: 0 };
  const mirror = createSim(structuredClone(setup));
  const ready = structuredClone(workerAnswer(host, structuredClone({ kind: 'start', setup, hash: worldHash(mirror) })).message);
  assert.equal(ready.same, true, 'the worker made the same world from the setup');
  applyDrawnSlow(mirror, ready.slow);
  let last = null;
  for (let tick = 0; tick < ticks; tick += 1) {
    const { message } = workerAnswer(host, structuredClone({ kind: 'tick', seconds, command, orders: null, actions: [], ear: { x: 0, y: 1.6, z: 0, radius: 60 }, buffers: [] }));
    const packet = structuredClone(message);
    applyDrawnSlow(mirror, packet.slow);
    appendDrawnEvents(mirror, packet.events);
    appendDrawnSounds(mirror, packet.sounds);
    last = recordFrom(packet.buffer);
    applyDrawn(last, mirror);
  }
  return { host, mirror, record: last };
}

test('the worker steps the world as the page would: the same hash as stepSim step for step', () => {
  const setup = battleSetup(6, 1);
  const { host } = runPair(setup, 40, { seconds: SIM_STEP });
  const page = createSim(structuredClone(setup));
  const orders = newOrders();
  for (let index = 0; index < 40; index += 1) stepSim(page, watchCommand(), orders);
  // (The worker also judges the battle after each tick, as main.js tick does: the verdict is the world's.)
  assert.equal(worldHash(host.world), worldHash(page));
});

test("the mirror holds what the worker's world holds in every field the record carries", () => {
  const setup = battleSetup(8, 2);
  const { host, mirror } = runPair(setup, 240);
  const world = host.world;
  assert.equal(mirror.time, world.time);
  assert.equal(mirror.events.length, world.events.length);
  for (const fighter of world.fighters) {
    const copy = mirror.fighters[fighter.id];
    assert.deepEqual(Array.from(copy.x), Array.from(fighter.x), `man ${fighter.id}'s particles`);
    if (fighter.weapon?.dir) assert.deepEqual(copy.weapon.dir, fighter.weapon.dir, `man ${fighter.id}'s weapon`);
    assert.deepEqual([copy.yaw, ...copy.root], [fighter.yaw, ...fighter.root]);
    assert.equal(copy.detail, fighter.detail, `man ${fighter.id}'s tier`);
    for (const entry of DRAWN_RECORD.slow.man) {
      const path = Array.isArray(entry) ? entry[0] : entry;
      if (Array.isArray(entry) && (entry[1].skip || entry[1].identity || entry[1].only || entry[1].every)) continue;
      // (A reference to another of the world's objects is that side's own: the same horse by its place in the list.)
      if (path === 'mount') {
        assert.equal(copy.mount ? mirror.horses.indexOf(copy.mount) : -1, fighter.mount ? world.horses.indexOf(fighter.mount) : -1);
        continue;
      }
      const read = (object) => path.split('.').reduce((at, key) => (at === null || at === undefined ? at : at[key]), object);
      assert.deepEqual(JSON.parse(JSON.stringify(read(copy) ?? null)), JSON.parse(JSON.stringify(read(fighter) ?? null)), `man ${fighter.id}'s ${path}`);
    }
  }
  (world.horses ?? []).forEach((horse, index) => assert.deepEqual([...mirror.horses[index].at, mirror.horses[index].yaw], [...horse.at, horse.yaw]));
  assert.equal(mirror.debris.length, world.debris.length);
});

test('a duel through the worker: events and sounds reach the mirror in order', () => {
  const setup = duelSetup();
  const { host, mirror } = runPair(setup, 600, { command: Object.assign(newCommand(), { mode: 'sandbox', view: { eye: [0, -5], ahead: [0, 1], half: 0.6, at: [0, 0] } }) });
  assert.ok(host.world.events.length > 0, 'the duel made events');
  assert.deepEqual(mirror.events.map((event) => event.kind), host.world.events.map((event) => event.kind));
  assert.equal(mirror.soundsCount ?? 0, host.world.soundsCount ?? 0);
});
