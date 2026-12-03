// Battle Mode's generals (the user's call, 2026-11-28: the man played is his side's general). In a Battle Mode fight
// (sim.js createSim, `setup.battleMode`: a set battle or the custom battle, never story mode, level mode, the Last Gate or a
// duel) each side has a commander: the man played on his side, the side's standard leader on the other (physics.js
// raiseStandards). Every commander, the player's and the AI's, is a better fighter than his men (BATTLE_GENERAL: his skill
// half as much again, capped at a master's, and his muscles a tenth stronger, not taller), so he lasts in the press, and
// he is the only one who gives orders (command.js canCommand). He has elite guards, a few, more the more men his side has
// (guardCount: one at ten men, one more each time the side doubles, five at most):
// added on top of a custom battle's men, drawn from a set battle's own (Agincourt's 35 stay 35). They take no place in the
// ranks; they keep by him and go for whoever comes at him (ai.js keepByGeneral). Fallen, he is demoted for good: command
// passes to an AI successor as it always has (ai.js keepGenerals), never to the man the player wakes as, and his guards,
// who know nothing of that hand-off, fight on as loose men.

import { noBetterKit } from './armycost.js';
import { P } from './body.js';
import { handling } from './handling.js';
import { isMounted } from './horses.js';
import { inFight, joinWorld } from './physics.js';
import { mountFootprint } from './physics/mounted.js';
import { sideDoctrine } from './doctrine.js';

export const BATTLE_GENERAL = {
  // The commander's bump: his skill × `skill` (capped at 1), his muscles' forces × `strength`.
  skill: 1.5,
  strength: 1.1,
  // His guards (guardCount): the first at `guardsFrom` men of his side, one more each time the side doubles, never more
  // than `guardsMost`: a general's bodyguard was a handful of picked men about him, not a share of the army (a tenth of a
  // thousand would be a company, and a hundred men about one man is a knot, not a guard).
  guardsFrom: 10,
  guardsMost: 5,
  // Each guard has his own place round him (guardSlot): `ring` m from him, at the `slots` bearings (degrees from his facing,
  // the first filled first: his flanks behind him, then his back, then his flanks before him), 60° apart, so neighbours
  // stand `ring` m apart as well (a chord of 60° is the radius), clear of each other's elbows and of his. The front is left
  // open: he sees and goes forward. Where a horse is among them, the ring is a horse's length (`horse` of it) at the
  // least, so the horses stand clear nose to tail. Past the fifth place, the bearings again on rings further out.
  ring: 2,
  horse: 1.1,
  slots: [120, -120, 180, 60, -60],
  // With nothing to do a guard goes to his place and stands once within `settle` m of it (`settleRider` on a horse); he
  // never strays past `keep` m of the general (back at a run).
  settle: 0.6,
  settleRider: 1.2,
  keep: 6,
};

/**
 * How many guards a side of `sideMen` men gives its general: none under `guardsFrom`, then one, and one more each time
 * the side doubles, to `guardsMost` (10 men 1, 20 2, 40 3, 80 4, 160 and more 5).
 */
export function guardCount(sideMen) {
  const spec = BATTLE_GENERAL;
  if (sideMen < spec.guardsFrom) return 0;
  return Math.min(spec.guardsMost, 1 + Math.floor(Math.log2(sideMen / spec.guardsFrom) + 1e-9));
}

/**
 * The `index`th guard's place round a general standing at `at` ([x, z]) facing `yaw` (his facing on the floor is
 * [cos yaw, -sin yaw]), on a ring of `ring` m (guardRing): [x, z].
 */
export function guardSlot(at, yaw, index, ring = BATTLE_GENERAL.ring) {
  const { slots } = BATTLE_GENERAL;
  const out = Math.floor(index / slots.length);
  const angle = yaw + (slots[index % slots.length] * Math.PI) / 180 + (out * Math.PI) / 6;
  const radius = ring * (1 + out);
  return [at[0] + Math.cos(angle) * radius, at[1] - Math.sin(angle) * radius];
}

/** The ring a general's guards stand on: BATTLE_GENERAL `ring`, or a horse's length where he or they ride (`riders`: inputs). */
function guardRing(riders) {
  const lengths = riders.map((inputs) => mountFootprint(inputs).length * BATTLE_GENERAL.horse);
  return Math.max(BATTLE_GENERAL.ring, ...lengths);
}

/** Whether this man may command his side: anyone, outside Battle Mode; in it, only his side's commander. */
export function isCommander(world, fighter) {
  return !world.battleMode || world.commanders?.[fighter.corner] === fighter.id;
}

/** The commander fell: nobody commands the side again (an AI successor leads it, ai.js keepGenerals, but gives no orders). */
export function demote(world, corner) {
  world.commanders[corner] = null;
}

