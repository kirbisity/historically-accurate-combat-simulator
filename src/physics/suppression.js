// Suppression: the near miss. Not an order and not a button: every missile that goes past a man close without hitting him
// can make him flinch, as a ball's crack by the ear does to anyone. One rule for all of them, a ball, a bolt or an arrow:
//
// - What passes (passWeight): the noise of its going by, by its speed against sound's ((v / c)², at most 1: a passing body's
//   air noise climbs with about the sixth power of its speed, audio/sfx/ranged.js whizzParams, ~70 dB a metre off for a
//   50 m/s arrow against ~125 for a ball, and loudness as heard doubles every 10 dB or so, which comes to about the square of
//   the speed), and past the speed of sound its crack on top (`crack`: the bow wave's N-wave, the sharp report of a round
//   going over, louder than any whizz); × its heft ((energy / `heft.reference`)^`heft.power`: a heavy ball is feared more
//   than a pistol's). A matchlock's ball (392 m/s) cracks for its first tens of metres; the Brown Bess's (304 m/s) never
//   does, a big ball's hum; an arrow's or a bolt's whizz weighs about a hundredth of a ball's, and a thrown dart or pilum
//   (~25 m/s) next to nothing: one alone never makes a man flinch.
// - How close (passFalloff): its nearest to the line through his head and trunk, in full within `core` m (a hand's breadth
//   past the skin), falling off to nothing at `reach` m (squared: the crack's pressure and the startle with it fall off
//   fast). The US Army's suppression field experiments of the 1970s and the British operational analysts' trials and
//   historical work after them (D. Rowland, "The Stress of Battle", 2006) found a man's suppression grew the nearer the near
//   misses came and the bigger the round, and fell away within a few metres; within a metre or two of the head is where it
//   bites, and that is the reach here (a reference point: past it the crack is still heard, but not flinched from).
// - How many at once (fighter.suppressed): each pass adds its weight to his suppression, which drains with a `halfLife`;
//   what he feels of it is 1 - e^(-level / `scale`): a volley's balls add up, with diminishing returns, to at most 1.
// - The man himself (steadyUnderFire): a veteran, a drilled side, his armour's courage (the same `courage` the fear
//   model reads, ai.js), his blood up (adrenaline) or running in a charge, all flinch less; fear makes it worse. Nothing per
//   unit: what he is, as the fear model has it. A machine does not flinch.
//
// What a flinch is (`fighter.flinch` s, of `flinchFor`): the startle reflex, Landis and Hunt's ("The Startle Pattern", 1939,
// high-speed film of men at a pistol shot fired behind them): the eyes shut, the head ducks forward, the shoulders come up
// and the trunk hunches, the arms draw in, in a tenth to a fifth of a second; the body's reaction slowed for up to about a
// second after (`most` s, for a heavy volley about the head). While it lasts an AI man begins no blow and fires no shot
// (physics.js throwPunch), defends the less (ai.js: `defend` of his guard's chance gone at its start) and does not go
// forward (`halt` of his drive gone: physics.js footwork); everyone, the man played as well, hunches (flinchPose) and
// shoots the wider while still suppressed (`spread`: sustained fire lowers return fire's accuracy, as every study finds).
// The man played decides for himself (as with a held fire, command.js): his body hunches and his aim wanders, his blows
// are his own; the view jolts and the round cracks past his ear (hitfeel.js, the 'whizz' sound).
//
// The volley and the charge: the line's fire given close and the bayonet or the sword at once behind it, before the men
// fired on had their nerve back. The Highland charge was the answer to it from the other side (Killiecrankie, 1689: Mackay's
// men gave their fire at close range and the clans were among them before they could fix the plug bayonet); the British
// line's own "one volley and the bayonet" (Maida, 1806; Wellington's Peninsula infantry) and Oda's volleys from behind the
// palisade at Nagashino (1575).
// Here it is not given: whether a volley's flinch lands a charge is what the field makes of the rule (tools/suppression.js).
//
// Volley shock (VOLLEY_SHOCK): the flinch is over in a second, before a charge from 8-25 m arrives (1-7 s after the volley);
// what lasts is the shaken nerve. Du Picq (Battle Studies, 1880): it is the moral effect of fire, not its physical
// effect, that decides; men are not beaten by the balls that hit them but by the fright of those that go by and of the
// comrades who fall. Rowland (The Stress of Battle, 2006) found suppression's hold on a man outlasting the fire by
// seconds: his return fire, his willingness to move, stayed down a while after the rounds stopped. The volley and the
// bayonet (Maida, 1806; Wellington's lines; Mackay's men at Killiecrankie, 1689, on the receiving end) lived in that
// window. One rule, every man, every missile:
// - What shakes him (`fighter.volleyShock`, a level, draining with `halfLife` s): every near miss's weight, as it adds to
//   his suppression (feelNearMiss: the same passWeight × passFalloff, so an arrow's whizz is next to nothing and a ball's
//   crack a great deal), and each comrade hit by a missile near him (`hit` in full within `near` m, fading to nothing at
//   `within`; noted from the hits as they come, ai.js keepShock: casualties are casualties, an arrow's as a ball's).
// - What he feels of it (volleyShockFelt): level² / (level² + `scale`²): a volley's weight, not one round (du Picq's mass:
//   a stray ball by a man's ear is a fright, a volley that puts down the men beside him is another thing).
// - The man himself (volleyShockShare): × steadyUnderFire, the same as the flinch (skill, discipline, his armour's courage,
//   his blood up, running in; fear makes it worse): a veteran in armour shakes far less than a levy.
// - What it does (ai.js, the man played excepted: his own master): his willingness to go in (`attack` of his pressing gone,
//   his pace slowed as much), his guard (`guard` of its chance gone), his ground (he stands `give` m further off, giving
//   ground to a man coming on), each in proportion; and it is fear (`fear` × what he feels, × his want of skill: the fear
//   model has courage, discipline and blood of its own), which may tip him past breaking (the rout's own path).
// What the field makes of it (tools/suppression.js volley, 12 v 12, 8 seeds, 2026-11-30): a 12-ball volley leaves the foot a
// mean level of ~1.5-2.6 (about one close ball each and the odd comrade hit), shaken ~0.2-0.35 just after it (samurai ~0.1);
// by the time a charge from 14 m meets them (~4 s) ~0.2, from 25 m (~6.5 s) next to nothing. It lands the charge a little
// better at 5 m (ashigaru yari: 51/30 down where 47/40, more broke); at 14-25 m nothing beyond the noise. Not tuned up to it.
export const VOLLEY_SHOCK = {
  // Off (a tool's control run, tools/suppression.js): nothing is added, nothing is felt.
  on: true,
  halfLife: 4,
  scale: 2,
  hit: 1.5,
  near: 1.5,
  within: 5,
  attack: 0.7,
  guard: 0.5,
  give: 1.2,
  fear: 0.5,
};

