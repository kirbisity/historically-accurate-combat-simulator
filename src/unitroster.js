// The unit roster's entries (unitrosterview.js shows them through the generic roster page, rosterview.js): every fighter the
// factions field (roster.js CARDS, Deadliest Warrior's men, each in his faction's look where it has one) and every rank of the
// factions' period armies that Battle Mode's setup offers as a unit (custombattle.js customUnitsOf), each with his faction and
// period, his type (foot, horse, missile), his kit (his armour's set, his weapons by slot, his shield), his rating
// (roster.js ratingOf) and what one of him cost for a season (armycost.js manCost's total, the figure the setup shows):
// nothing here is typed in by hand.

import { eraOf, manCost } from './armycost.js';
import { customFactions, customUnitsOf } from './custombattle.js';
import { armyTakes, POLITIES } from './factions.js';
import { isMounted } from './horses.js';
import { resolveArms } from './loadout.js';
import { STYLES } from './moves.js';
import { outfitOf, outfitSets } from './outfits.js';
import { CARDS, ratingOf } from './roster.js';
import { unitNote } from './unitnotes.js';

/** The roster's types of unit, in its filter's order. */
export const UNIT_TYPES = ['foot', 'horse', 'missile'];

/** A man's type: missile if his style shoots, else horse if he rides, else foot. */
export const unitType = (inputs) => (STYLES[inputs.style]?.ranged ? 'missile' : isMounted(inputs) ? 'horse' : 'foot');

/** His kit: his armour's set name, his weapons by slot (weapons.js keys, his first his style's) and his style's shield. */
function unitKit(inputs) {
  const worn = outfitOf(inputs);
  const set = outfitSets(worn.kind).find((each) => each.key === worn.set);
  const arms = resolveArms(inputs);
  return { armour: set?.name ?? worn.spec.label ?? null, weapons: [arms.first, arms.second, arms.third].filter(Boolean), shield: STYLES[inputs.style]?.shield ?? null };
}

/** A unit's entry from his inputs. */
function unitEntry({ id, source, name, faction, period, line, legend, inputs }) {
  return {
    id, source, name, faction, period, line, legend, inputs, era: eraOf(inputs), type: unitType(inputs), style: inputs.style,
    kit: unitKit(inputs), rating: ratingOf(inputs), price: manCost(inputs).total, note: unitNote(id),
  };
}

/** The period (factions.js POLITIES[faction].periods entry) whose armies take this rank. */
const rankPeriod = (faction, army, rank) => POLITIES[faction]?.periods.find((period) => (period.armies ?? []).some((entry) => armyTakes(entry, army, rank)))?.key ?? null;

let unitEntries = null;
/**
 * Every unit: the factions' fighters (CARDS order), then the period armies' ranks (Battle Mode's factions in order, each rank
 * once, under the first faction that fields it): { id (a card key, or 'army.rank.style'), source ('fighter' | 'army'), name
 * (a rank's: [rank, style] where the rank fights in several), note (unitnotes.js: who he was, { en, zh }, or null),
 * faction, period (its faction's period key), line, legend, inputs (one man of it), era, type (UNIT_TYPES), style, kit
 * ({ armour, weapons, shield }), rating (or null), price (silver oz PPP for a season: manCost total) }.
 */
export function unitRoster() {
  if (unitEntries) return unitEntries;
  const fighters = CARDS.map((card) => unitEntry({ id: card.key, source: 'fighter', name: card.title, faction: card.faction, period: card.period, line: card.line, legend: card.legend ?? null, inputs: card.inputs }));
  const seen = new Set(fighters.map((entry) => entry.id));
  const ranks = customFactions().flatMap(({ key }) => customUnitsOf(key).filter((unit) => unit.army && !seen.has(unit.id) && seen.add(unit.id))
    .map((unit) => unitEntry({ id: unit.id, source: 'army', name: unit.label.split(' · '), faction: key, period: rankPeriod(key, unit.army, unit.rank), line: null, legend: null, inputs: unit.make(0) })));
  unitEntries = [...fighters, ...ranks];
  return unitEntries;
}
