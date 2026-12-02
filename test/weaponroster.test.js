import test from 'node:test';
import assert from 'node:assert/strict';
import { weaponCost } from '../src/armycost.js';
import { KIT_ARMS } from '../src/loadout.js';
import { CUSTOM_STYLE_KEYS, STYLES } from '../src/moves.js';
import { offeredShields, offeredWeapons, WEAPON_ROSTER_KINDS, weaponRoster } from '../src/weaponroster.js';
import { UI_TABLES } from '../src/i18n/ui.js';
import { setLang, tname } from '../src/i18n.js';
import { rosterButtons, withRosterDom } from './rosterdom.js';

test('the weapon roster lists every weapon and shield the builders offer, once', () => {
  const ids = weaponRoster().map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const key of CUSTOM_STYLE_KEYS) {
    const style = STYLES[key];
    if (style.weapon) assert.ok(ids.includes(style.weapon), `${key}'s ${style.weapon}`);
    if (style.offWeapon) assert.ok(ids.includes(style.offWeapon), `${key}'s ${style.offWeapon}`);
    if (style.shield) assert.ok(ids.includes(`shield/${style.shield}`), `${key}'s ${style.shield}`);
  }
  for (const arms of Object.values(KIT_ARMS)) for (const key of [...arms.second, ...(arms.third ?? [])]) assert.ok(ids.includes(key), key);
  assert.deepEqual(ids, [...offeredWeapons(), ...offeredShields().map((key) => `shield/${key}`)]);
});

test('every weapon has its kind, period, people and figures', () => {
  for (const entry of weaponRoster()) {
    assert.ok(WEAPON_ROSTER_KINDS.includes(entry.kind), `${entry.id} kind ${entry.kind}`);
    assert.ok(entry.era && entry.faction, entry.id);
    assert.ok(entry.kg > 0 && entry.length > 0, `${entry.id} figures`);
    assert.ok(['one', 'two', 'hybrid'].includes(entry.hands), `${entry.id} hands ${entry.hands}`);
  }
  const of = (id) => weaponRoster().find((entry) => entry.id === id);
  assert.equal(of('longsword').kind, 'sword');
  assert.equal(of('halberd').kind, 'polearm');
  assert.equal(of('warhammer').kind, 'blunt');
  assert.equal(of('longbow').kind, 'bow');
  assert.equal(of('matchlock').kind, 'firearm');
  assert.equal(of('shield/heater').kind, 'shield');
  assert.ok(weaponRoster().filter((entry) => entry.blurb).length > weaponRoster().length * 0.7, 'most have a description');
});

test('the weapon price is armycost.js weaponCost on the man who carries it, in silver PPP', () => {
  for (const entry of weaponRoster()) {
    assert.equal(entry.price, weaponCost(entry.shield ? 'shield' : entry.key, entry.pricedOn), entry.id);
    assert.ok(Number.isFinite(entry.price) && entry.price > 0, entry.id);
  }
  const of = (id) => weaponRoster().find((entry) => entry.id === id);
  // A crossbow costs more than a pike of its time, a modern rifle more than either.
  assert.ok(of('crossbow').price > of('pike').price);
  assert.ok(of('rifle').price > of('crossbow').price);
});

test('the weapon roster words and names are in English and Chinese', () => {
  const keys = Object.values(UI_TABLES).flatMap((table) => Object.entries(table)).filter(([key]) => key.startsWith('roster.weapons.'));
  assert.ok(keys.length > 10);
  for (const [key, words] of keys) assert.ok(words.en && words.zh, key);
  setLang('zh');
  try {
    for (const entry of weaponRoster()) {
      assert.notEqual(tname(entry.name), entry.name, `${entry.id}: ${entry.name} has a Chinese name`);
      if (entry.blurb) assert.ok(entry.blurb.en && entry.blurb.zh, entry.id);
    }
  } finally {
    setLang('en');
  }
});

test('the weapon roster as a picker: tapping a weapon hands it to onPick and closes the page', async () => {
  await withRosterDom(async (dom) => {
    const { openWeaponRoster } = await import('../src/weaponrosterview.js');
    let picked = null;
    openWeaponRoster({ only: ['longsword', 'dagger', 'shortSword'], chosen: 'dagger', onPick: (entry) => { picked = entry; } });
    const page = dom.body.children[0];
    assert.ok(page.className.includes('picking'));
    const buttons = rosterButtons(page);
    assert.deepEqual(buttons.map((button) => button.dataset.id), ['longsword', 'dagger', 'shortSword']);
    assert.ok(buttons[1].className.includes(' chosen'));
    buttons[2].onclick();
    assert.equal(picked.key, 'shortSword');
    assert.equal(dom.body.children.length, 0);
    // Browsing: every entry shown.
    openWeaponRoster();
    assert.equal(rosterButtons(dom.body.children[0]).length, weaponRoster().length);
    dom.body.children[0].remove();
  });
});