import { soundEvent } from '../audio/log.js';
import { P } from '../body.js';
import { closestBetween, hostile, reelBy } from '../physics.js';

export const NEAR_MISS = {
  // Off (a tool's control run, tools/suppression.js): no man is noted near a missile's path, nothing is felt.
  on: true,
  // Sound's speed (m/s); a supersonic missile's crack, over its whizz.
  sound: 343,
  // Faster than this (m/s) it is a ball, its crack or whizz played to the man played (an arrow's whizz is played from the arrow itself).
  ballFrom: 120,
  crack: 0.5,
  // Its heft: (J / reference)^power, between `least` and `most`.
  heft: { reference: 1000, power: 0.25, least: 0.3, most: 1.5 },
  // Its nearest to the line through his head and trunk (m): in full within `core`, nothing past `reach`.
  core: 0.3,
  reach: 1.6,
  // A man's suppression drains by half in `halfLife` s; he feels 1 - e^(-level / scale) of it.
  halfLife: 2,
  scale: 1,
  // The flinch: `most` s at the most he can feel, × how steady he is; shorter than `least` s is none.
  most: 1,
  least: 0.12,
  // How steady he is: × (1 - skill × `skill`) × (1 - discipline × `discipline`) × (1 - courage × `courage`) × (1 - adrenaline ×
  // `adrenaline`) × (`running` when running in), × (1 + fear × `fear`).
  steady: { skill: 0.5, discipline: 0.4, courage: 0.5, adrenaline: 0.5, running: 0.7, fear: 0.6 },
  // While he flinches: `halt` of his forward drive gone, `defend` of his guard's chance (both at its start, easing off as
  // it passes); his shot `spread` × more by what he feels of his suppression.
  halt: 1,
  defend: 0.6,
  spread: 1.5,
  // The hunch (shares of his height and rad, at its start): his hips dropped, his trunk bent forward.
  pose: { dip: 0.035, lean: 0.3 },
};

