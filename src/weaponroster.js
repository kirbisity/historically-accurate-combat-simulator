// The weapon roster's entries (weaponrosterview.js shows them through the generic roster page, rosterview.js): every weapon
// the builders offer (the styles' weapons and second hands, moves.js CUSTOM_STYLE_KEYS, and the kits' belt and saddle
// weapons, loadout.js KIT_ARMS) and every shield a style carries, each with its figures as weapons.js has them (length,
// weight, hands, the harm of its swing and its thrust, a gun's or bow's shots), its description (the style that fights with
// it: stylenotes.js), the people and period of the man who carries it, its kind, and its price in silver (PPP) from
// armycost.js weaponCost: nothing here is typed in by hand.

import { PRESETS } from './body.js';
import { eraOf, weaponCost } from './armycost.js';
import { KIT_ARMS, resolveArms } from './loadout.js';
import { CUSTOM_STYLE_KEYS, STYLES } from './moves.js';
import { factionOf } from './outfits.js';
import { CARDS } from './roster.js';
import { STYLE_NOTES } from './stylenotes.js';
import { SHIELDS, WEAPON_KEYS, WEAPONS } from './weapons.js';

/** The roster's kinds of weapon, in its filter's order (the builder's words, builder.kind.*, and the roster's own for a shield). */
export const WEAPON_ROSTER_KINDS = ['sword', 'polearm', 'blunt', 'bow', 'firearm', 'shield'];

// A weapon this long overall (m) with no sword's guard is fought from a shaft (a halberd, a pitchfork), whatever its head.
const POLE_LENGTH = 1.8;

/**
 * A weapon's kind (WEAPON_ROSTER_KINDS), read from its own data as the builder's weapon picker reads a style's (pickgroups.js),
 * and a long guardless edged weapon (a halberd) among the polearms.
 */
export function weaponRosterKind(key) {
  const weapon = WEAPONS[key];
  // (A thrown spear or dart, the pilum and the atlatl's, is a spear.)
  if (weapon.ranged && !weapon.shot?.thrown && !weapon.shot?.dart) return weapon.bow || weapon.shot?.bolt ? 'bow' : 'firearm';
  if (weapon.ranged) return 'polearm';
  if (weapon.art === 'artSpear' || weapon.art === 'artWheel') return 'polearm';
  const blunt = (weapon.harm?.swing?.blunt ?? 0) > (weapon.harm?.swing?.cut ?? 0);
  if (!blunt && !weapon.crossGuard && weapon.length + (weapon.handle ?? 0) > POLE_LENGTH) return 'polearm';
  return blunt ? 'blunt' : 'sword';
}

/** The weapon keys the builders offer, in weapons.js order: the styles' weapons and second hands, and the kits' carried ones. */
export function offeredWeapons() {
  const offered = new Set();
  for (const key of CUSTOM_STYLE_KEYS) for (const weapon of [STYLES[key].weapon, STYLES[key].offWeapon]) if (weapon) offered.add(weapon);
  for (const arms of Object.values(KIT_ARMS)) for (const weapon of [...arms.second, ...(arms.third ?? [])]) offered.add(weapon);
  return WEAPON_KEYS.filter((key) => offered.has(key));
}

/** The shields the builders' styles carry, in weapons.js order. */
export const offeredShields = () => Object.keys(SHIELDS).filter((key) => CUSTOM_STYLE_KEYS.some((style) => STYLES[style].shield === key));

/**
 * The man a weapon is priced on and placed by (his people and period): the first roster fighter (in his kit) who fights with
 * it, else the first who carries it, else the first builder character fighting with it, else the builder's default man with it in a kit that carries it.
 */
function weaponCarrier(styles, carries) {
  const card = CARDS.find((each) => styles.includes(each.inputs.style)) ?? CARDS.find((each) => carries(each.inputs));
  if (card) return card.inputs;
  const preset = Object.values(PRESETS).find((inputs) => styles.includes(inputs.style));
  if (preset) return preset;
  const kit = Object.keys(KIT_ARMS).find((kind) => carries({ ...PRESETS.contender, outfit: { kind, design: 0 }, mounted: true }));
  return { ...structuredClone(PRESETS.contender), style: styles[0] ?? PRESETS.contender.style, ...(kit ? { outfit: { kind: kit, design: 0 } } : {}) };
}

/** A description: the note of the carrier's style if it is one of these, else the first of them that has one. */
const weaponBlurb = (styles, carrier) => STYLE_NOTES[styles.includes(carrier.style) ? carrier.style : styles.find((style) => STYLE_NOTES[style])] ?? null;

function weaponEntry(key) {
  const weapon = WEAPONS[key];
  const styles = CUSTOM_STYLE_KEYS.filter((style) => STYLES[style].weapon === key || STYLES[style].offWeapon === key);
  const carries = (inputs) => { const arms = resolveArms({ ...inputs, mounted: true }); return arms.second === key || arms.third === key; };
  const carrier = weaponCarrier(styles, carries);
  const shot = weapon.shot ?? null;
  return {
    id: key, key, shield: false, name: weapon.label, blurb: weaponBlurb(styles, carrier), styles, kind: weaponRosterKind(key),
    faction: factionOf(carrier), era: eraOf(carrier), hands: weapon.hands, kg: weapon.mass, length: weapon.length + (weapon.handle ?? 0), reach: weapon.length,
    harm: weapon.harm ?? null, ranged: Boolean(weapon.ranged),
    rounds: shot && Number.isFinite(shot.rounds) ? shot.rounds : null, reload: shot?.reloadSeconds ?? null,
    price: weaponCost(key, carrier), pricedOn: carrier,
  };
}

function shieldEntry(key) {
  const shield = SHIELDS[key];
  const styles = CUSTOM_STYLE_KEYS.filter((style) => STYLES[style].shield === key);
  const carrier = weaponCarrier(styles, () => false);
  return {
    id: `shield/${key}`, key, shield: true, name: shield.label, blurb: weaponBlurb(styles, carrier), styles, kind: 'shield',
    faction: factionOf(carrier), era: eraOf(carrier), hands: 'one', kg: shield.mass, length: shield.radius ? shield.radius * 2 : shield.height, reach: null,
    harm: null, ranged: false, rounds: null, reload: null,
    price: weaponCost('shield', carrier), pricedOn: carrier,
  };
}

let weaponEntries = null;
/**
 * Every weapon in the roster, then every shield: { id (a weapon key, or 'shield/key'), key, shield, name, blurb ({ en, zh } or
 * null), styles (the builder styles that fight with it), kind (WEAPON_ROSTER_KINDS), faction, era (armycost.js ERA_PRICES key),
 * hands, kg, length (m, overall; a shield's across, or its height), reach (m ahead of the hand), harm ({ swing, thrust }), ranged, rounds,
 * reload (s), price (silver oz, PPP), pricedOn (the man it is priced on) }.
 */
export function weaponRoster() {
  weaponEntries ??= [...offeredWeapons().map(weaponEntry), ...offeredShields().map(shieldEntry)];
  return weaponEntries;
}
