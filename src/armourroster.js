// The armour roster's armourEntries (armourrosterview.js shows them through the generic roster page, rosterview.js): every set the
// builders offer (outfits.js pickableSets), each with its card (setCard: name, description, weight, movement, the share of
// blunt, cut and pierce harm stopped on the head, trunk and arms), its people and period, its tier, and its price in silver
// (PPP), read from armycost.js armourCost: nothing here is typed in by hand.

import { PRESETS } from './body.js';
import { armourCost, eraOf } from './armycost.js';
import { ARMOR_KINDS } from './armourkinds.js';
import { armourTier, armPieceOf, firstDesignOf, OUTFITS, pickableSets, setCard, setSpec } from './outfits.js';

// The tiers are the builder's armour picker's (outfits.js ARMOUR_TIERS, armourTier): a set's is its trunk's, by the share of a
// cut its trunk stops, whether that turns blows, and mail where the trunk's outermost piece is woven rings.

/** Whether a kit's torso is mail on the outside (its armour kind's outermost trunk piece is woven rings). */
function armourMailTrunk(kind, design) {
  const armor = OUTFITS[kind].designs[design]?.armor;
  const trunk = ARMOR_KINDS[armor?.kind]?.trunk;
  if (!trunk) return false;
  const outer = Array.isArray(trunk[0]) ? trunk[trunk.length - 1] : trunk;
  return Boolean(outer?.[3]?.mail);
}

/** A set's tier (ARMOUR_TIERS): outfits.js armourTier of its card's trunk guard. */
export function setTier(kind, key, card = setCard(kind, key)) {
  const spec = setSpec(kind, key);
  const protection = spec.protection ?? {};
  const deflects = Boolean(protection.regions?.torso?.deflects ?? protection.deflects ?? spec.deflects);
  const trunk = armourTier({ ...card.torso, deflects }, { stuff: armourMailTrunk(kind, firstDesignOf(kind, key)) ? 'mail' : null });
  // (A bare trunk under armoured arms, a gladiator's manica and greaves: the arms' tier.)
  return trunk === 'none' ? armPieceOf(kind, firstDesignOf(kind, key)).tier : trunk;
}

/** The fighter a set is priced on: the builder's default man in its first design. */
const armourPricedOn = (kind, key) => ({ ...structuredClone(PRESETS.contender), outfit: { kind, design: firstDesignOf(kind, key) } });

let armourEntries = null;
/**
 * Every set in the roster, in pickableSets order: { id ('kind/key'), kind, key, name, blurb, faction, era, tier, kg, movement,
 * torso, head, arm (each { blunt, cut, pierce }), face, helmetKg, price (silver oz, PPP), card (setCard) }.
 */
export function armourRoster() {
  if (armourEntries) return armourEntries;
  armourEntries = pickableSets().map(({ kind, key, faction }) => {
    const card = setCard(kind, key);
    const inputs = armourPricedOn(kind, key);
    return {
      id: `${kind}/${key}`, kind, key, name: card.name, blurb: card.blurb, faction, era: eraOf(inputs), tier: setTier(kind, key, card),
      kg: card.kg, movement: card.movement, torso: card.torso, head: card.head, arm: card.arm, face: card.face, helmetKg: card.helmetKg,
      price: armourCost(inputs), card,
    };
  });
  return armourEntries;
}

/** A price in ounces as the roster shows it: tenths under ten, whole ounces above. */
export const priceText = (oz) => (oz < 10 ? oz.toFixed(1) : String(Math.round(oz)));
