// Regions and factions (src/factions.js): two levels, every roster fighter placed, a shared unit in each faction's look.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from '../src/body.js';
import { ARMY_THEMES } from '../src/armythemes.js';
import { manCost } from '../src/armycost.js';
import { FACTION_ALIASES, FACTION_REGIONS, POLITIES, POLITY_KEYS, cardKeyOf, homePolityOf, polityKey, polityOfMan, politiesIn, REGION_ALIASES, REGION_KEYS, regionKey } from '../src/factions.js';
import { EMBLEM_INDEX } from '../src/emblems-data.js';
import { emblemSpec, emblemHtml, sideFactionOf } from '../src/emblems.js';
import { OUTFITS, outfitOf } from '../src/outfits.js';
import { portraitPrint } from '../src/portraits.js';
import { CARDS, cardByKey, WARRIORS } from '../src/roster.js';
import { ARMIES } from '../src/scenarios.js';
import { entryRanks, randomArmy } from '../src/randomarmy.js';
import { seededRandom } from '../src/physics.js';

const ERAS = ['ancient', 'medieval', 'earlyModern', 'modern', 'beasts'];

test('every faction is in a region, with a period, prices, a label, an icon and a blurb in both languages', () => {
  for (const key of REGION_KEYS) assert.ok(politiesIn(key).length, `${key} has factions`);
  for (const [key, spec] of Object.entries(POLITIES)) {
    assert.ok(FACTION_REGIONS[spec.region], `${key}: region`);
    assert.ok(ERAS.includes(spec.era), `${key}: era ${spec.era}`);
    assert.ok(spec.label && spec.glyph && spec.blurb.en && spec.blurb.zh, key);
    assert.ok(spec.periods.length, `${key}: a period`);
    if (spec.theme) assert.ok(ARMY_THEMES[spec.theme.main] && (!spec.theme.alt || ARMY_THEMES[spec.theme.alt]), `${key}: theme`);
    for (const period of spec.periods) {
      assert.ok(period.key && period.label && Array.isArray(period.units), `${key}: ${period.key}`);
      for (const entry of period.armies ?? []) assert.ok(entryRanks(entry).length, `${key}: ${entry}`);
    }
    for (const preset of spec.presets ?? []) assert.ok(PRESETS[preset], `${key}: preset ${preset}`);
  }
});

test('every roster fighter is in a faction, and every faction names only roster fighters', () => {
  const units = new Set(CARDS.map((card) => card.unit));
  for (const warrior of WARRIORS) {
    assert.ok(units.has(warrior.key), warrior.key);
    assert.equal(warrior.faction, homePolityOf(warrior.key), warrior.key);
  }
  for (const spec of Object.values(POLITIES)) for (const period of spec.periods) for (const unit of period.units) assert.ok(WARRIORS.some((warrior) => warrior.key === unit), unit);
  assert.equal(new Set(CARDS.map((card) => card.key)).size, CARDS.length, 'card keys unique');
});

test('the user\'s placements: the Iron Pagoda with the banners and the Green Standard; Guan Yu with the Han; the Oirats with the Mongols; the martial arts civilian', () => {
  const factionOfUnit = (unit) => CARDS.find((card) => card.unit === unit).faction;
  for (const unit of ['ironPagoda', 'bayara', 'bannerArcher', 'greenStandard']) assert.equal(factionOfUnit(unit), 'jurchen', unit);
  assert.equal(CARDS.find((card) => card.unit === 'ironPagoda').period, 'jin');
  assert.equal(CARDS.find((card) => card.unit === 'bayara').period, 'laterJin');
  assert.equal(factionOfUnit('guanYu'), 'han');
  assert.equal(factionOfUnit('esen'), 'mongols');
  assert.equal(factionOfUnit('cuman'), 'cumans');
  for (const unit of ['wuxia', 'shaolin', 'taichi', 'martialArtist']) assert.equal(factionOfUnit(unit), 'street', unit);
  assert.equal(POLITIES.street.region, 'nonHistorical');
  assert.equal(factionOfUnit('maximus'), 'gladiators');
  assert.equal(POLITIES.gladiators.region, 'europe');
  assert.equal(factionOfUnit('legionary'), 'romans');
  assert.equal(POLITIES.ottomans.region, 'westAsia');
  assert.equal(POLITIES.orders.label, 'Crusader Orders');
  assert.ok(!Object.values(POLITIES).some((spec) => spec.label === 'Knights'), 'no faction is "Knights"');
});