// Where a man stands on the floor, [x, z] (not terrain.js floorAt, the floor's height: the bundle is one scope).
const spotOf = (fighter) => [fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2]];

/**
 * The man the player wakes as when `fallen` dies: the nearest of his side still on his feet (not fled, not crawling), or null.
 * An ordinary soldier: never the side's living general (a man played who began as an ordinary fighter does not wake into
 * the command by dying beside him), nor the AI successor leading the side after its commander fell.
 */
export function handOffTarget(world, fallen) {
  const at = spotOf(fallen);
  const general = world.commanders?.[fallen.corner] ?? null;
  // Nor the AI's general (ai.js keepGenerals): once the commander falls nobody commands, but a successor leads the side,
  // and waking as him would make the "ordinary soldier" the man the loose guards close round, whose death falls twice.
  const leader = world.generals?.[fallen.corner]?.id ?? null;
  let best = null;
  let least = Infinity;
  for (const fighter of world.fighters) {
    if (fighter === fallen || fighter.id === general || fighter.id === leader || fighter.corner !== fallen.corner || fighter.state !== 'up' || fighter.fled || fighter.crawling) continue;
    const apart = Math.hypot(fighter.x[P.pelvis * 3] - at[0], fighter.x[P.pelvis * 3 + 2] - at[1]);
    if (apart < least) {
      least = apart;
      best = fighter;
    }
  }
  return best;
}

/**
 * The inputs a custom battle's `index`th guard is made from: `retainer(general's inputs, index)` (the custom battle's,
 * randomarmy.js guardRetainer: his faction's retainer, the Iron Man's general's retainers, the daimyō's samurai, plate for
 * plate, Bayara for the Bayara, on horse if he rides, in his side's colours), else his general's own; never leading, and
 * never better equipped than him (armycost.js kitLevel): a retainer who would be is the general's own kind instead.
 * (Handed in by the sim, sim.js createSim, so a fight that is no custom battle loads nothing of the random armies.)
 */
export function guardInputs(general, index = 0, retainer = null) {
  const own = general.body.inputs;
  const made = retainer?.(own, index);
  // Never better equipped than his general (the user's rule, 2026-12-01; armycost.js kitLevel): else a man as he is.
  const { leads, ...inputs } = made && noBetterKit(made, own) ? made : structuredClone(own);
  return inputs;
}

/** A name not yet in the fight: `name` numbered whole ("Sir John 2", not "Sir 2"). */
function freshName(world, name) {
  const taken = new Set(world.fighters.map((fighter) => fighter.body.inputs.name));
  let fresh = name;
  for (let count = 2; taken.has(fresh); count += 1) fresh = `${name} ${count}`;
  return fresh;
}

/** The general's bump (BATTLE_GENERAL): more skill, stronger muscles, and his weapons' handling worked out again with them. */
function bump(fighter) {
  const body = fighter.body;
  body.skill = Math.min(1, body.skill * BATTLE_GENERAL.skill);
  for (const forces of [body.muscleForce, body.strikeForce, body.motorForce]) {
    for (let index = 0; index < forces.length; index += 1) forces[index] *= BATTLE_GENERAL.strength;
  }
  for (const weapon of [fighter.weapon, fighter.offWeapon]) if (weapon) weapon.handling = handling(body, weapon.spec);
}

/**
 * A set battle's guards: the men of his side nearest him, no better equipped than he is first (armycost.js kitLevel),
 * then of his arm (riders for a rider, men on foot for a man on foot), never the man with the standard or the one the ranks form on; each taken out of the ranks and off his wing.
 * (Agincourt's 35 stay 35: the guards are of them.)
 */
function drawGuards(world, general, count) {
  const at = spotOf(general);
  const apart = (fighter) => Math.hypot(fighter.x[P.pelvis * 3] - at[0], fighter.x[P.pelvis * 3 + 2] - at[1]);
  // (Not the man any body of ranks forms on, whichever it is: formation.js formUp.)
  const kept = new Set([general.id, world.standards?.[general.corner]?.leader, ...Object.values(world.formations ?? {}).map((formation) => formation.leader)]);
  // Nor a gun's crew (their post is at the gun), a man not yet in the fight (dormant, or one levelmode drives), nor one
  // lying hidden where his general is not (an ambush he is not in).
  const able = (fighter) => fighter.gunCrew === undefined && !fighter.dormant && !fighter.driven && Boolean(fighter.hidden) === Boolean(general.hidden);
  const men = world.fighters.filter((fighter) => fighter.corner === general.corner && !kept.has(fighter.id) && able(fighter));
  const sameArm = (fighter) => Boolean(fighter.mount) === Boolean(general.mount);
  // Men no better equipped than he is first (the user's rule, 2026-12-01; armycost.js kitLevel); a side with too few of
  // them makes up the rest from its better men, as before.
  const fits = new Map(men.map((fighter) => [fighter.id, noBetterKit(fighter.body.inputs, general.body.inputs)]));
  const fit = (fighter) => Number(fits.get(fighter.id));
  men.sort((a, b) => fit(b) - fit(a) || Number(sameArm(b)) - Number(sameArm(a)) || apart(a) - apart(b));
  const guards = men.slice(0, count);
  for (const guard of guards) {
    const formation = guard.slot ? world.formations?.[guard.formation] : null;
    if (formation) formation.members = formation.members.filter((id) => id !== guard.id);
    guard.slot = null;
    guard.formation = undefined;
    guard.wing = undefined;
  }
  return guards;
}

