// When a battle is decided. A duel, or a fight of a few men, ends as it
// always has: when one side has nobody left in the fight (physics.js
// boutWinner). A battle (BATTLE_END.minSide men a side or more at the start)
// was never fought to the last man: it was over when one side's fighting
// strength had gone, its last few broken, running, crawling off or standing
// alone among the enemy; the winners were left in possession of the field,
// chasing, plundering, taking prisoners. But a side that broke was not beaten
// the moment it broke: runners rallied behind a hedge, a reserve came up, the
// winners scattered to plunder and were caught (and a battle called the moment
// the first line ran ended with hardly a man dead on either side, when the
// killing, and the turning, came after). So a battle is decided in two steps.
//
// 1. The defeat (provisional: world.verdictPending, { winner, loser, how, time }). A side is collapsing when
// - it has no man still fighting (ai.js stillFighting: all down, out, broken and running, crawling off or fled),
//   or what it has left is a remnant (`remnant` of its men or fewer) outnumbered `outnumbered` to one by strength
//   (strengthOf);
// - or its assault is spent: what it has still fighting is `spent` of the strength it came with or less, and the
//   enemy has `spentOutnumbered` times that;
// held for `holdFor` s (a man knocked down who gets up inside that, and it has not happened). That is the defeat:
// the player may now conclude the battle (main.js: the Conclude button, concludeBattle), but it is not over.
//
// 2. The verdict (final: world.verdict). The defeat stands while the beaten side stays beaten: still collapsing by
// the same tests with every threshold loosened by `rally` (half as much again: the remnant 22% of its men, against
// two to one; spent at 37% of its strength, against 1.33 to one), or its momentum (below) still `against` it by
// more than two to one. A defeat that stands for `confirmFor` s becomes the verdict, never taken back after. A side
// that comes back past those loosened lines, with the momentum no longer clearly against it, has rallied: the defeat
// is cleared (the loosened lines are the hysteresis: a man getting up and going down again does not flicker it), and a
// defeat may come again later, for either side (a reversal). Broken men who rally count as fighting again (they are
// stillFighting), so an early break with hardly a man down, its exchange near even, is easily undone.
//
// Momentum (momentumOf): who is winning, as one number per side, a log ratio (0 even; ln 2 two to one): how the
// killing has gone lately (the exchange: each side's men gone down by worth, forgotten with ai.js AI.exchange's
// half-life of 30 s; ai.js keepSides, the same measure the men feel as exchangeFear), weighted `exchangeWeight`,
// plus the fighting strength each side still has on the field (strengthOf over the men stillFighting). Lately and
// now: a side cut down two to one over the last half-minute with even strength left is losing as surely as one that
// has half the strength left and is trading evenly. Each side's sum has `prior` average men added (one man down is no
// trend; a side with nobody standing is not infinitely beaten).
//
// 3. The time limit, against a fight that goes on for ever: `timeLimit` s of fighting, counted from first contact
// (battleTimeLimit: the first moment a man of each side, still fighting, stand within `contactRange` of each other),
// not from the start, so a long approach (exhausted men in plate crossing a ploughed field, a march to the walls) never
// eats the fight; never before the world's own `timeLimit` (a story battle's march written into it); lines that never
// meet are judged at `approachMost` s past that. At the limit a standing defeat is the verdict; else the side with the
// more momentum holds the field; within `drawWithin` of even (a ratio), a draw: both sides drew off (an afternoon of
// fighting with neither side broken ended at dusk, each claiming it).
//
// Decided, the battle goes on (main.js: the player still has his man, the winners still chase): the verdict is kept
// on the world (world.verdict). The tools (tools/battlesim.js, tools/levels.js, tools/storymeasure.js) end their
// battles by the final verdict, so their measurements and the game agree; world.verdictLog counts the defeats set,
// cleared and reversed.
//
// The last charge (finalcharge.js): a side of a people with the tradition (the Japanese), all but beaten, throws every man
// it has at the enemy once, of itself (lastChargeDue): once the lines have met, when a defeat is called against it, when it
// is collapsing by the lines above (before the defeat's `holdFor`), or when it is past the lines loosened by `rally` (the
// lines a defeat stands by) with the momentum against it past `against`: all but lost, not lost. Never for a side the man
// played commands (he gives it himself, its button: command.js giveFinalCharge).
//
// 4. The chase (chaseOver): after the verdict the winners go after the runners as far as their wind and their horses
// carry them (ai.js AI.pursuit chaseReach) and the beaten stream away, give themselves up or are cut down (AI.rout beaten,
// AI.yield). It is over when no man of the winners has been after a man of the beaten still on his feet and in the
// fight (not yielded and spared, not crawling off) for `quiet` s: the chase ends of itself, its length the mechanism's,
// at most `chaseMost` s (a safety for the tools, never the usual end).