test('the knight is one unit with a look per faction: its own card, name and design, the stats of its kit', () => {
  const looks = ['plate@england', 'plate@france', 'plate@empire', 'plate@genoa', 'plate@orders'].map(cardByKey);
  assert.ok(looks.every(Boolean));
  assert.equal(new Set(looks.map((card) => card.title)).size, looks.length, 'a name each');
  assert.equal(new Set(looks.map((card) => portraitPrint(card.inputs))).size, looks.length, 'a picture each');
  const base = WARRIORS.find((warrior) => warrior.key === 'plate');
  for (const card of looks) {
    assert.equal(card.unit, 'plate');
    assert.equal(card.inputs.outfit.kind, 'knight');
    // Nothing but the look: body, training, weapon the same man's.
    for (const field of ['heightCm', 'calories', 'exercise', 'style', 'sex', 'frame', 'skill']) assert.equal(card.inputs[field], base.inputs[field], `${card.key}: ${field}`);
  }
  // The English and the French the same harness (the hounskull set), so the same stats; only their colours differ.
  const [english, french] = looks;
  assert.deepEqual(outfitOf(english.inputs).spec.protection, outfitOf(french.inputs).spec.protection);
  assert.equal(english.inputs.outfit.theme, 'english');
  assert.equal(french.inputs.outfit.theme, 'french');
  // The same rules elsewhere: the Swiss halberdier is the Landsknecht's in the Swiss colours.
  assert.equal(cardByKey('halberdier@swiss').inputs.outfit.design, WARRIORS.find((warrior) => warrior.key === 'halberdier').inputs.outfit.design);
  assert.ok(OUTFITS.knight.designs[english.inputs.outfit.design]);
});

test('old faction keys stand for a faction now; a man\'s faction is his card\'s, his rank\'s army\'s, else his kit\'s people\'s', () => {
  assert.deepEqual(FACTION_ALIASES, { knights: 'england', chinese: 'ming', manchu: 'jurchen', steppe: 'mongols', napoleonic: 'britain', martialArts: 'street' });
  for (const key of ['japanese', 'ottomans', 'gladiators', 'ring', 'romans', 'mexica', 'inca', 'law', 'street', 'goths', 'parthians', 'primates', 'machines']) assert.equal(polityKey(key), key);
  assert.equal(polityKey('atlantis'), null);
  assert.equal(polityOfMan({ rosterKey: 'plate@france' }), 'france');
  assert.equal(polityOfMan({ rosterKey: 'plate' }), 'england');
  assert.equal(polityOfMan({ rankUnit: 'france1503.swiss.pike' }), 'swiss');
  assert.equal(polityOfMan({ rankUnit: 'france1503.gendarme.lance' }), 'france');
  assert.equal(polityOfMan(PRESETS.bayara), 'jurchen');
  assert.equal(cardKeyOf('plate', 'france'), 'plate@france');
  assert.equal(cardKeyOf('joan', 'france'), 'joan');
});

test('a faction\'s look costs what the man costs: the price is his kit\'s and his body\'s', () => {
  const base = manCost(WARRIORS.find((warrior) => warrior.key === 'plate').inputs).total;
  assert.ok(Math.abs(manCost(cardByKey('plate@empire').inputs).total - base) < 1e-9);
  assert.ok(Math.abs(manCost(cardByKey('plate@orders').inputs).total - base) < 1e-9);
});