/** What a missile passing at `speed` m/s with `joules` of energy weighs as a near miss (before its distance): its whizz and crack × its heft. */
export function passWeight(speed, joules) {
  const spec = NEAR_MISS;
  const noise = Math.min(1, (speed / spec.sound) ** 2) + (speed >= spec.sound ? spec.crack : 0);
  const heft = Math.max(spec.heft.least, Math.min(spec.heft.most, (Math.max(0, joules) / spec.heft.reference) ** spec.heft.power));
  return noise * heft;
}

/** The share (0..1) of a near miss's weight at `miss` m from his head and trunk. */
export function passFalloff(miss) {
  const spec = NEAR_MISS;
  if (miss <= spec.core) return 1;
  if (miss >= spec.reach) return 0;
  const share = (spec.reach - miss) / (spec.reach - spec.core);
  return share * share;
}

/** How near (m) the path from `from` to `to` comes to his head and trunk (the line from his hips to his head), and where along it (0..1). */
export function missOf(fighter, from, to) {
  const hips = [fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 1], fighter.x[P.pelvis * 3 + 2]];
  const head = [fighter.x[P.head * 3], fighter.x[P.head * 3 + 1], fighter.x[P.head * 3 + 2]];
  const meet = closestBetween(from, to, hips, head);
  const at = meet.onFirst;
  const on = meet.onSecond;
  return { miss: Math.hypot(at[0] - on[0], at[1] - on[1], at[2] - on[2]), s: meet.s, point: at, on };
}

/** Whether a man may be near-missed by `shooter`'s missile: his enemy, on his feet, in the fight. */
export function nearMissable(shooter, other) {
  return other !== shooter && other.state === 'up' && !other.fled && !other.dormant && (!shooter || hostile(shooter, other));
}

/** How steady he is under fire (0..: 1 an ordinary man, less a steadier one; NEAR_MISS.steady). */
export function steadyUnderFire(world, fighter) {
  const spec = NEAR_MISS.steady;
  const gear = fighter.body.gear;
  if (gear.machine) return 0;
  const skill = fighter.body.skill ?? 0.5;
  const discipline = world.discipline?.[fighter.corner] ?? 0;
  const running = fighter.running && fighter.move > 0 ? spec.running : 1;
  return (1 - spec.skill * skill) * (1 - spec.discipline * discipline) * (1 - spec.courage * (gear.courage ?? 0)) * (1 - spec.adrenaline * Math.min(1, fighter.adrenaline ?? 0)) * running * (1 + spec.fear * (fighter.fear ?? 0));
}

/** His suppression now (the level, drained since it was last added to). */
export function suppressionLevel(world, fighter) {
  if (!(fighter.suppressed > 0)) return 0;
  return fighter.suppressed * 0.5 ** ((world.time - fighter.suppressedAt) / NEAR_MISS.halfLife);
}

/** His volley shock now (the level, drained since it was last added to). */
export function volleyShockLevel(world, fighter) {
  if (!(fighter.volleyShock > 0)) return 0;
  return fighter.volleyShock * 0.5 ** ((world.time - fighter.volleyShockAt) / VOLLEY_SHOCK.halfLife);
}

/** What he feels of his volley shock, 0..1, before his steadiness (VOLLEY_SHOCK scale). */
export function volleyShockFelt(world, fighter) {
  if (!(fighter.volleyShock > 0)) return 0;
  const level = volleyShockLevel(world, fighter);
  return (level * level) / (level * level + VOLLEY_SHOCK.scale * VOLLEY_SHOCK.scale);
}

/** How shaken he is, 0..1 (VOLLEY_SHOCK: what he feels of it × how steady he is under fire). */
export function volleyShockShare(world, fighter) {
  if (!(fighter.volleyShock > 0)) return 0;
  return Math.min(1, volleyShockFelt(world, fighter) * steadyUnderFire(world, fighter));
}