import { AI, pastFighting, stillFighting, strengthOf } from './ai.js';
import { boutWinner } from './physics.js';
import { canCommand, giveFinalCharge } from './command.js';
import { finalChargeMade, finalChargeTradition } from './finalcharge.js';
import { P } from './body.js';

export const BATTLE_END = {
  // Men a side at the start for a fight to be a battle (AI.rout minSide: the same line, where a side can rout).
  minSide: 4,
  // The remnant: at most this share of its men still fighting…
  remnant: 0.15,
  // …and outnumbered this many to one by strength.
  outnumbered: 3,
  // Spent: at most this share of its strength at the start still fighting…
  spent: 0.25,
  // …against at least this many times its strength.
  spentOutnumbered: 2,
  // How long the collapse must hold (s) to be the defeat: long enough to see that the last man down stays down.
  holdFor: 6,
  // How long the defeat must stand (s) to be the verdict: time for the runners to rally or be ridden down, a reserve to
  // come up, the winners to scatter and be caught (the user's call, 2026-12-01: 10 to 20 s).
  confirmFor: 15,
  // A defeat stands while the side is still collapsing by the thresholds loosened this much (the hysteresis)…
  rally: 1.5,
  // …or while its momentum is against it past this log ratio (ln 2: two to one).
  against: Math.log(2),
  // Momentum: the recent exchange's weight beside the fighting strength left (each a log ratio).
  exchangeWeight: 1,
  // Average men added to each side's recent loss and to its strength (no ratio from nothing).
  prior: 2,
  // The battle's length (s of fighting from first contact): five minutes, and whoever has more momentum holds the field.
  timeLimit: 300,
  // First contact: a man of each side, both still fighting, this close (m, hip to hip: a long spear's reach and a step)…
  contactRange: 3,
  // …looked for this often (s) until found…
  contactEvery: 0.5,
  // …and lines that never meet (an army shot at from afar, or standing off) judged this long (s) past the world's limit.
  approachMost: 300,
  // At the time limit, momentum within this ratio of even is a draw.
  drawWithin: 1.25,
  // The chase after the verdict (chaseOver): over once nobody has been chasing for this long (s)…
  quiet: 5,
  // …and at the very most this long (s) after the verdict.
  chaseMost: 240,
};

const BATTLE_CORNERS = ['red', 'blue'];
const foeCorner = (corner) => (corner === 'red' ? 'blue' : 'red');

/** Whether the world is a battle by BATTLE_END's rule (each side `minSide` men or more at the start); a level's stage never is. */
export function isBattle(world) {
  if (world.stage) return false;
  return BATTLE_CORNERS.every((corner) => world.fighters.filter((fighter) => fighter.corner === corner).length >= BATTLE_END.minSide);
}

/** A side's men still fighting: how many, how many it had, and their strength. */
function sideFighting(world, corner) {
  const men = world.fighters.filter((fighter) => fighter.corner === corner);
  const fighting = men.filter(stillFighting);
  // What it came with: each man's worth as he came to the field (ai.js keepSides), or as he is if not yet sized up.
  const worth = men.reduce((sum, fighter) => sum + (fighter.aiWorth ?? strengthOf(fighter)), 0);
  return { men: men.length, fighting: fighting.length, worth, strength: fighting.reduce((sum, fighter) => sum + strengthOf(fighter), 0) };
}

/**
 * Whether `mine` is collapsing against `theirs` (BATTLE_END): nobody still fighting, a remnant outnumbered, or its assault
 * spent; `slack` (1, or `rally` for whether a defeat still stands) loosens every threshold.
 */
function sideCollapsed(mine, theirs, slack = 1) {
  const spec = BATTLE_END;
  if (mine.fighting === 0) return true;
  if (mine.fighting <= spec.remnant * slack * mine.men && theirs.strength >= (spec.outnumbered / slack) * mine.strength) return true;
  return mine.strength <= spec.spent * slack * mine.worth && theirs.strength >= (spec.spentOutnumbered / slack) * mine.strength;
}

/**
 * Momentum (BATTLE_END): `corner`'s over the other's as a log ratio (0 even, ln 2 two to one in its favour): the recent
 * exchange (ai.js keepSides recentDown, the other's loss over its own, faded to now) weighted `exchangeWeight`, plus its
 * fighting strength over theirs. `sides` from sideFighting, or reckoned now.
 */
