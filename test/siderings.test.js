import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadRingsOn, ringHex, ringsBelong, ringStrength, saveRingsOn, SIDE_RINGS } from '../src/siderings.js';
import { GENERAL_MARK } from '../src/generalmark.js';

const memory = () => {
  const store = new Map();
  return { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)) };
};
const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };

test('the rings belong only in Battle Mode, never on a stage or in a story scene being filmed', () => {
  assert.equal(ringsBelong({ battleMode: true }), true);
  assert.equal(ringsBelong({ battleMode: false }), false);
  assert.equal(ringsBelong({}), false);
  assert.equal(ringsBelong(null), false);
  assert.equal(ringsBelong({ battleMode: true, stage: {} }), false);
  assert.equal(ringsBelong({ battleMode: true }, { filming: true }), false);
});

test('a man standing gets a full ring, a man down a fainter one, a man out, hidden, dormant or fled none', () => {
  assert.equal(ringStrength({ state: 'up' }), 1);
  assert.equal(ringStrength({ state: 'down' }), SIDE_RINGS.down);
  assert.ok(SIDE_RINGS.down > 0 && SIDE_RINGS.down < 1);
  assert.equal(ringStrength({ state: 'out' }), 0);
  assert.equal(ringStrength({ state: 'up', hidden: true }), 0, 'a ring would give the ambush away');
  assert.equal(ringStrength({ state: 'up', dormant: true }), 0);
  assert.equal(ringStrength({ state: 'up', fled: true }), 0);
  assert.equal(ringStrength(null), 0);
});

test('each side rings in the HUD colour its general\'s crown uses', () => {
  assert.equal(ringHex('red'), GENERAL_MARK.colour.red);
  assert.equal(ringHex('blue'), GENERAL_MARK.colour.blue);
  assert.notEqual(ringHex('red'), ringHex('blue'));
});

test('the rings are off by default, the choice is remembered, and blocked storage is survived', () => {
  const storage = memory();
  assert.equal(loadRingsOn(storage), false);
  saveRingsOn(true, storage);
  assert.equal(loadRingsOn(storage), true);
  saveRingsOn(false, storage);
  assert.equal(loadRingsOn(storage), false);
  assert.equal(loadRingsOn(blocked), false);
  assert.doesNotThrow(() => saveRingsOn(true, blocked));
  assert.equal(loadRingsOn(null), false);
});
