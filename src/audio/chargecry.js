// A people's charge cry: one man shouts it, and the line takes it up. The Japanese "banzai" (the user's clips of 2026-12-02,
// supplied by the user: samples/README.md): one voice first, from the man who leads the side, the crowd's from halfway
// through his, from the middle of the men going in. Each people its own (`peoples`, by faction: outfits.js FACTIONS); a
// people with none listed has no cry but the charge's roar (charge.js).
//
// Heard twice a battle a side at most, once for each of its two moments:
//   - its charge: the first time the side goes at the enemy at a run (charge.js chargeOf: enough of its men running at the
//     enemy, its roar begun), or is ordered to (a Charge standing: command.js, the player's order or an advance run in);
//   - its last charge (finalcharge.js, world.finalCharge[corner]), when it begins. Its own men charging then is that
//     charge's, not a first charge to cry again.
// A side that is attacked and stands is not on the offensive, and gives no cry.
//
// Pure (no context): `createChargeCryWatcher().tick(world, sides)` returns the cries due; engine.js plays them (placed as
// the word to fire is, firecall.js), Node tests run it.

import { P } from '../body.js';
import { factionOf } from '../outfits.js';
import { sidePeople } from '../finalcharge.js';
import { fireCallCommander } from './firecall.js';

/**
 *   peoples   each people's cry: `lead` the one voice's set, `answer` the crowd's (samples.js SAMPLE_SETS)
 *   answerAt  the crowd comes in this share of the way through the lead's take (its length the take's, decoded; `leadSeconds`
 *             till then)
 *   level     dB SPL at 1 m: the lead a bellowed order (firecall.js FIRE_CALL.level); the answer each man's shout (charge.js
 *             CHARGE.shout), summed in energy over the men in it (at most `crowdMost` counted: past that the far ones are not heard
 *             over the near), heard from the middle of the line no nearer than `nearest` m
 *   priority  dB added to its level at the ear for its rank among the voices (never to its loudness): a war cry is meant to be
 *             heard over the fight, by both sides
 *   head      m: the height a man's shout is heard from when he is not known (the line's middle)
 */
export const CHARGE_CRY = {
  peoples: { japanese: { lead: 'banzai-solo', answer: 'banzai-group' } },
  answerAt: 0.5,
  leadSeconds: 2,
  level: { lead: 92, answer: 92, crowdMost: 60, nearest: 4 },
  priority: 20,
  head: 1.6,
};

/** A side's charge cry (CHARGE_CRY.peoples), by its people (finalcharge.js sidePeople); null where it has none. */
export function chargeCryOf(world, corner) {
  return CHARGE_CRY.peoples[sidePeople(world, corner)] ?? null;
}

/** A man's own people's cry, whatever his side's (the tools and the tests). */
export const chargeCryOfFighter = (fighter) => CHARGE_CRY.peoples[factionOf(fighter?.body?.inputs ?? fighter?.inputs ?? {})] ?? null;

/** The middle of a side's men up and in the fight ([x, y, z]), and how many: where the line's cry comes from. */
function lineOf(world, corner, side) {
  let count = 0;
  let x = 0;
  let z = 0;
  for (const fighter of world.fighters) {
    if (fighter.corner !== corner || fighter.state !== 'up' || fighter.fled || fighter.dormant || !fighter.x) continue;
    count += 1;
    x += fighter.x[P.pelvis * 3];
    z += fighter.x[P.pelvis * 3 + 2];
  }
  if (side?.at && side.count) return { at: [side.at[0], CHARGE_CRY.head, side.at[1]], men: Math.max(side.count, count) };
  return count ? { at: [x / count, CHARGE_CRY.head, z / count], men: count } : null;
}

/**
 * A watcher of the sides' charges. `tick(world, sides)` (`sides`: chargeOf's, or null) → the cries due ({ corner, why:
 * 'charge' or 'final', cry (CHARGE_CRY.peoples'), by (the man who leads it, or null), leadAt, answerAt ([x, y, z]), men }).
 * A new world is only looked at: a charge already under way, or a last charge already made, when it is first seen is not
 * cried.
 */
export function createChargeCryWatcher() {
  let seenWorld = null;
  let cried = {};

  function forget(world) {
    seenWorld = world;
    cried = {};
    if (!world) return;
    for (const corner of Object.keys(world.finalCharge ?? {})) cried[corner] = { charge: true, final: true };
  }

  function tick(world, sides = null) {
    if (!world) return [];
    if (world !== seenWorld) forget(world);
    const out = [];
    for (const corner of ['red', 'blue']) {
      const done = (cried[corner] ??= { charge: false, final: false });
      if (done.charge && done.final) continue;
      const final = Boolean(world.finalCharge?.[corner]) && !done.final;
      const charging = !done.charge && (Boolean(sides?.[corner]?.charging) || world.commands?.[corner]?.kind === 'charge');
      if (!final && !charging) continue;
      // (The last charge is the side's charge too: no first charge cried after it.)
      done.charge = true;
      if (final) done.final = true;
      const cry = chargeCryOf(world, corner);
      if (!cry) continue;
      const line = lineOf(world, corner, sides?.[corner]);
      if (!line) continue;
      const by = fireCallCommander(world, corner);
      const leadAt = by?.x ? [by.x[P.head * 3], by.x[P.head * 3 + 1], by.x[P.head * 3 + 2]] : line.at;
      out.push({ corner, why: final ? 'final' : 'charge', cry, by: by ?? null, leadAt, answerAt: line.at, men: line.men });
    }
    return out;
  }

  return { tick, reset: () => forget(null) };
}

/** The answer's level at 1 m (dB SPL): each man's shout summed over the men in it (CHARGE_CRY.level). */
export const chargeCryAnswerLevel = (men) => CHARGE_CRY.level.answer + 10 * Math.log10(Math.max(1, Math.min(CHARGE_CRY.level.crowdMost, men)));