export function momentumOf(world, corner, sides = null) {
  const spec = BATTLE_END;
  const other = foeCorner(corner);
  sides ??= { [corner]: sideFighting(world, corner), [other]: sideFighting(world, other) };
  const average = (sides[corner].worth / Math.max(1, sides[corner].men) + sides[other].worth / Math.max(1, sides[other].men)) / 2 || 1;
  const prior = spec.prior * average;
  // (Faded from the last think's look to now, as keepSides fades it.)
  const recent = (side) => (side?.recentDown ?? 0) * 0.5 ** (Math.max(0, world.time - (side?.downAt ?? world.time)) / AI.exchange.halfLife);
  const exchange = Math.log((recent(world.sides?.[other]) + prior) / (recent(world.sides?.[corner]) + prior));
  const strength = Math.log((sides[corner].strength + prior) / (sides[other].strength + prior));
  return spec.exchangeWeight * exchange + strength;
}

/** Whether a man of each side, both still fighting, stand within `contactRange` of each other now. */
function inContact(world) {
  const range = BATTLE_END.contactRange;
  const reds = [];
  const blues = [];
  for (const fighter of world.fighters) {
    if (!stillFighting(fighter)) continue;
    (fighter.corner === 'red' ? reds : fighter.corner === 'blue' ? blues : []).push(fighter);
  }
  for (const red of reds) {
    const rx = red.x[P.pelvis * 3];
    const rz = red.x[P.pelvis * 3 + 2];
    for (const blue of blues) {
      const dx = blue.x[P.pelvis * 3] - rx;
      const dz = blue.x[P.pelvis * 3 + 2] - rz;
      if (dx * dx + dz * dz <= range * range) return true;
    }
  }
  return false;
}

/** First contact (world.contactAt), looked for every `contactEvery` s until it comes. */
function keepContact(world) {
  if (world.contactAt != null) return;
  if (world.contactLook != null && world.time - world.contactLook < BATTLE_END.contactEvery) return;
  world.contactLook = world.time;
  if (inContact(world)) world.contactAt = world.time;
}

/**
 * When the battle is judged at the latest (BATTLE_END): `timeLimit` s from first contact, never before the world's own
 * `timeLimit`; no contact yet, `approachMost` s past the world's limit.
 */
export function battleTimeLimit(world) {
  const spec = BATTLE_END;
  const base = world.timeLimit ?? spec.timeLimit;
  return world.contactAt == null ? base + spec.approachMost : Math.max(base, world.contactAt + spec.timeLimit);
}

/** The verdict made final from a defeat (or a time-limit call): kept on the world. */
function settleVerdict(world, verdict) {
  world.verdictPending = null;
  return (world.verdict = { ...verdict, time: world.time });
}

/** The count of defeats set, cleared and reversed (world.verdictLog), made on first use. */
const logOf = (world) => (world.verdictLog ??= { set: 0, cleared: 0, reversed: 0, lastLoser: null });

/**
 * The verdict, judged now and kept (world.verdict): { winner: 'red' | 'blue' | null (a draw), how: 'last' (the other side
 * all out), 'collapsed', 'time', time, since (when the defeat was first called) }, or null while undecided. A battle's
 * defeat before its verdict is world.verdictPending (the same shape, the time it was called), or null. Call it as the
 * battle goes (each frame or each step: the holds are timed by world.time). A duel or a small fight: the last-man rule
 * alone (boutWinner), as before.
 */