/** Add `weight` to his volley shock (a near miss's weight, a comrade hit beside him). */
export function addVolleyShock(world, fighter, weight) {
  if (!VOLLEY_SHOCK.on || !(weight > 0) || fighter.body.gear.machine) return;
  fighter.volleyShock = volleyShockLevel(world, fighter) + weight;
  fighter.volleyShockAt = world.time;
}

/** What he feels of his suppression now, 0..1 (steadiness included). */
export function suppressedShare(world, fighter) {
  const level = suppressionLevel(world, fighter);
  return level > 0 ? Math.min(1, (1 - Math.exp(-level / NEAR_MISS.scale)) * steadyUnderFire(world, fighter)) : 0;
}

/** How much wider his shots go for his suppression (× the spread: 1 not suppressed). */
export function underFireSpread(world, fighter) {
  return fighter.suppressed > 0 ? 1 + NEAR_MISS.spread * suppressedShare(world, fighter) : 1;
}

/** The share of his flinch left (1 at its start, 0 when it is over or none). */
export function flinchShare(fighter) {
  return fighter.flinch > 0 && fighter.flinchFor > 0 ? fighter.flinch / fighter.flinchFor : 0;
}

/**
 * A missile went past him (`weight`: passWeight × passFalloff): his suppression added to, and a flinch if he feels it enough
 * (the event 'nearMiss'; for the man played, the crack by his ear: the 'whizz' sound). `at`: its nearest point to him; `dir`:
 * from his head toward it (the way the view jolts away from); `speed` its speed there. Returns the flinch's seconds (0: none).
 */
export function feelNearMiss(world, fighter, weight, { at = null, dir = null, speed = 0, miss = 0, by = null } = {}) {
  if (!(weight > 0) || fighter.body.gear.machine) return 0;
  // Heard by the man played: a ball's crack (or a slow ball's whizz) going by his ear. (An arrow's whizz the sound reads off the
  // arrows in the air themselves, audio/engine.js: a ball is never in the air there.)
  if (fighter.player && world.ear && at && speed > NEAR_MISS.ballFrom) soundEvent(world, 'whizz', { at, speed, closest: miss, who: fighter.id });
  fighter.suppressed = suppressionLevel(world, fighter) + weight;
  fighter.suppressedAt = world.time;
  // (And it shakes him, for longer than the flinch: VOLLEY_SHOCK.)
  addVolleyShock(world, fighter, weight);
  // (Shot at: his side is under fire, ai.js reads it, as a hit's.)
  fighter.underFireAt = world.time;
  (world.underFire ??= {})[fighter.corner] = world.time;
  const seconds = NEAR_MISS.most * suppressedShare(world, fighter);
  if (seconds < NEAR_MISS.least || seconds <= (fighter.flinch ?? 0)) return 0;
  fighter.flinch = seconds;
  fighter.flinchFor = seconds;
  const tally = (world.nearMisses ??= { flinches: 0, seconds: 0 });
  tally.flinches += 1;
  tally.seconds += seconds;
  world.events.push({ time: world.time, kind: 'nearMiss', fighter: fighter.id, attacker: by, seconds, strength: Math.min(1, seconds / NEAR_MISS.most), normal: dir ? [-dir[0], -dir[1], -dir[2]] : null, point: at, speed, effects: ['flinches from a near miss'] });
  return seconds;
}

/**
 * A round's near misses: of `passed` (each { fighter, miss, speed, joules, point, on }: the men it went by, nearest), those it
 * did not hit, felt (feelNearMiss). Returns how many flinched.
 */
export function feelPasses(world, shooter, passed) {
  let flinched = 0;
  for (const pass of passed.values()) {
    const weight = passWeight(pass.speed, pass.joules) * passFalloff(pass.miss);
    if (weight <= 0) continue;
    const towards = [pass.point[0] - pass.on[0], pass.point[1] - pass.on[1], pass.point[2] - pass.on[2]];
    const length = Math.hypot(towards[0], towards[1], towards[2]) || 1;
    if (feelNearMiss(world, pass.fighter, weight, { at: pass.point, dir: towards.map((value) => value / length), speed: pass.speed, miss: pass.miss, by: shooter?.id ?? null }) > 0) flinched += 1;
  }
  return flinched;
}

/** The hunch of a flinch (all of them, the man played's too): hips dropped, trunk bent forward, by what is left of it. */
export function flinchPose(fighter, intent) {
  const share = flinchShare(fighter);
  if (share <= 0) return;
  intent.dip += NEAR_MISS.pose.dip * share;
  intent.lean += NEAR_MISS.pose.lean * share;
}