test('every faction with a period army or fighters rolls a random army; the Swiss under their halberdier with their pikes', () => {
  for (const key of POLITY_KEYS) {
    const army = randomArmy(key, { men: 8, random: seededRandom(3) });
    assert.ok(army.cast.length > 0, key);
  }
  const swiss = randomArmy('swiss', { men: 8, random: seededRandom(1) });
  assert.equal(swiss.units[0], 'halberdier@swiss');
  assert.ok(swiss.units.slice(1).every((unit) => unit.startsWith('france1503.swiss.')), swiss.units.join());
  assert.ok(Object.keys(ARMIES).length);
});

test('the regions are the user\'s sheet of 2026-11-30: Gladiators in Europe, one Non-historical region of five factions (six with the hypothetical Kirbisity, 2026-12-03)', () => {
  assert.deepEqual(REGION_KEYS, ['europe', 'eastAsia', 'steppe', 'westAsia', 'americas', 'nonHistorical']);
  assert.equal(FACTION_REGIONS.steppe.label, 'Central Asia');
  assert.deepEqual(politiesIn('nonHistorical'), ['street', 'ring', 'law', 'machines', 'optimal', 'primates']);
  assert.deepEqual(politiesIn('nonHistorical').map((key) => POLITIES[key].label), ['Civilians', 'Ring sports', 'Modern', 'Machines', 'Kirbisity', 'Primates']);
  assert.equal(POLITIES.frenchEmpire.label, 'Napoleonic France');
  // Old region keys still name a region (a save, a code), and an old faction key its faction.
  for (const old of ['civilian', 'modern', 'wild']) assert.equal(regionKey(old), 'nonHistorical', old);
  assert.equal(regionKey('europe'), 'europe');
  assert.equal(regionKey('atlantis'), null);
  assert.ok(Object.keys(REGION_ALIASES).every((key) => !FACTION_REGIONS[key]));
  assert.equal(polityKey('martialArts'), 'street');
});

test('every faction and region has an accent colour and an emblem in the sheet, or a drawn shield with its charge', () => {
  const cells = new Set(EMBLEM_INDEX.keys);
  const hex = /^#[0-9A-F]{6}$/i;
  for (const [key, spec] of Object.entries(FACTION_REGIONS)) {
    assert.match(spec.colour, hex, key);
    assert.ok(cells.has(spec.emblem), `${key}: ${spec.emblem}`);
  }
  for (const [key, spec] of Object.entries(POLITIES)) {
    assert.match(spec.colour, hex, key);
    if (spec.emblem === null) assert.ok(spec.charge, `${key}: a charge on its shield`);
    else assert.ok(cells.has(spec.emblem), `${key}: ${spec.emblem}`);
    for (const period of spec.periods) if (period.emblem) assert.ok(cells.has(period.emblem), `${key}.${period.key}`);
  }
  // Only Russia waits for an emblem of its own; the hypothetical Optimal is a drawn shield by design.
  assert.deepEqual(POLITY_KEYS.filter((key) => !POLITIES[key].emblem), ['russia', 'optimal']);
  assert.equal(emblemSpec('region:wild').cell, 'region-nonHistorical', 'an old region key');
  assert.equal(emblemSpec('knights').cell, 'england', 'an old faction key');
  assert.equal(emblemSpec('japanese', 'wokou').cell, 'wokou', 'a period\'s own');
  assert.equal(emblemSpec('atlantis'), null);
  assert.match(emblemHtml('russia'), /drawn-shield/);
  assert.match(emblemHtml('england', { ring: 'blue' }), /ringed ring-blue/);
  assert.equal(emblemHtml('atlantis'), '');
  assert.equal(sideFactionOf([{ rosterKey: 'plate@france' }, { rosterKey: 'joan' }, { rosterKey: 'plate' }]), 'france');
  assert.equal(sideFactionOf([]), null);
});
