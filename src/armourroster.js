// The armour roster's entries (armourrosterview.js shows them through the generic roster page, rosterview.js): every set the
// builders offer (outfits.js pickableSets), each with its card (setCard: name, description, weight, movement, the share of
// blunt, cut and pierce harm stopped on the head, trunk and arms), its people and period, its tier, and its price in silver
// (PPP), read from armycost.js armourCost: nothing here is typed in by hand.

import { PRESETS } from './body.js';
import { armourCost, eraOf } from './armycost.js';
import { ARMOR_KINDS } from './armourkinds.js';
import { firstDesignOf, OUTFITS, pickableSets, setCard, setSpec } from './outfits.js';

// The tiers, lightest first: nothing worth the name, cloth or hide (quilted, padded, leather), light metal, mail, heavy metal
// (lamellar, scale, brigandine and the like over most of the body), and plate (a rigid breastplate).
export const ARMOUR_TIERS = ['none', 'padded', 'light', 'mail', 'heavy', 'plate'];
// A kit's torso turning less than this of a cut is cloth (armycost.js CLOTH_CUT, the same line), and one this light (kg) and no
// better is no armour; metal of this weight or more (kg, on a 75 kg man) is heavy; a breastplate this rigid or more is plate.
const TIER_LINES = { clothCut: 0.5, noneKg: 1, heavyKg: 14, plate: 0.6 };

/** Whether a kit's torso is mail on the outside (its armour kind's outermost trunk piece is woven rings). */
function mailTrunk(kind, design) {
  const armor = OUTFITS[kind].designs[design]?.armor;
  const trunk = ARMOR_KINDS[armor?.kind]?.trunk;
  if (!trunk) return false;
  const outer = Array.isArray(trunk[0]) ? trunk[trunk.length - 1] : trunk;
  return Boolean(outer?.[3]?.mail);
}

/** A set's tier (ARMOUR_TIERS), from its card and its kit's traits. */
export function armourTier(kind, key, card = setCard(kind, key)) {
  const spec = setSpec(kind, key);
  const metal = Boolean(spec.metal) || card.torso.cut >= TIER_LINES.clothCut;
  if (card.kg < TIER_LINES.noneKg && card.torso.cut < TIER_LINES.clothCut) return 'none';
  if (!metal) return 'padded';
  if ((spec.breastplate ?? 0) >= TIER_LINES.plate) return 'plate';
  if (mailTrunk(kind, firstDesignOf(kind, key))) return 'mail';
  return card.kg >= TIER_LINES.heavyKg ? 'heavy' : 'light';
}

/** The fighter a set is priced on: the builder's default man in its first design. */
const pricedOn = (kind, key) => ({ ...structuredClone(PRESETS.contender), outfit: { kind, design: firstDesignOf(kind, key) } });

let entries = null;
/**
 * Every set in the roster, in pickableSets order: { id ('kind/key'), kind, key, name, blurb, faction, era, tier, kg, movement,
 * torso, head, arm (each { blunt, cut, pierce }), face, helmetKg, price (silver oz, PPP), card (setCard) }.
 */
export function armourRoster() {
  if (entries) return entries;
  entries = pickableSets().map(({ kind, key, faction }) => {
    const card = setCard(kind, key);
    const inputs = pricedOn(kind, key);
    return {
      id: `${kind}/${key}`, kind, key, name: card.name, blurb: card.blurb, faction, era: eraOf(inputs), tier: armourTier(kind, key, card),
      kg: card.kg, movement: card.movement, torso: card.torso, head: card.head, arm: card.arm, face: card.face, helmetKg: card.helmetKg,
      price: armourCost(inputs), card,
    };
  });
  return entries;
}

/** A price in ounces as the roster shows it: tenths under ten, whole ounces above. */
export const priceText = (oz) => (oz < 10 ? oz.toFixed(1) : String(Math.round(oz)));