/** A custom battle's guards: new men (guardInputs, of `retainer`), each at his own place round him (guardSlot), facing as he does. */
function addGuards(world, general, count, retainer) {
  const at = general.mount ? general.mount.at : spotOf(general);
  const yaw = general.mount ? general.mount.yaw : general.yaw;
  const made = Array.from({ length: count }, (_, index) => guardInputs(general, index, retainer));
  const ring = guardRing([general.body.inputs, ...made].filter(isMounted));
  return made.map((inputs, index) => {
    inputs.name = freshName(world, inputs.name);
    const guard = joinWorld(world, inputs, { corner: general.corner, at: guardSlot(at, yaw, index, ring), yaw: general.yaw });
    guard.guardRing = ring;
    return guard;
  });
}

/**
 * Battle Mode, once, as the world is made (sim.js createSim): each side's commander (`world.commanders`: the man played,
 * the `playerIndex`th of `playerCorner`, on his side; its standard leader on the other, or none where it is too small to
 * raise one), his bump, and his guards (`fighter.guardOf`: the commander's id), `guardCount` of his side's men: added on top
 * of them in a custom battle (`custom`; each made by `retainer`, as guardInputs'), drawn from them in a set battle; or,
 * where `guards[corner]` is set, that many.
 */
export function armGenerals(world, { playerCorner = null, playerIndex = 0, custom = false, retainer = null, guards: counts = null } = {}) {
  world.battleMode = true;
  world.commanders = { red: null, blue: null };
  for (const corner of ['red', 'blue']) {
    const side = world.fighters.filter((fighter) => fighter.corner === corner);
    // (A side that fights by doctrine has no general on the field, doctrine.js: no commander, no bump, no guards.)
    if (sideDoctrine(world, corner)) continue;
    const general = corner === playerCorner ? side[playerIndex] ?? side[0] : world.fighters[world.standards?.[corner]?.leader];
    if (!general) continue;
    world.commanders[corner] = general.id;
    bump(general);
    // (`guards`: a level's own count for a side, the battle tutorial's two retainers, battletutorial.js; else guardCount.)
    const count = counts?.[corner] ?? guardCount(side.length);
    if (!count) continue;
    const guards = custom ? addGuards(world, general, count, retainer) : drawGuards(world, general, count);
    // (Each his own place round him, guardSlot: a set battle's guards, drawn from the nearest men, walk to theirs.)
    const ring = guards[0]?.guardRing ?? guardRing([general, ...guards].filter((man) => man.mount).map((man) => man.body.inputs));
    guards.forEach((guard, index) => {
      guard.guardOf = general.id;
      guard.guardIndex = index;
      guard.guardRing = ring;
    });
  }
}

/**
 * Whether the world was armed (armGenerals) with the `index`th man of `corner` as that side's general, the man played. The
 * page asks it as the player takes a side over a world already made (main.js takeSide): a world made for the other side's
 * player has that side's standard leader in command here, and is made again for the side taken. Not in Battle Mode: true.
 */
export function armedFor(world, corner, index = 0) {
  if (!world.battleMode || sideDoctrine(world, corner)) return true;
  const side = world.fighters.filter((fighter) => fighter.corner === corner);
  return world.commanders?.[corner] === (side[index] ?? side[0])?.id;
}

/**
 * Once a think (ai.js keepGenerals): a commander fallen is demoted for good, his guards let go to fight on loose. The man
 * played falls only out of the fight (down and out, or fled: crawling by his own choice is not falling); an AI commander
 * as an AI general does (out, fled, crawling off, or broken and running).
 */
export function keepCommanders(world) {
  if (!world.battleMode) return;
  for (const corner of ['red', 'blue']) {
    const id = world.commanders[corner];
    const commander = id === null ? null : world.fighters[id];
    if (!commander) continue;
    const fallen = !inFight(commander) || (!commander.player && (commander.crawling || commander.panicked));
    if (!fallen) continue;
    demote(world, corner);
    for (const fighter of world.fighters) if (fighter.guardOf === id) fighter.guardOf = null;
  }
}
