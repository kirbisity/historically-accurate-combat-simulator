import { test } from 'node:test';
import assert from 'node:assert/strict';
import { customUnitsOf } from '../src/custombattle.js';
import { cardByKey } from '../src/roster.js';
import { deleteSetup, loadSavedSetup, savedFighters, saveFighter, savedSetups, saveSetup, SAVED_SETUPS, setupCode, setupFromCode } from '../src/savedsetups.js';

/** A browser store stand-in. */
// A code of three men (a knight and two longbowmen) as the game made them before the factions were split by region, faction `knights`.
const OLD_CODE = 'HS1.PYiOwiHQxFgiM0DERrNxpM5oOhzEUGMsDPZ9gx1gZbLYiOBsMJ0igsgBuMJtig6ERON5iNhlEBLhkOOkSERzMp4hJtMMumpoMsNh5DNsDGI3HEGMxyk0oEUfORnkQiMNRgYzGETPBlORjNM3gYwFw2pAiMc8N5yNJliI6Gg0GQ1gxzOh5nspNhvNxnOZ3tBkmpzNZpNhssAuG9xpxvN5ris2wRuKl5ppsoM0gxoMJpORTul2ERtNJkJl5M8-zRyIZvvByhIjMY5MNwqRmMNdnhI1EJMRlMJyv8TPJl1Ws3ZsOsUi4iN51OhmNM0HUAyF_lMLy01MlrhpusHK2xjtZztFqtkcjx1k4iLsGORvudbJZlPMJj0g5PsjhmxZ0IRvHdEkkUxCRFXplRzGgIGkXoYn_Tt3VyThOk8VJP2WUNRQ3DJSVLepKUnGQaXpTVVEoDINlZVtXVfDpYQ4ihZVnWla0DDQMQwVhNmeU2DYAXJgmEYYNGJXhjGOYEaWRZNOhliGI2YahnV1jwdYQCJmWbcRaGuDIYQxl4ME1bVtxsblm0JG6S3BcNq5bSlmR6GVhXKcxznQY51EJfsbx0g92XbGd3Q6DJ3xjeEc3jjN5nsCJ7nwHJ8n0Sme39f8Ih9F2jFEDpG1YDMLFYVgMX5QVcUFqGpAsXGG4Ch4ImSG0IH-HdwmtRcMKZH0';

function memoryStorage() {
  const kept = new Map();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, String(value)), removeItem: (key) => kept.delete(key) };
}

const units = customUnitsOf('england');
const rank = units.find((unit) => unit.army);
const named = units.find((unit) => unit.warrior);
const sideOf = () => ({
  faction: 'england',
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
  assert.equal(back.faction, 'england');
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
  const entry = cardByKey(named.warrior);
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

test('a code made before the factions were split by region still loads, its old faction the one it stands for now', () => {
  // (Made with the old key as codes then carried it: `knights` is England now, `manchu` the Jurchen-Manchu, factions.js FACTION_ALIASES.)
  const back = setupFromCode(setupCode({ ...sideOf(), faction: 'knights' }));
  assert.equal(back.faction, 'england');
  assert.equal(back.men.length, 21);
  assert.equal(back.men.at(-1).unit, named.id);
  assert.equal(setupFromCode(setupCode({ ...sideOf(), faction: 'manchu' })).faction, 'jurchen');
  assert.equal(setupFromCode(setupCode({ ...sideOf(), faction: 'chinese' })).faction, 'ming');
  // A code someone saved before today, pasted back in: its men and its faction.
  const saved = setupFromCode(OLD_CODE);
  assert.equal(saved.faction, 'england');
  assert.ok(saved.men.length > 0 && saved.men.every((man) => typeof man.inputs.style === 'string'));
});

test('My fighters: a fighter saved under his title (a free name when taken) reads back whole, beside the setups but apart from them', () => {
  const storage = memoryStorage();
  saveSetup('my army', sideOf(), storage);
  const inputs = named.make(0);
  assert.equal(saveFighter({ inputs, title: 'Sir Copy', faction: 'england', mounted: true }, storage), 'Sir Copy');
  assert.equal(saveFighter({ inputs, title: 'Sir Copy', faction: 'england' }, storage), 'Sir Copy 2');
  const kept = savedFighters(storage);
  assert.deepEqual(kept.map((each) => each.name).sort(), ['Sir Copy', 'Sir Copy 2']);
  const first = kept.find((each) => each.name === 'Sir Copy').fighter;
  assert.equal(first.title, 'Sir Copy');
  assert.equal(first.mounted, true);
  assert.deepEqual(first.inputs, inputs);
  // (The setup screen's list leaves the fighters out: they are marked so.)
  assert.deepEqual(Object.entries(savedSetups(storage)).filter(([, entry]) => !entry.fighter).map(([name]) => name), ['my army']);
  deleteSetup('Sir Copy', storage);
  assert.deepEqual(savedFighters(storage).map((each) => each.name), ['Sir Copy 2']);
  assert.equal(saveFighter({ inputs, title: 'x' }, { getItem: () => null, setItem: () => { throw new Error('full'); } }), null);
});
