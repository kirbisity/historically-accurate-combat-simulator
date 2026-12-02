import test from 'node:test';
import assert from 'node:assert/strict';
import { manCost } from '../src/armycost.js';
import { customFactions, customUnitsOf } from '../src/custombattle.js';
import { CARDS, ratingOf } from '../src/roster.js';
import { UNIT_TYPES, unitRoster } from '../src/unitroster.js';
import { UI_TABLES } from '../src/i18n/ui.js';
import { POLITIES } from '../src/factions.js';
import { rosterButtons, withRosterDom } from './rosterdom.js';
import { UNIT_NOTES } from '../src/unitnotes.js';

test('the unit roster lists every faction fighter and every Battle Mode rank unit, once', () => {
  const ids = unitRoster().map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(unitRoster().filter((entry) => entry.source === 'fighter').map((entry) => entry.id), CARDS.map((card) => card.key));
  const ranks = new Set(customFactions().flatMap(({ key }) => customUnitsOf(key).filter((unit) => unit.army).map((unit) => unit.id)));
  assert.deepEqual(new Set(unitRoster().filter((entry) => entry.source === 'army').map((entry) => entry.id)), ranks);
});

test('every unit has its faction, period, type, kit, rating and cost', () => {
  for (const entry of unitRoster()) {
    assert.ok(POLITIES[entry.faction], `${entry.id} faction ${entry.faction}`);
    assert.ok(entry.era, entry.id);
    assert.ok(UNIT_TYPES.includes(entry.type), `${entry.id} type ${entry.type}`);
    assert.ok(Array.isArray(entry.kit.weapons), entry.id);
    assert.equal(entry.rating, ratingOf(entry.inputs), entry.id);
    // The cost is armycost.js manCost's total for one man of it: what Battle Mode's setup shows.
    assert.equal(entry.price, manCost(entry.inputs).total, entry.id);
    assert.ok(Number.isFinite(entry.price) && entry.price > 0, entry.id);
  }
  for (const type of UNIT_TYPES) assert.ok(unitRoster().some((entry) => entry.type === type), type);
  const of = (id) => unitRoster().find((entry) => entry.id === id);
  // A mounted knight costs more for a season than an archer on foot.
  assert.ok(of('lords.knight.longsword').price > 3 * of('england.archer.longbow').price);
  assert.equal(of('lords.knight.longsword').type, 'horse');
  assert.equal(of('england.archer.longbow').type, 'missile');
});

test('the unit roster words are in English and Chinese', () => {
  const keys = Object.values(UI_TABLES).flatMap((table) => Object.entries(table)).filter(([key]) => key.startsWith('roster.units.'));
  assert.ok(keys.length > 10);
  for (const [key, words] of keys) assert.ok(words.en && words.zh, key);
});

test('the unit roster as a picker: tapping a unit hands it to onPick and closes the page', async () => {
  await withRosterDom(async (dom) => {
    const { openUnitRoster } = await import('../src/unitrosterview.js');
    let picked = null;
    openUnitRoster({ only: (entry) => entry.faction === 'england' && entry.source === 'army', onPick: (entry) => { picked = entry; } });
    const page = dom.body.children[0];
    assert.ok(page.className.includes('picking'));
    const buttons = rosterButtons(page);
    assert.ok(buttons.length > 2);
    buttons[1].onclick();
    assert.equal(picked.faction, 'england');
    assert.ok(picked.inputs.style);
    assert.equal(dom.body.children.length, 0);
    openUnitRoster();
    assert.equal(rosterButtons(dom.body.children[0]).length, unitRoster().length);
    dom.body.children[0].remove();
  });
});

test('every unit has its own note, in English and Chinese, of a few sentences', () => {
  for (const entry of unitRoster()) {
    assert.ok(entry.note?.en && entry.note?.zh, entry.id);
    assert.ok(entry.note.en.length <= 300, `${entry.id}: ${entry.note.en.length} characters`);
  }
  // A note standing for another names one that is there; no note goes unused.
  for (const [key, note] of Object.entries(UNIT_NOTES)) if (typeof note === 'string') assert.ok(UNIT_NOTES[note] && typeof UNIT_NOTES[note] === 'object', key);
  const used = new Set(unitRoster().flatMap((entry) => [entry.id, entry.id.split('.').slice(0, 2).join('.')]));
  for (const key of Object.keys(UNIT_NOTES)) assert.ok(used.has(key), `unused note ${key}`);
});
