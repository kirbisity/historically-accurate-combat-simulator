// The last charge: a side that is all but beaten throws every man it has at the enemy at once, its archers and gunners
// with them (the bow or the gun let fall, the sidearm drawn), past caring what happens to them. Shiroyama (1877: Saigo's
// last few hundred down the hill into the Imperial army), the Japanese last stands of the Sengoku and the Imjin war (the
// garrison sallying out when the castle could not hold), the banzai charges of the Pacific war; and outside Japan, the
// sally of a garrison with nothing left to lose. It is an order (command.js giveFinalCharge): any side's commander may give
// it, once a battle (its button, beside the other orders); a side of a people with the tradition (`peoples`: the Japanese)
// gives it of itself, once, when its battle is all but lost (battleend.js judgeBattle: the defeat's lines loosened by
// BATTLE_END.rally, the momentum against it past BATTLE_END.against, or a defeat called against it), unless the player
// commands it (he decides when).
//
// For the charge's first `immune` s the side feels no fear (ai.js feelFear): nobody breaks, and the broken who have not
// left the field turn and go in with the rest. Then fear comes back over `recover` s, eased in (finalChargeNerve 0 to 1,
// what share of the fear he would feel he feels): the men find out what they have run into, and a charge that has failed
// breaks as any other would. Through the fear model (fearTarget times the share), not beside it.
//
// The cry the charge is begun with (the banzai: one man, then the line) is audio/chargecry.js's, read from
// `world.finalCharge[corner]`; the simulation never reads it.

import { factionOf } from './outfits.js';

export const FINAL_CHARGE = {
  // s with no fear at all from the charge's start; then s over which it comes back to the full.
  immune: 10,
  recover: 8,
  // The peoples with the tradition (by faction, outfits.js FACTIONS): `auto` gives it of itself when the battle is all but lost.
  peoples: { japanese: { auto: true } },
  // A side is of a people when this share of its men or more are.
  share: 0.5,
};

/** The people (faction) a side is of: the faction of `share` of its men or more, else null. Read once a world. */
export function sidePeople(world, corner) {
  world.sidePeoples ??= {};
  if (world.sidePeoples[corner] !== undefined) return world.sidePeoples[corner];
  const counts = new Map();
  let men = 0;
  for (const fighter of world.fighters) {
    if (fighter.corner !== corner) continue;
    men += 1;
    const faction = factionOf(fighter.body?.inputs ?? fighter.inputs ?? {});
    counts.set(faction, (counts.get(faction) ?? 0) + 1);
  }
  let people = null;
  for (const [faction, count] of counts) if (men && count / men >= FINAL_CHARGE.share) people = faction;
  return (world.sidePeoples[corner] = people);
}

/** Whether a side gives the last charge of itself when its battle is all but lost (its people's `auto`). */
export const finalChargeTradition = (world, corner) => Boolean(FINAL_CHARGE.peoples[sidePeople(world, corner)]?.auto);

/** Whether a side has made its last charge (once a battle). */
export const finalChargeMade = (world, corner) => Boolean(world?.finalCharge?.[corner]);

/**
 * The share of his fear a man of `corner` feels (1 as ever): 0 for `immune` s from his side's last charge, then back to 1
 * over `recover` s, eased in and out.
 */
export function finalChargeNerve(world, corner) {
  const charge = world.finalCharge?.[corner];
  if (!charge) return 1;
  const since = world.time - charge.at - FINAL_CHARGE.immune;
  if (since <= 0) return 0;
  const k = Math.min(1, since / FINAL_CHARGE.recover);
  return k * k * (3 - 2 * k);
}