export function judgeBattle(world) {
  if (world.verdict) return world.verdict;
  const battle = isBattle(world);
  if (!battle) {
    const last = boutWinner(world);
    return last ? settleVerdict(world, { winner: last, how: 'last', since: world.time }) : null;
  }
  const spec = BATTLE_END;
  keepContact(world);
  const sides = { red: sideFighting(world, 'red'), blue: sideFighting(world, 'blue') };
  const since = (world.collapseSince ??= { red: null, blue: null });
  for (const corner of BATTLE_CORNERS) {
    const down = sideCollapsed(sides[corner], sides[foeCorner(corner)]);
    since[corner] = down ? since[corner] ?? world.time : null;
  }
  const log = logOf(world);
  // A defeat standing: still beaten (the loosened lines), or the momentum still against it; else rallied, and cleared.
  let pending = world.verdictPending ?? null;
  if (pending) {
    const beaten = sideCollapsed(sides[pending.loser], sides[pending.winner], spec.rally) || momentumOf(world, pending.loser, sides) < -spec.against;
    if (!beaten) {
      log.cleared += 1;
      pending = world.verdictPending = null;
    }
  }
  if (!pending) {
    // Both gone at once (the last two killing each other): the one that went first lost.
    const lost = BATTLE_CORNERS.filter((corner) => since[corner] !== null && world.time - since[corner] >= spec.holdFor).sort((a, b) => since[a] - since[b])[0];
    if (lost) {
      log.set += 1;
      if (log.lastLoser && log.lastLoser !== lost) log.reversed += 1;
      log.lastLoser = lost;
      pending = world.verdictPending = { winner: foeCorner(lost), loser: lost, how: 'collapsed', time: world.time };
    }
  }
  for (const corner of BATTLE_CORNERS) if (lastChargeDue(world, corner, sides)) giveFinalCharge(world, corner, { auto: true });
  const howOf = (winner) => (boutWinner(world) === winner ? 'last' : 'collapsed');
  if (pending && world.time - pending.time >= spec.confirmFor) return settleVerdict(world, { winner: pending.winner, how: howOf(pending.winner), since: pending.time });
  if (world.time >= battleTimeLimit(world)) {
    if (pending) return settleVerdict(world, { winner: pending.winner, how: howOf(pending.winner), since: pending.time });
    const red = momentumOf(world, 'red', sides);
    const even = Math.abs(red) <= Math.log(spec.drawWithin);
    return settleVerdict(world, { winner: even ? null : red > 0 ? 'red' : 'blue', how: 'time', since: world.time });
  }
  return null;
}

/**
 * Whether `corner` gives its last charge of itself now (the head of this file): of a people with the tradition, not made yet,
 * the lines met, not commanded by the man played, and all but beaten. `sides` from sideFighting, or reckoned now.
 */
export function lastChargeDue(world, corner, sides = null) {
  // (`world.finalChargeAuto[corner]` false: never of itself, the tools' switch: tools/battlesim.js --noauto.)
  if (world.verdict || world.contactAt == null || world.finalChargeAuto?.[corner] === false || finalChargeMade(world, corner) || !finalChargeTradition(world, corner)) return false;
  if (world.fighters.some((fighter) => fighter.player && fighter.corner === corner && canCommand(world, fighter))) return false;
  if (world.verdictPending?.loser === corner || world.collapseSince?.[corner] != null) return true;
  const other = foeCorner(corner);
  sides ??= { [corner]: sideFighting(world, corner), [other]: sideFighting(world, other) };
  return sideCollapsed(sides[corner], sides[other], BATTLE_END.rally) && momentumOf(world, corner, sides) < -BATTLE_END.against;
}

/**
 * The player's call (main.js, the Conclude button; sim.js's 'conclude' action): a defeat standing (world.verdictPending)
 * made the verdict now, without waiting out its `confirmFor`. Nothing without one. The verdict, or null.
 */
export function concludeBattle(world) {
  if (world.verdict) return world.verdict;
  const pending = world.verdictPending;
  if (!pending) return null;
  return settleVerdict(world, { winner: pending.winner, how: boutWinner(world) === pending.winner ? 'last' : 'collapsed', since: pending.time, concluded: true });
}

/**
 * Whether any man of `winner`'s side, on his feet and fighting, is going for a man of the other side still on his feet and
 * in the fight (not yielded and spared, not crawling off, not fled): the chase, or a fight still going on.
 */
export function pursuing(world, winner) {
  for (const fighter of world.fighters) {
    if (fighter.corner !== winner || fighter.focus === undefined || !stillFighting(fighter)) continue;
    const prey = world.fighters[fighter.focus];
    if (prey && prey.corner !== winner && prey.state === 'up' && !prey.fled && !prey.dormant && !pastFighting(prey)) return true;
  }
  return false;
}

/**
 * Whether the chase after the verdict is over (BATTLE_END chase): nobody of the winners after a man of the beaten for
 * `quiet` s, or `chaseMost` s since the verdict. False while there is no verdict. A draw: as soon as it is quiet. Call it
 * each step after the verdict (world.chaseQuietSince keeps when the quiet began).
 */
export function chaseOver(world) {
  const verdict = world.verdict;
  if (!verdict) return false;
  if (world.time - verdict.time >= BATTLE_END.chaseMost) return true;
  const chasing = BATTLE_CORNERS.some((corner) => (verdict.winner ? verdict.winner === corner : true) && pursuing(world, corner));
  if (chasing) {
    world.chaseQuietSince = null;
    return false;
  }
  world.chaseQuietSince ??= world.time;
  return world.time - world.chaseQuietSince >= BATTLE_END.quiet;
}
