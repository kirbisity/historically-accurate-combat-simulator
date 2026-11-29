import { test } from 'node:test';
import assert from 'node:assert/strict';
import { customUnitsOf } from '../src/custombattle.js';
import { WARRIORS } from '../src/roster.js';
import { deleteSetup, loadSavedSetup, savedSetups, saveSetup, SAVED_SETUPS, setupCode, setupFromCode } from '../src/savedsetups.js';

/** A browser store stand-in. */
function memoryStorage() {
  const kept = new Map();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: (key) => kept.delete(key) };
}

const units = customUnitsOf('knights');
const rank = units.find((unit) => unit.army);
const named = units.find((unit) => unit.warrior);
const sideOf = () => ({
  faction: 'knights',
  men: [
    ...Array.from({ length: 20 }, (_, index) => ({ unit: rank.id, inputs: rank.make(index), at: [4 + (index % 5) * 1.2, -3 + Math.floor(index / 5) * 1.01] })),
    { unit: named.id, inputs: named.make(0), at: [12.34, 0], leads: true },
  ],
  edits: { [rank.id]: { fed: 0.25, women: 0.1 } },
});

test('a code reads back as the setup it was made from: every man\'s full inputs, places to 5 cm, the general, the edits', () => {
  const side = sideOf();
  const code = setupCode(side);
  assert.ok(code.startsWith(SAVED_SETUPS.mark));
  assert.match(code, /^[A-Za-z0-9._-]+$/);
  const back = setupFromCode(code);
  assert.equal(back.faction, 'knights');
  assert.deepEqual(back.edits, side.edits);
  assert.equal(back.men.length, side.men.length);
  back.men.forEach((man, index) => {
    assert.equal(man.unit, side.men[index].unit);
    assert.deepEqual(man.inputs, side.men[index].inputs);
    assert.ok(Math.abs(man.at[0] - side.men[index].at[0]) <= 0.025 && Math.abs(man.at[1] - side.men[index].at[1]) <= 0.025);
    assert.equal(Boolean(man.leads), Boolean(side.men[index].leads));
  });
  // Shorter than the setup written out plainly.
  assert.ok(code.length < JSON.stringify(side).length / 2, `${code.length} against ${JSON.stringify(side).length}`);
});

test('a man who lacks something his unit\'s first man has comes back without it', () => {
  const side = sideOf();
  delete side.men[3].inputs.accessories;
  side.men[0].inputs.accessories = ['crest'];
  const back = setupFromCode(setupCode(side));
  assert.equal('accessories' in back.men[3].inputs, false);
  assert.deepEqual(back.men[0].inputs.accessories, ['crest']);
});

test('a bad code is no setup, never an error', () => {
  const code = setupCode(sideOf());
  for (const bad of ['', 'nonsense', SAVED_SETUPS.mark, `${SAVED_SETUPS.mark}!!!`, code.slice(0, code.length / 2), `${code.slice(0, 40)}x${code.slice(41)}`, code.replace(SAVED_SETUPS.mark, 'HS9.'), null, undefined, 42]) {
    assert.doesNotThrow(() => setupFromCode(bad));
    const back = setupFromCode(bad);
    // (A corrupted code may by chance still read; if it does it is a whole setup, not a broken one.)
    if (back !== null) assert.ok(Array.isArray(back.men));
  }
  assert.equal(setupFromCode('nonsense'), null);
  assert.equal(setupFromCode(code.slice(0, code.length / 2)), null);
});

test('a setup saved under a name loads back; a saved man keeps his saved inputs after his roster entry changes', () => {
  const storage = memoryStorage();
  const side = sideOf();
  assert.equal(saveSetup('  Vanguard ', side, storage), true);
  assert.deepEqual(Object.keys(savedSetups(storage)), ['Vanguard']);
  assert.equal(savedSetups(storage).Vanguard.men, 21);
  const entry = WARRIORS.find((warrior) => warrior.key === named.warrior);
  const height = entry.inputs.heightCm;
  try {
    entry.inputs.heightCm = height + 30;
    const back = loadSavedSetup('Vanguard', storage);
    const general = back.men.find((man) => man.leads);
    assert.equal(general.inputs.heightCm, side.men.at(-1).inputs.heightCm);
    assert.notEqual(general.inputs.heightCm, named.make(0).heightCm);
  } finally {
    entry.inputs.heightCm = height;
  }
  assert.equal(loadSavedSetup('Nobody', storage), null);
  deleteSetup('Vanguard', storage);
  assert.deepEqual(savedSetups(storage), {});
  assert.equal(saveSetup('', side, storage), false);
});

test('a store that cannot be read or written is no setups, not an error', () => {
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.deepEqual(savedSetups(broken), {});
  assert.equal(saveSetup('A', sideOf(), broken), false);
  assert.equal(loadSavedSetup('A', broken), null);
});