// The hit: a missile that strikes him, whether it wounds or his armour or his shield stops it. The near miss's flinch at its
// fullest, and the blow on top of it (one rule, an arrow, a bolt or a ball):
// - The startle and the pain (`flinch`): the same flinch (Landis and Hunt's startle pattern; physics.js: no blow begun, no
//   shot fired, no step forward at its start, his guard down), of up to `most` s, by the energy the missile put into him
//   (`full` J in full, to the `power`): what went into his flesh, or what his armour took on its face and passed to the body
//   behind it as a blunt blow (an arrow stopped by mail is still ~100 J on the ribs, a hammer's tap: a man in harness felt
//   every arrow that did not go in, and bowed his head to them, as the French did walking into the arrows at Agincourt);
//   of one his shield took or a hard face turned (glanced, bounced off), `spared` of it. × his steadiness, of which only
//   `steadied` counts: a veteran's nerve holds the startle down, not the pain.
// - The guard knocked out of line (`guard`): into his shield, or an arm he guards with, the missile's momentum moves that
//   arm (its upper arm and forearm, and the shield or the weapon in that hand) by momentum ÷ mass; past `from` m/s he reels
//   (physics.js reelBy: the deflect's jarred arm, his stroke gone and his guard with it), in full at `full` m/s. A war
//   arrow (~3.6 N·s) into a shield on a 7 kg arm, ~0.5 m/s: a short reel; a crossbow's bolt or a musket's ball, more.
// Nothing is per unit or per battle: a charge walking into the shooting is slowed and opened by as many hits as it takes, an
// armoured man flinching less long (nothing gets in) than a bare one hit, but flinching (Nagashino's palisade, Agincourt's
// stakes: the shooters and the men behind the works got the first blows, Turnbull, "Nagashino 1575", 2000; Curry, "Agincourt", 2005).
export const MISSILE_HIT = {
  on: true,
  most: 1,
  full: 400,
  power: 0.5,
  spared: 0.25,
  steadied: 0.5,
  guard: { from: 0.3, full: 1.5 },
};

/** The mass (kg) a missile into his `side` arm (or his shield, the left) has to move: the arm, and the shield or the weapon in that hand. */
function guardMass(fighter, side) {
  const segments = fighter.body.segments;
  const arm = (segments[`${side}UpperArm`]?.mass ?? 2) + (segments[`${side}Forearm`]?.mass ?? 1.5);
  const shield = side === 'l' && fighter.shield ? fighter.shield.spec?.mass ?? 0 : 0;
  const weapon = fighter.weapon?.held && fighter.weapon.main === side ? fighter.weapon.spec?.mass ?? 0 : 0;
  return arm + shield + weapon;
}

/**
 * A missile struck him (MISSILE_HIT): `joules` the energy it put into him (or into the shield or the face that turned it,
 * with `spared`), `momentum` (N·s) what it carried, `guard` the arm it struck him on that he guards with ('l', 'r'; the
 * shield the left), `event` the hit's. His flinch, and his guard knocked out of line. Returns the flinch's seconds (0: none).
 */
export function feelHit(world, fighter, { joules = 0, momentum = 0, spared = false, guard = null, event = null } = {}) {
  const spec = MISSILE_HIT;
  if (!spec.on || fighter.state !== 'up' || fighter.body.gear.machine) return 0;
  if (guard) {
    const knock = momentum / guardMass(fighter, guard);
    if (knock > spec.guard.from && event) reelBy(world, fighter, Math.min(1, (knock - spec.guard.from) / (spec.guard.full - spec.guard.from)), event);
  }
  const felt = Math.min(1, (Math.max(0, joules) * (spared ? spec.spared : 1)) / spec.full) ** spec.power;
  const steady = Math.min(1, steadyUnderFire(world, fighter));
  const seconds = spec.most * felt * (1 - spec.steadied + spec.steadied * steady);
  if (seconds < NEAR_MISS.least || seconds <= (fighter.flinch ?? 0)) return 0;
  fighter.flinch = seconds;
  fighter.flinchFor = seconds;
  event?.effects.push(`flinches (${seconds.toFixed(1)} s)`);
  return seconds;
}
