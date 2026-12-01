// Mounted fighting, the AI's half: how a man on a horse fights (charges:
// at his man at the gallop, a blow in passing, past, wheel round, again)
// and how a man on foot meets one (a long spear braced at the horse; anyone
// else out of its way, striking as it passes). What a blow does is the
// physics' (physics/mounted.js): the horse's speed is in the blade's.

import { P } from './body.js';
import { MOVES, STYLES, moveRange } from './moves.js';
import { aimPoint, bladeFor, dropWeapon, point, throwPunch, toLocal, WORLD } from './physics.js';
import { chargeLine, leanedShoulder, mountJump, mountJumpBlocked, mountJumpLead, mountJumpOf, steerInside, turnRadius } from './physics/mounted.js';
import { ammoCarried } from './physics/ranged.js';
import { DOG_JUMP } from './robotdogs.js';
import { vec, yawRotate } from './pose.js';

/**
 * The tunables of riding to fight.
 * - leadMost: s at most a rider leads his man (rides at where he will be).
 * - lookAhead: s ahead a rider (or a man on foot) reckons where the two of
 *   them will be when a blow he begins now lands.
 * - contactAt: the share of a swing's extension (from its windup to its
 *   full extent) at which it lands, for that reckoning (the blade is late to
 *   the mark the hand sends it to, by the wrist's turning: measured, a swing
 *   lands at its full extent); a thrust lands where its point is out (the
 *   move's `extendShare`).
 * - reachShare: of his reach from the shoulder (arm and weapon) he lets a blow go at. * - couchAhead: s before the point would meet him that the lance is couched (its carry does the rest).
 * - rest: s after a blow before the next.
 * - passing: closing faster than this (m/s), a cut waits until it would
 *   land no more than `early` s before the two are nearest (abreast); a
 *   point, driven along the line he rides at the man, goes while the man is
 *   within `cone` rad of it.
 * - archer: a horse archer (skirmish) rides round the body of men his man stands
 *   in (his side's men on foot within `body` m of him) at a canter, `standoff` m
 *   off its edge (each man's own, within `spread` of the noise's aim), the body on
 *   his left (the bow side), turning in by `inward` rad per radius off his ring (a
 *   gun from the saddle rides round its man, `gunRadius` m off); from further than
 *   `approach` rings off he rides in on a line that will pass his man on his left.
 *   He looses at a man within `range` m (Mongol and Parthian practice: aimed shots
 *   inside fifty or sixty metres) who is within his bow arm's sweep: on the bow
 *   side as far round as his shoulders turn off the horse's line
 *   (WORLD.mount.twist) and `arc.left` further with the arm, on the off side only
 *   `arc.right` off the horse's line; never past a friend within `friend` m of the
 *   line, nor past the mark within `beyond` m (a miss flies on). He never lets
 *   heavier men come to him: an enemy rider within `wary.horse` m closing faster
 *   than `closing` m/s, or a man on foot within `wary.foot` m, and he gallops away
 *   from them (the ground's edge, within `wall` m, pushing him back along it; his
 *   own side's horses within `crowd` m pushing him off them), for `away` s at least
 *   and until they are `clear` m further off; then he wheels and comes back to
 *   shoot. His quiver counted (a kit's `quiver`) and empty, with his side's train
 *   on the field, he rides back to it and is given a fresh one there (`resupply`:
 *   the last `near` m at a trot; within `radius` m of it, `seconds` s to take it),
 *   `loads` times at most: the train's store is shared out among the whole host, and
 *   it runs out. After that, his quiver empty, he lets the bow go, draws his sword and
 *   closes (he does not ride round them for ever).
 * - melee: two riders within `within` m closing slower than `closing` m/s
 *   fight beside each other: he rides to his man's side, at his pace and
 *   up to `closeIn` m/s more per m he is off it (`slowest` at least while he is
 *   a metre or more from his place: arrived, he may stand, turning on the spot). Two
 *   riders slower than `still` m/s each stand and let the other come, by a draw of
 *   `standing` (a chance) every `reroll` s.
 * - brace: a man on foot with a weapon this long (m) or more stands to a
 *   charging horse with it; `charging`: a horse closing faster than this
 *   (m/s) within `within` m is a charge.
 * - dodge: a man on foot without one gets off the horse's line (running).
 * - noise: the small differences each pass is drawn with, once at the start of
 *   each charge (so two riders who would do the same thing do not): the aim line
 *   `aim` m to either side of the one he would ride, a pause before he commits
 *   of up to `pause` s (the charges of a line start a little apart), his pace
 *   `pace` slower at most (a share), the side he turns to when his man is behind
 *   him (a bias of `wheel` rad on his turn).
 * - wheel: turning more than `from` rad towards a point, he slows to a pace
 *   whose turning circle is `room` of the distance to it (a horse that cannot
 *   turn inside the circle of a man standing in it would ride round him for
 *   ever), no slower than `slowest` m/s (a step). A lancer whose man is within
 *   `clear` m and not ahead rides on for room instead (a point is not brought
 *   round on a man inside the horse's own turning circle: he would circle a
 *   crowd at a step, the lance never couched).
 * - patience: after `passes` passes, or `seconds` s, without a blow landing
 *   (on a man or his horse) a rider stops riding past and rides in beside his
 *   man at a pace that lets him strike (as two riders who are together do).
 * - assist: the player's charge (chargeAt): after the pass he rides on `through` m past his man before he wheels,
 *   and it is over once he faces him again within `face` rad (reined in there); with his man down or gone, once his
 *   horse is slower than `halted` m/s. Tapped while he steers himself, the blow alone is readied, for `ready` s.
 *   A man near and the horse slow (closeIn: no run to him in which it would come up past RIDING.passing, and not
 *   inside the circle it turns on at its pace), he is come at as in a mêlée instead: the horse brought round and walked
 *   in to put him on the sword side, `side` rad off its head when it stands to him, and the blow made once he is in
 *   reach; given up after `ready` s without one.
 * - lane: friends' horses are steered clear of: a friend that will pass within
 *   `gap` m of him inside `look` s (at the speeds they have now) is ridden away
 *   from (`push` of the turn), and one ahead in his lane is not ridden up
 *   to (he eases to its pace); so are men of his own side on foot, standing
 *   within `footGap` m of his line ahead. `gap` is two horse lengths (a horse ~2.4 m nose to tail): a rider out of a
 *   formation keeps that from his comrades, more than a man on foot keeps (AI.elbowRoom), for a horse at the gallop
 *   (~12 m/s) needs a second and more and some metres to swerve, and two that meet are both down (physics/mounted.js
 *   crash). Ranks of horse knee to knee are a formation's (formation.js WINGS), not a loose rider's.
 * - flank: his own foot between him and his man (`corridor` m either side of the line to him, `from` m off him or
 *   further; once he is going round, `corridor` and `margin`), he does not ride into their backs: he rides round the end of them, to a point `margin` m beyond their
 *   last man (a gap of `hole` m in them ends them: a horse goes through it), level with his man, and comes at him from
 *   there, from the side. The nearer way round is taken, and kept for `keep` s unless the other becomes `switch` times
 *   shorter. The horse that rode down its own foot was a disaster recorded more than once (the French knights through
 *   their own Genoese crossbowmen at Crécy, 1346); horse behind its own infantry went round by the wings (Hannibal's
 *   at Cannae, the Ming and Manchu horse of Sarhu).
 * - robot: a robot dog (robotdogs.js) fights from its own legs. With a turret on its back, its man within `turretStand` m
 *   (too near to ride round), it stands and turns to face him, its gun laid over its head. It jumps (physics/mounted.js
 *   mountJump): over what is in its way that it can clear (`hurdle`, fieldworks.js horseBalks); aside and away from a blow
 *   (not a shot) wound up at it by a man within his weapon's reach and `dodgeReach` m more, if it can be off the ground
 *   before the blow comes (a chance of `dodge` for each blow it sees coming); and with nothing to fight with but its body,
 *   at its man in its charge, from `leap` of its leap's reach off him.
 */
export const RIDING = {
  lookAhead: 1.6,
  leadMost: 2,
  contactAt: 1,
  reachShare: 0.8,
  couchAhead: 0.9,
  rest: 0.35,
  passing: 3, early: 0.06, cone: 0.8,
  archer: {
    gunRadius: 11, inward: 0.6,
    standoff: 30, spread: 0.5, body: 12, approach: 1.6, range: 60,
    wary: { horse: 20, foot: 8 }, closing: 1.5, clear: 8, away: 2.5, wall: 10, crowd: 8, crowdPush: 0.8,
    arc: { left: 0.35, right: 0.5 },
    friend: 2.2, beyond: 15, ahead: 0.8,
    // (`loads`: one fresh quiver from the train, two in all, ~72 arrows, as many as a Mongol's two quivers held (Carpini:
    // two or three quivers a man). Surena's thousand camels kept nine thousand archers shooting through a day; a battle
    // here is minutes, and it ends: the store shared out, he closes with the sword.)
    resupply: { radius: 3, near: 15, seconds: 6, loads: 1 },
  },
  melee: { within: 4, closing: 4, slowest: 1.5, closeIn: 1.5, still: 2, standing: 0.5, reroll: 3 },
  // His horse's wind (physics/mounted.js horseTiring): a gallop spends it, so he gallops only where the speed carries him (the
  // charge's last `gallopWithin` m, where its momentum goes into the blow: a few seconds at the gallop), and rides there at a
  // canter from further off once his horse is past `fresh` of blown, as a cavalryman closed at the trot and canter and let the
  // horses go only for the last stretch; the more blown, the shorter that stretch (to `least` of it). Ridden past, he goes on
  // at a canter, not a gallop, on a horse that has spent that much.
  wind: { gallopWithin: 35, fresh: 0.25, least: 0.4 },
  brace: { length: 1.8 },
  charging: 3, within: 14,
  noise: { aim: 0.3, pause: 0.6, pace: 0.1, wheel: 0.3 },
  wheel: { room: 0.45, from: 0.3, slowest: 0.5, clear: 4 },
  patience: { passes: 3, seconds: 25 },
  lane: { gap: 5, look: 2, push: 1.8, footGap: 2.5 },
  flank: { corridor: 2.5, from: 2, hole: 6, margin: 4, keep: 2, switch: 2 },
  assist: { through: 8, face: 0.45, halted: 0.5, ready: 4, side: 1.2 },
  robot: { turretStand: 3, dodge: 0.35, dodgeReach: 0.6, leap: [0.9, 1.4] },
};

/**
 * The heading that rides a ring of `radius` m round a man (the horse archer's circle: skirmish, the gun's ring, the
 * player's circle with a bow locked on, control.js rideStick). `toward` is the heading to the ring's middle, `apart` the
 * distance to it. `turn` +1 goes round with the man on the left (clockwise from above: a quarter turn clockwise of the
 * way to him), −1 the other way. On the ring, that quarter turn, turned in or out by `inward` (rad at a radius off) to
 * keep it; from further than `approach` radii off, in on the line that meets the ring at a tangent (Infinity: never).
 */
export function ringHeading(toward, apart, radius, { turn = 1, inward = RIDING.archer.inward, approach = RIDING.archer.approach } = {}) {
  if (apart > radius * approach) return toward - turn * Math.asin(Math.min(1, radius / apart));
  const off = Math.max(-1, Math.min(1, (apart - radius) / radius));
  return toward - turn * (Math.PI / 2 - inward * off);
}

const aheadOf = (yaw) => yawRotate([1, 0, 0], yaw);
const leftwardOf = (yaw) => yawRotate([0, 0, 1], yaw);
const headingOf = (x, z) => Math.atan2(-z, x);

function weightedPick(weights, random) {
  const entries = Object.entries(weights).filter(([, weight]) => weight > 0);
  let roll = random() * entries.reduce((sum, [, weight]) => sum + weight, 0);
  for (const [key, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return key;
  }
  return entries[0]?.[0] ?? null;
}

/** How fast a man moves over the ground (m/s): his horse's, or his own steps. */
function groundVelocity(fighter) {
  if (fighter.mount) return fighter.mount.velocity ?? [0, 0, 0];
  return [fighter.rootVelocity[0], 0, fighter.rootVelocity[1]];
}

/**
 * The small differences of one pass, drawn at the start of it (the only
 * randomness of a rider's approach, so a seed gives the same fight): which side he
 * turns to, how far off his line he rides, how soon he commits, how hard he rides.
 */
function drawPass(world, ride, now) {
  const random = world.random;
  const noise = RIDING.noise;
  ride.plan = { aim: (random() * 2 - 1) * noise.aim, side: random() < 0.5 ? -1 : 1, pace: 1 - random() * noise.pace };
  ride.holdUntil = now + random() * noise.pause;
}

/** Whether a rider has landed a blow (or struck his man's horse) since he last looked; keeps count of passes and time without one. */
function keepPatience(world, fighter, ride) {
  const made = fighter.stats.landed + fighter.stats.blocked + fighter.stats.struckHorse;
  if (ride.made === undefined || made !== ride.made) {
    ride.made = made;
    ride.since = world.time;
    ride.passes = 0;
  }
  return ride.passes >= RIDING.patience.passes || world.time - ride.since > RIDING.patience.seconds;
}

/**
 * A rider held from going nearer the enemy (ai.js keepWithHisMen: a leader out ahead of his men): of the way his
 * horse is set to go, the part towards them (`toward`, [x, z], a unit way) is taken out, and he rides on across
 * it at the pace he had (round with his men, not in); set to ride straight at them, he reins in to a stand.
 */
export function reinFrom(world, fighter, toward) {
  const horse = fighter.mount;
  if (!horse?.goal) return;
  const way = aheadOf(horse.goal.heading);
  const into = way[0] * toward[0] + way[2] * toward[1];
  if (into <= 0) return;
  const across = [way[0] - into * toward[0], way[2] - into * toward[1]];
  if (Math.hypot(across[0], across[1]) < 0.2) {
    horse.goal = { heading: horse.goal.heading, speed: 0 };
    return;
  }
  horse.goal = { heading: steerInside(world, horse, headingOf(across[0], across[1])), speed: horse.goal.speed };
}

/**
 * A heading and pace turned clear of his side's other horses: each friend whose
 * path, carried on as it goes now, will pass within `lane.gap` of his own inside
 * `lane.look` s pushes him across (away from it; to the side he turns to if it is
 * dead ahead) and, if it is ahead in his lane, holds him to its pace.
 */
function keepLane(world, fighter, heading, speed) {
  const horse = fighter.mount;
  const lane = RIDING.lane;
  const wanted = aheadOf(heading);
  const left = leftwardOf(heading);
  const mine = horse.velocity ?? [0, 0, 0];
  let across = 0;
  let pace = speed;
  for (const other of world.horses) {
    if (other === horse || other.corner !== horse.corner) continue;
    const theirs = other.velocity ?? [0, 0, 0];
    const gap = [other.at[0] - horse.at[0], other.at[1] - horse.at[1]];
    const relative = [theirs[0] - mine[0], theirs[2] - mine[2]];
    const closing = relative[0] * relative[0] + relative[1] * relative[1];
    const when = closing > 1e-6 ? Math.max(0, Math.min(lane.look, -(gap[0] * relative[0] + gap[1] * relative[1]) / closing)) : 0;
    const there = [gap[0] + relative[0] * when, gap[1] + relative[1] * when];
    const apart = Math.hypot(there[0], there[1]);
    if (apart >= lane.gap) continue;
    // Which side of his way it will be: pushed to the other. Dead ahead, the side he has drawn for this pass.
    const sideways = there[0] * left[0] + there[1] * left[2];
    const urgency = (1 - apart / lane.gap) * (1 - 0.5 * when / lane.look);
    const sign = Math.abs(sideways) < 0.3 ? fighter.ride?.plan?.side ?? 1 : -Math.sign(sideways);
    across += sign * urgency;
    // Ahead of him in his lane (not beside): no faster than it goes.
    const ahead = gap[0] * wanted[0] + gap[1] * wanted[2];
    if (ahead > 0 && Math.abs(sideways) < lane.gap * 0.5) pace = Math.min(pace, Math.max(horse.paces.walk, Math.hypot(theirs[0], theirs[2]) + 0.5 * Math.max(0, ahead - 2.4)));
  }
  // Men of his own side on foot (a rider unhorsed, the foot of his line) are steered round as well, as they stand.
  for (const man of world.fighters) {
    if (man.mount || man.corner !== horse.corner || man.state === 'out') continue;
    const at = point(man.x, P.pelvis);
    const gap = [at[0] - horse.at[0], at[2] - horse.at[1]];
    const ahead = gap[0] * wanted[0] + gap[1] * wanted[2];
    const sideways = gap[0] * left[0] + gap[1] * left[2];
    if (ahead < 0 || ahead > lane.look * Math.max(4, Math.abs(horse.speed)) || Math.abs(sideways) >= lane.footGap) continue;
    const sign = Math.abs(sideways) < 0.3 ? fighter.ride?.plan?.side ?? 1 : -Math.sign(sideways);
    across += sign * (1 - Math.abs(sideways) / lane.footGap) * Math.max(0, 1 - ahead / (lane.look * Math.max(4, Math.abs(horse.speed))));
  }
  if (across === 0) return { heading, speed: pace };
  const push = Math.max(-1, Math.min(1, across)) * lane.push;
  const turned = [wanted[0] + left[0] * push, wanted[2] + left[2] * push];
  return { heading: headingOf(turned[0], turned[1]), speed: pace };
}

/**
 * Where to ride to get round his own foot (RIDING.flank), or null with none of them in his way to `target` ([x, 0, z]).
 * The men of his side on foot between him and his man, near the line, are his side's body there; it ends, each way,
 * at its last man before a gap of `hole` m. He rides for the nearer end, `margin` m beyond it and level with his man.
 */
function roundOwnFoot(world, fighter, me, target) {
  const spec = RIDING.flank;
  const ride = fighter.ride;
  const kept = ride?.flank;
  // Once going round, the way is wider (by `margin`) before he turns in: not cut close round their last man.
  const corridor = spec.corridor + (kept ? spec.margin : 0);
  const to = [target[0] - me[0], target[2] - me[2]];
  const length = Math.hypot(to[0], to[1]);
  if (length < spec.from) {
    if (ride) ride.flank = null;
    return null;
  }
  const along = [to[0] / length, to[1] / length];
  const left = [-along[1], along[0]];
  // Each of his own on foot level with the way to his man (from beside him to just past his man): how far across the line.
  const across = [];
  let blocked = false;
  for (const man of world.fighters) {
    if (man.mount || man.corner !== fighter.corner || man.state !== 'up' || man.dormant || man.hidden) continue;
    const dx = man.x[P.pelvis * 3] - me[0];
    const dz = man.x[P.pelvis * 3 + 2] - me[2];
    const forward = dx * along[0] + dz * along[1];
    if (forward < 1 || forward > length + 1) continue;
    const side = dx * left[0] + dz * left[1];
    across.push(side);
    if (Math.abs(side) < corridor) blocked = true;
  }
  if (!blocked) {
    if (ride) ride.flank = null;
    return null;
  }
  across.sort((a, b) => a - b);
  // From the men in the way outward, each way, to the last man before a gap a horse goes through.
  const edge = (sign) => {
    const inWay = across.filter((side) => Math.abs(side) < corridor);
    let reached = sign > 0 ? Math.max(...inWay) : Math.min(...inWay);
    for (;;) {
      const further = across.filter((side) => sign * (side - reached) > 0 && sign * (side - reached) < spec.hole);
      if (!further.length) return reached + sign * spec.margin;
      reached = sign > 0 ? Math.max(...further) : Math.min(...further);
    }
  };
  const ways = { 1: edge(1), [-1]: edge(-1) };
  let sign = Math.abs(ways[1]) <= Math.abs(ways[-1]) ? 1 : -1;
  if (kept && world.time - kept.at < spec.keep && Math.abs(ways[kept.sign]) < spec.switch * Math.abs(ways[-kept.sign])) sign = kept.sign;
  if (ride && (!kept || kept.sign !== sign)) ride.flank = { sign, at: world.time };
  const offset = ways[sign];
  return [target[0] + left[0] * offset, 0, target[2] + left[1] * offset];
}

/** The pace to turn at, slowed until his turning circle fits inside the room he has to his man. */
function wheelPace(horse, distance) {
  const room = distance * RIDING.wheel.room;
  let pace = WORLD.mount.turnSpeed;
  while (pace > RIDING.wheel.slowest && turnRadius(horse, pace) > room) pace = Math.max(RIDING.wheel.slowest, pace * 0.85);
  return pace;
}

/** From the shoulder, how far a move reaches: the arm and, with a weapon, the weapon. */
function reachFromShoulder(fighter, spec) {
  const L = fighter.body.lengths;
  const arm = L.upperArm + L.forearmToFist;
  const blade = spec.path === 'blade' ? bladeFor(fighter, spec) : null;
  if (spec.reach === 'weapon' && blade?.held) return arm + (blade.spec.reach ?? blade.spec.length * (spec.mode === 'thrust' ? 0.95 : 0.9));
  return arm;
}

/** When a move begun now lands (s), or one `from` s into it has left to land: its windup and part of its extension, at his pace with the weapon. */
export function contactTime(fighter, spec, from = 0) {
  const blade = spec.path === 'blade' ? bladeFor(fighter, spec) : null;
  const pace = blade?.held ? (blade.handling?.speed ?? 1) : 1;
  const heavy = blade?.held ? Math.max(1, Math.sqrt(blade.spec.mass / WORLD.weapons.heavyFrom)) : 1;
  const at = spec.windup + (spec.mode === 'thrust' ? spec.extendShare ?? 0.75 : RIDING.contactAt) * (spec.extendUntil - spec.windup);
  return (Math.max(0, spec.windup - from) * heavy + Math.max(0, at - Math.max(from, spec.windup))) / pace;
}

/**
 * A blow from the saddle steered on while it is in the air: aimed (in his own
 * frame, which the horse carries) at where his man will be when the blade
 * gets there, reckoned from where he is now and the time it has left. The
 * first reckoning, at the throw, is out by what the man did since, and by
 * the hand's and the wrist's lag; this one closes in as the blow does.
 */
export function steerBlow(fighter, opponent) {
  const punch = fighter.punch;
  const spec = punch?.spec;
  if (!spec || spec.path !== 'blade' || spec.couched || punch.at || punch.target !== opponent.id || punch.load > 0) return;
  const left = contactTime(fighter, spec, punch.t);
  // (Past the moment the aim is passed through, it is left as it was.)
  if (left <= 0) return;
  const ahead = vec.scale(vec.sub(groundVelocity(opponent), groundVelocity(fighter)), left);
  punch.aim = toLocal(fighter, vec.add(vec.add(aimPoint(opponent, punch.zone), ahead), punch.miss ?? [0, 0, 0]));
}

/**
 * Where a blow begun now meets its man (`markOf(target)`, carried on as he goes for the time it takes to land, `t`), and
 * whether it reaches him then: from his striking shoulder (carried on as he goes), from the saddle as far out as he leans
 * to the mark (physics/mounted.js saddleReach), within `share` of the arm and blade's length (RIDING.reachShare: a pass's
 * blow is made with some to spare, the moment going by). `gap`: from the shoulder to the mark.
 */
export function blowReach(fighter, target, spec, markOf, t = contactTime(fighter, spec), share = RIDING.reachShare) {
  const mine = groundVelocity(fighter);
  const mark = vec.add(markOf(target), vec.scale(groundVelocity(target), t));
  const sitting = point(fighter.x, P[`${spec.limb[0]}Shoulder`]);
  const leaning = fighter.mount && spec.path === 'blade' && !spec.couched;
  const shoulder = vec.add(leaning ? leanedShoulder(fighter, sitting, vec.sub(mark, vec.scale(mine, t))) : sitting, vec.scale(mine, t));
  const gap = vec.sub(mark, shoulder);
  return { mark, gap, reaches: vec.length(gap) <= reachFromShoulder(fighter, spec) * share };
}

/**
 * A blow asked for from the saddle at a man already within its reach, in a mêlée (the two of them closing or passing no
 * faster than RIDING.passing): made at once, at him (`zone`), aimed where he will be when it lands and steered on from
 * there (steerBlow), the rider leaning out to him as far as it needs (physics/mounted.js saddleReach). Not a couched point
 * (that is the charge's), nor a shot. True if thrown.
 */
export function saddleBlowAt(world, fighter, man, move, zone) {
  const spec = MOVES[move];
  if (!fighter.mount || !man || spec?.kind !== 'strike' || spec.path === 'aim' || spec.couched || fighter.punch) return false;
  if (vec.length(vec.sub(groundVelocity(man), groundVelocity(fighter))) > RIDING.passing) return false;
  const aimZone = spec.zones.includes(zone) ? zone : spec.zones[0];
  const t = contactTime(fighter, spec);
  // (Asked for, at a man standing by him: as far as the arm and blade go, the lean's whole reach. RIDING.reachShare is the
  // pass's, a moment chosen with room to spare.)
  if (!blowReach(fighter, man, spec, (who) => aimPoint(who, aimZone), t, 1).reaches) return false;
  // (His man for the blow: throwPunch strikes at the man he fights.)
  fighter.focus = man.id;
  if (!throwPunch(world, fighter, move, zone) || fighter.punch.target !== man.id) return false;
  const { mark } = blowReach(fighter, man, spec, (who) => aimPoint(who, fighter.punch.zone), t);
  fighter.punch.aim = toLocal(fighter, vec.add(vec.sub(mark, vec.scale(groundVelocity(fighter), t)), fighter.punch.miss ?? [0, 0, 0]));
  fighter.punch.rideOffset = fighter.yaw - fighter.mount.yaw;
  return true;
}

/** +1 if his blade is in his right hand (the sword side, his right), −1 in his left. */
function swordSide(fighter) {
  return (fighter.weapon?.held ? fighter.weapon.main : 'r') === 'l' ? -1 : 1;
}

/**
 * Whether a man out of the blow's reach (`move`) is come at as in a mêlée (chargeAt's 'close') rather than charged: one
 * rule from the distance, the closing speed and the horse's turning. A charge is a run in which the horse comes up to a
 * pace: from the speed it closes on him at now, at its acceleration, over the ground between them less the blow's reach,
 * it would meet him no faster than RIDING.passing (the line between a mêlée and a pass: saddleBlowAt, strikeInPassing),
 * so there is no charge to be had; and he is outside the circle the horse turns on at the pace it goes (a fast horse
 * cannot be turned onto a man inside its turn: it rides on and wheels, the charge). A couched point is the charge's.
 * Already stepping in to him (`stepping`), the pace he is walked in at is the mêlée's own, not a run begun: only the man's
 * own coming on counts, and the horse is his to turn.
 */
export function closeIn(fighter, man, move, stepping = false) {
  const horse = fighter.mount;
  const spec = MOVES[move];
  if (!horse || !man || spec?.kind !== 'strike' || spec.couched || spec.path === 'aim') return false;
  const style = STYLES[fighter.style];
  if (style?.couchedCharge && fighter.weapon?.held && fighter.weapon.kind === style.weapon) return false;
  const at = man.mount ? [man.mount.at[0], 0, man.mount.at[1]] : point(man.x, P.pelvis);
  const to = [at[0] - horse.at[0], at[2] - horse.at[1]];
  const distance = Math.hypot(to[0], to[1]);
  if (distance < 1e-6) return true;
  const way = [to[0] / distance, to[1] / distance];
  const relative = vec.sub(stepping ? [0, 0, 0] : groundVelocity(fighter), groundVelocity(man));
  const closing = Math.max(0, relative[0] * way[0] + relative[2] * way[1]);
  const run = Math.max(0, distance - reachFromShoulder(fighter, spec));
  if (Math.sqrt(closing * closing + 2 * horse.accel * run) > RIDING.passing) return false;
  if (stepping) return true;
  // Inside the turning circle on his side (centre a radius off square to the horse's line): d < 2 R |sin θ|.
  const forward = aheadOf(horse.yaw);
  const across = forward[0] * way[1] - forward[2] * way[0];
  return distance > 2 * turnRadius(horse, Math.abs(horse.speed)) * Math.abs(across);
}

/**
 * The player's mêlée approach (chargeAt's 'close', closeIn): the blow made as soon as he is within its reach, standing or
 * at a walk (saddleBlowAt); till then the horse walked in on the line that brings his man up on the sword side
 * (passWidth off him), at a pace that eases as it gets there, and once there turned on the spot to put him `side` off its
 * head. Over once the blow is made and done ('beside'); given up after `ready` s without one ('lapsed'), or charged if he
 * gets away out of a mêlée's distance. True while it goes on.
 */
function closeOnHim(world, fighter, charge, opponent, setGoal, me, target, along, distance) {
  const horse = fighter.mount;
  const spec = RIDING.assist;
  if (!charge.struck && saddleBlowAt(world, fighter, opponent, charge.move, charge.zone)) {
    charge.struck = true;
    charge.struckAt = world.time;
  }
  if (charge.struck) {
    horse.goal = { heading: horse.yaw, speed: 0 };
    if (fighter.punch) return true;
    charge.end = 'beside';
    return false;
  }
  if (world.time - charge.at > spec.ready) {
    horse.goal = { heading: horse.yaw, speed: 0 };
    charge.end = 'lapsed';
    return false;
  }
  if (!closeIn(fighter, opponent, charge.move, true)) {
    charge.phase = 'charge';
    return true;
  }
  const sign = swordSide(fighter);
  const style = STYLES[fighter.style] ?? STYLES.mix;
  const beside = vec.add(target, vec.scale([-along[2], 0, along[0]], sign * passWidth(fighter, opponent, style, null)));
  const aim = [beside[0] - me[0], beside[2] - me[2]];
  const gap = Math.hypot(aim[0], aim[1]);
  // (There, or as near as the blow needs: stood, and turned on the spot to bring him round to the sword side.)
  const turned = headingOf(along[0], along[2]) - sign * spec.side;
  if (gap < 0.4 || distance < passWidth(fighter, opponent, style, null)) setGoal(turned, 0);
  else setGoal(headingOf(aim[0], aim[1]), Math.min(RIDING.passing * 0.8, Math.max(RIDING.melee.slowest, RIDING.melee.closeIn * gap)), gap);
  return true;
}

/**
 * A blow that will land as the two of them pass: for each move of his
 * style, where his shoulder and his mark will be when it lands (both
 * carried on as they go now), and whether it reaches then, in front of or
 * beside him (not behind). Thrown, it is aimed at where the mark will be.
 * `markOf(target)` is the point aimed at. A rider draws his move for the
 * pass by his style's weights and makes it when its moment comes (a point
 * while his man is still ahead, a cut as they pass abreast).
 */
function strikeInPassing(world, fighter, target, attacks, markOf, zoneOf, forward) {
  if (fighter.punch || fighter.cooldown > 0) return false;
  const usable = {};
  const choices = {};
  const aims = {};
  const mine = groundVelocity(fighter);
  const theirs = groundVelocity(target);
  const ride = fighter.mount ? fighter.ride : null;
  for (const [name, weight] of Object.entries(attacks)) {
    const spec = MOVES[name];
    if (!spec || spec.kind !== 'strike' || spec.with || spec.path === 'aim') continue;
    const blade = spec.path === 'blade' ? bladeFor(fighter, spec) : null;
    if (spec.reach === 'weapon' && !blade?.held) continue;
    if (spec.limb.endsWith('Foot') || spec.limb.endsWith('Knee')) continue;
    const t = contactTime(fighter, spec);
    if (t > RIDING.lookAhead) continue;
    usable[name] = weight;
    const { mark, gap, reaches } = blowReach(fighter, target, spec, markOf, t);
    if (!reaches) continue;
    // Passing fast, the blow is timed to land as they pass nearest (abreast), not at the first moment it could reach.
    const relative = vec.sub(theirs, mine);
    const pace = vec.length(relative);
    if (pace > RIDING.passing) {
      if (spec.mode === 'thrust') {
        // A point is driven along the line he rides at his man (that is where the horse's speed is in it): it
        // lands while the man is still ahead, no more than `cone` off that line, not across it at the pass.
        if (vec.dot(vec.normalize(gap), vec.scale(relative, -1 / pace)) < Math.cos(RIDING.cone)) continue;
      } else {
        const now = vec.sub(markOf(target), point(fighter.x, P[`${spec.limb[0]}Shoulder`]));
        const nearest = -vec.dot(now, relative) / (pace * pace);
        if (nearest > t + RIDING.early) continue;
      }
    }
    const flat = vec.normalize([gap[0], 0, gap[2]]);
    if (forward && vec.dot(flat, forward) < -0.2) continue;
    choices[name] = weight;
    aims[name] = mark;
  }
  let move;
  if (ride) {
    // His move for the pass, drawn by his style's weights (not whichever comes into its moment first), made when its moment comes.
    ride.pick ??= weightedPick(usable, world.random);
    // Close and slow (a mêlée, not a pass): a move that cannot be made from here is not waited for; he draws again from those that can.
    if (choices[ride.pick] === undefined && vec.length(vec.sub(theirs, mine)) <= RIDING.passing && Object.keys(choices).length) ride.pick = weightedPick(choices, world.random);
    move = choices[ride.pick] === undefined ? null : ride.pick;
  } else move = weightedPick(choices, world.random);
  if (!move) return false;
  const spec = MOVES[move];
  if (!throwPunch(world, fighter, move, zoneOf(spec))) return false;
  if (ride) ride.pick = null;
  const miss = fighter.punch.miss ?? [0, 0, 0];
  if (fighter.mount) {
    // From the saddle: aimed where the mark will be relative to him when it lands, in his own frame,
    // which the horse carries straight on (his shoulders held as they are on the horse's line):
    // his arm makes the blow as on foot, and the horse brings him to it.
    const t = contactTime(fighter, spec);
    fighter.punch.aim = toLocal(fighter, vec.add(vec.sub(aims[move], vec.scale(mine, t)), miss));
    fighter.punch.rideOffset = fighter.yaw - fighter.mount.yaw;
  } else {
    // Aimed where the mark will be, in the world (the aim follows as he moves), off it as his hand would be.
    fighter.punch.at = vec.add(aims[move], miss);
  }
  fighter.cooldown = RIDING.rest;
  return true;
}

/** From the shoulder, the furthest any strike of his style reaches (0.7 m at least). */
function styleReach(fighter, style) {
  return Math.max(...Object.keys(style.attacks).map((name) => (MOVES[name]?.kind === 'strike' ? reachFromShoulder(fighter, MOVES[name]) : 0)), 0.7);
}

/**
 * How far to one side of his man (m) a rider rides his line: beside a man on foot, near enough that his body is well
 * within the reach from the shoulder (above him: WORLD.mount.passReach of it), and no nearer than `pass`; a rider,
 * `passMounted`; with a couched lance, `passLance`.
 */
function passWidth(fighter, opponent, style, lance) {
  if (lance) return WORLD.mount.passLance;
  if (opponent.mount) return WORLD.mount.passMounted;
  const drop = point(fighter.x, P.rShoulder)[1] - aimPoint(opponent, markZone(opponent, fighter))[1];
  const beside = Math.sqrt(Math.max(0, (styleReach(fighter, style) * WORLD.mount.passReach) ** 2 - drop * drop)) + fighter.body.lengths.shoulderSpan / 2;
  return Math.max(WORLD.mount.pass, beside);
}

/** What a rider strikes at: a man on foot below him, his head and shoulders (what is in reach from the saddle); a rider, his body. */
function markZone(opponent, rider = null) {
  // (A robot dog's arm, below him: his legs: an outfit's `bolted`.)
  if (rider?.body.gear.bolted && !opponent.mount) return 'legs';
  return opponent.mount ? 'body' : 'head';
}

/**
 * A rider's turn (in place of the AI's footwork and blows on foot).
 * `gunfight` is the AI's shooting (a mounted archer shoots as on foot,
 * riding round his man). Always handles the turn.
 */
export function ride(world, fighter, opponent, style, dt, { gunfight }) {
  const horse = fighter.mount;
  horse.goalAt = world.time;
  fighter.goTo = null;
  const me = [horse.at[0], 0, horse.at[1]];
  // Where he will be when I get there (as he goes now), not where he is.
  const now = opponent.mount ? [opponent.mount.at[0], 0, opponent.mount.at[1]] : point(opponent.x, P.pelvis);
  const theirs = groundVelocity(opponent);
  const lead = Math.min(RIDING.leadMost, Math.hypot(now[0] - me[0], now[2] - me[2]) / Math.max(4, Math.abs(horse.speed)));
  const target = vec.add(now, vec.scale(theirs, lead));
  const to = [target[0] - me[0], 0, target[2] - me[2]];
  const distance = Math.hypot(to[0], to[2]);
  const along = distance > 1e-6 ? [to[0] / distance, 0, to[2] / distance] : aheadOf(horse.yaw);
  const forward = aheadOf(horse.yaw);
  // (The way he rides is turned clear of his friends' horses, and from the arena's edge.)
  // Turning towards a point `room` m off, he is slowed to a pace his turning circle fits inside (a horse that rides round and round a point it cannot turn inside never gets there).
  const setGoal = (heading, speed, room = Infinity) => {
    let off = heading - horse.yaw;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    if (Math.abs(off) > RIDING.wheel.from) speed = Math.min(speed, wheelPace(horse, room));
    const clear = keepLane(world, fighter, heading, speed);
    horse.goal = { heading: steerInside(world, horse, clear.heading, undefined, { at: [target[0], target[2]], corner: opponent.corner }), speed: clear.speed };
  };
  // A man down (or getting up) is let be: walk on, round him.
  if (opponent.state !== 'up') {
    setGoal(headingOf(-along[2], along[0]) , horse.paces.walk);
    return true;
  }
  // A robot dog's jumps (RIDING.robot).
  if (horse.spec?.legs) robotJumps(world, fighter, opponent, distance, along, style);
  // A bow (a gun) from the saddle: the horse archer's way of fighting (skirmish).
  const gun = style.ranged && fighter.weapon?.held && !fighter.weapon.spent ? style.ranged : null;
  if (gun && fighter.weapon.spec.bow) {
    skirmish(world, fighter, opponent, gun, distance, along, setGoal);
    return true;
  }
  if (gun) {
    // A gun (the three-eyed gun): round him at a canter, his man on the bow side, shooting as on foot.
    gunfight(world, fighter, opponent, distance, gun, dt);
    // (A turret on a robot's back, its man too near to ride round: it stands and turns to face him.)
    if (fighter.weapon.spec.turret && distance < RIDING.robot.turretStand) {
      setGoal(headingOf(along[0], along[2]), 0);
      return true;
    }
    const spec = RIDING.archer;
    fighter.ride ??= { phase: 'charge' };
    if (!fighter.ride.plan) drawPass(world, fighter.ride, world.time);
    // On the left: the heading a quarter turn clockwise of the way to him, turned in or out to keep the ring (his own, a little different each).
    const radius = spec.gunRadius * (1 + fighter.ride.plan.aim);
    setGoal(ringHeading(headingOf(along[0], along[2]), distance, radius, { inward: spec.inward, approach: Infinity }), horse.paces.canter);
    return true;
  }
  // Out of arrows, with his side's train on the field (a level's `train`: the camels with fresh sheaves): back to it for more.
  if (style.ranged && fighter.weapon?.held && fighter.weapon.spec.bow && world.trains?.[fighter.corner] && (fighter.resupplied ?? 0) < RIDING.archer.resupply.loads) {
    resupply(world, fighter, setGoal, dt);
    return true;
  }
  if (style.ranged && fighter.weapon?.held) dropWeapon(world, fighter, 'dropped');
  fighter.ride ??= { phase: 'charge' };
  const ride = fighter.ride;
  if (!ride.plan) drawPass(world, ride, world.time);
  const lance = style.couchedCharge && fighter.weapon?.held && fighter.weapon.kind === style.weapon ? style.couchedCharge : null;
  const ahead = vec.dot(along, forward);
  const impatient = keepPatience(world, fighter, ride);
  // To one side of him, his weapon side (the right): pass to his left.
  const reach = styleReach(fighter, style);
  const pass = passWidth(fighter, opponent, style, lance);
  const leftOfLine = [-along[2], 0, along[0]];
  // Two riders close and going the same way: a mêlée, not a pass — he keeps beside his man (his
  // man on his weapon side) at his pace and fights there, as long as they stay together. So does a
  // rider who has ridden past his man and not struck him, three times or for long enough: he rides in beside him.
  const together = !lance && ((opponent.mount && distance < RIDING.melee.within && vec.length(vec.sub(theirs, groundVelocity(fighter))) < RIDING.melee.closing) || impatient);
  if (together) {
    const alongside = vec.add(target, vec.scale(leftOfLine, pass));
    const aim = [alongside[0] - me[0], alongside[2] - me[2]];
    const gap = Math.hypot(aim[0], aim[1]);
    // His man in reach of his blade from where he is: he stops and turns on the spot to put him on his weapon side (a horse that
    // must keep walking circles a metre across round a man standing in them never gets within reach). Two riders slowly
    // chasing places beside one another ride round and round: each takes it in turns (drawn, every few seconds) to stand and
    // let the other come.
    const shoulder = point(fighter.x, P.rShoulder);
    const mark = aimPoint(opponent, markZone(opponent, fighter));
    if (opponent.mount && world.time >= (ride.rollAt ?? 0)) {
      ride.stand = world.random() < RIDING.melee.standing;
      ride.rollAt = world.time + RIDING.melee.reroll;
    }
    const stand = opponent.mount && ride.stand && vec.length(theirs) < RIDING.melee.still;
    if (stand || Math.hypot(mark[0] - shoulder[0], mark[1] - shoulder[1], mark[2] - shoulder[2]) <= reach * RIDING.reachShare) setGoal(Math.atan2(-along[0], -along[2]), 0);
    else setGoal(gap > 0.3 ? headingOf(aim[0], aim[1]) : opponent.mount?.yaw ?? horse.yaw, Math.max(RIDING.melee.slowest * Math.min(1, gap), Math.min(horse.paces.canter, vec.length(theirs) + RIDING.melee.closeIn * gap)), gap);
    ride.phase = 'charge';
  } else if (ride.phase === 'charge') {
    // Each charge on a line of its own, a little off the one he would ride, and a little less than flat out.
    const passAt = vec.add(target, vec.scale(leftOfLine, pass + ride.plan.aim * (lance ? 0.3 : 1)));
    // His own foot in the way: round the end of them first (RIDING.flank).
    const round = roundOwnFoot(world, fighter, me, target);
    const aim = round ? [round[0] - me[0], round[2] - me[2]] : [passAt[0] - me[0], passAt[2] - me[2]];
    // The line held (WORLD.mount.chargeSteer: his man's side-steps not followed), turned onto him only in the last moment.
    const heading = chargeLine(world, fighter, horse, headingOf(aim[0], aim[1]), dt, opponent, true);
    setGoal(heading, world.time < ride.holdUntil ? 0 : chargePace(horse, distance) * ride.plan.pace);
    if (ahead < -0.1 || distance < 1) {
      ride.phase = 'past';
      ride.pick = null;
      ride.passes += 1;
    }
  } else if (ride.phase === 'past') {
    // Ridden past: on, straight, until there is room to turn (at a canter on a horse that has spent its wind: RIDING.wind).
    setGoal(horse.yaw, (horse.tire ?? 0) > RIDING.wind.fresh ? horse.paces.canter : horse.paces.gallop);
    // (Or sooner, with the arena's edge coming.)
    if (distance > WORLD.mount.wheelAt || horse.goal.heading !== horse.yaw) {
      ride.phase = 'wheel';
      drawPass(world, ride, world.time);
    }
  } else if (lance && distance < RIDING.wheel.clear && ahead < Math.cos(0.45)) {
    // A lancer whose man is too near to bring the point round on (inside the circle his horse wheels on): on, straight, for room.
    ride.phase = 'past';
    setGoal(horse.yaw, horse.paces.gallop);
  } else {
    // Wheeling round (to the side he has drawn if his man is behind him): slowed to a pace his turning circle fits the room he has,
    // then the charge again once his man is ahead (and he has made up his mind).
    const round = roundOwnFoot(world, fighter, me, target);
    const turning = round ? headingOf(round[0] - me[0], round[2] - me[2]) : Math.atan2(-along[2], along[0]) - ride.plan.side * (ahead < 0 ? RIDING.noise.wheel : 0);
    setGoal(turning, WORLD.mount.turnSpeed, round ? Math.hypot(round[0] - me[0], round[2] - me[2]) : distance);
    if (ahead > Math.cos(0.45) && world.time >= ride.holdUntil) ride.phase = 'charge';
  }
  if (fighter.punch) steerBlow(fighter, opponent);
  if (fighter.punch || fighter.cooldown > 0) return true;
  if (lance) {
    if (ride.phase === 'charge') couchLance(world, fighter, opponent, lance);
    return true;
  }
  // A blow in passing: at a man on foot, his head or body from above; at a rider, his body.
  const zone = markZone(opponent, fighter);
  strikeInPassing(world, fighter, opponent, style.attacks, (who) => aimPoint(who, zone), (spec) => (spec.zones.includes(zone) ? zone : spec.zones[0]), forward);
  return true;
}

/**
 * The pace he charges at, `distance` m from his man: the gallop within the charge's last stretch (RIDING.wind `gallopWithin`,
 * shorter the more his horse is blown) or on a fresh horse; past it on a horse that has spent its wind, the canter: the gallop
 * pushed only where it carries him into the blow (as ai.js pushCost pushes through mud only where it gets him somewhere).
 */
export function chargePace(horse, distance) {
  const spec = RIDING.wind;
  const tire = horse.tire ?? 0;
  if (tire <= spec.fresh) return horse.paces.gallop;
  const within = spec.gallopWithin * Math.max(spec.least, 1 - (tire - spec.fresh) / (1 - spec.fresh));
  return distance <= within ? horse.paces.gallop : horse.paces.canter;
}

/**
 * A robot dog's jumps, each as RIDING.robot says: over a hurdle in its way, aside from a blow wound up at it, at its man in
 * a charge with nothing but its body to fight with.
 */
function robotJumps(world, fighter, opponent, distance, along, style) {
  const horse = fighter.mount;
  if (mountJumpBlocked(world, horse)) return;
  const spec = RIDING.robot;
  const model = mountJumpOf(world, horse);
  // Over what is in its way: from where it is off and rising by the time it gets there (at a run, it keeps its run and
  // pushes up; slower, it leaps).
  const hurdle = horse.hurdle;
  if (hurdle && hurdle.distance <= mountJumpLead(world, horse)) {
    mountJump(world, horse, { kind: Math.abs(horse.speed) > model.v * Math.cos(DOG_JUMP.angle.leap) ? 'up' : 'leap', heading: horse.yaw });
    return;
  }
  // A blow wound up at it, by a man near enough to land it: aside and away (once a blow, by a chance).
  const blow = opponent.punch;
  // (Only if it can be off the ground before the blow comes: its crouch and push take a moment, standing there.)
  const offIn = DOG_JUMP.crouch + (2 * model.stroke) / Math.max(0.1, model.v);
  if (blow && blow.spec.path !== 'aim' && blow.target === fighter.id && (blow.spec.windup ?? 0) - blow.t > offIn && blow.dodgeSeen !== fighter.id) {
    blow.dodgeSeen = fighter.id;
    const weapon = opponent.weapon?.held ? opponent.weapon.spec : null;
    const reach = (weapon && !weapon.ranged ? weapon.length : 0) + opponent.body.lengths.upperArm + opponent.body.lengths.forearmToFist + spec.dodgeReach;
    if (distance < reach && world.random() < spec.dodge) {
      // Off his line: away from him and to one side (the side it is already turned to), at the dodge's angle.
      const away = headingOf(-along[0], -along[2]);
      const side = Math.sign(Math.sin(horse.yaw - away)) || 1;
      mountJump(world, horse, { kind: 'aside', heading: away + side * (Math.PI / 3) });
      return;
    }
  }
  // Its body its only weapon (no blow in its style): in its charge, at him from a leap's reach off.
  const unarmed = !Object.keys(style.attacks ?? {}).length && !style.ranged;
  const ahead = vec.dot(along, aheadOf(horse.yaw));
  if (unarmed && fighter.ride?.phase === 'charge' && ahead > 0.9 && distance >= spec.leap[0] * model.reach && distance <= spec.leap[1] * model.reach) {
    mountJump(world, horse, { kind: 'leap', heading: headingOf(along[0], along[2]) });
  }
}

/** The way from one floor point to another as a heading, and how far. */
function bearing(from, to) {
  return { heading: headingOf(to[0] - from[0], to[2] - from[2]), distance: Math.hypot(to[0] - from[0], to[2] - from[2]) };
}

/** Where a man stands on the floor (his horse's place, if he rides). */
function standingAt(fighter) {
  return fighter.mount ? [fighter.mount.at[0], 0, fighter.mount.at[1]] : point(fighter.x, P.pelvis);
}

/**
 * The enemies a horse archer will not let come to him: riders within
 * `wary.horse` m closing on him faster than `closing` m/s (or near enough that
 * they need not), men on foot within `wary.foot` m. Returns them, each with its
 * distance and the way from it to him, nearest first.
 */
function threatsTo(world, fighter, spec) {
  const me = standingAt(fighter);
  const mine = groundVelocity(fighter);
  const threats = [];
  for (const other of world.fighters) {
    if (other.corner === fighter.corner || other.state !== 'up' || other.fled || other.panicked) continue;
    const at = standingAt(other);
    const away = [me[0] - at[0], 0, me[2] - at[2]];
    const distance = Math.hypot(away[0], away[2]) || 1e-6;
    const unit = vec.scale(away, 1 / distance);
    if (other.mount) {
      if (other.mount.state !== 'up' || distance > spec.wary.horse) continue;
      const closing = vec.dot(vec.sub(groundVelocity(other), mine), unit);
      if (closing < spec.closing && distance > spec.wary.horse * 0.4) continue;
    } else if (distance > spec.wary.foot) continue;
    threats.push({ other, distance, unit });
  }
  return threats.sort((a, b) => a.distance - b.distance);
}

/**
 * Away from them: each pushes him straight off it, the nearer the harder; the
 * floor's edge within `wall` m pushes him back inside, so he runs along it
 * rather than into the corner; a horse of his own side within `crowd` m pushes him
 * off it (up to `crowdPush` of the threats' push), so he does not turn about into
 * the rank behind him. A heading.
 */
function awayFrom(world, fighter, threats, spec) {
  const me = standingAt(fighter);
  let push = [0, 0];
  for (const threat of threats) {
    const weight = 1 / Math.max(1, threat.distance);
    push = [push[0] + threat.unit[0] * weight, push[1] + threat.unit[2] * weight];
  }
  const scale = Math.hypot(push[0], push[1]) || 1;
  push = [push[0] / scale, push[1] / scale];
  // His own side's horses near him are ridden round, not into (turning about at the gallop into the rank behind him).
  const horse = fighter.mount;
  for (const other of world.horses) {
    if (other === horse || other.corner !== horse.corner || other.state !== 'up') continue;
    const gap = [me[0] - other.at[0], me[2] - other.at[1]];
    const apart = Math.hypot(gap[0], gap[1]);
    if (apart > spec.crowd || apart < 1e-6) continue;
    const weight = (1 - apart / spec.crowd) * spec.crowdPush;
    push = [push[0] + (gap[0] / apart) * weight, push[1] + (gap[1] / apart) * weight];
  }
  const arena = world.arena;
  const wall = (offset, half) => Math.max(0, (Math.abs(offset) - (half - spec.wall)) / spec.wall) * -Math.sign(offset);
  push = [push[0] + wall(me[0], arena.halfX), push[1] + wall(me[2], arena.halfZ)];
  return headingOf(push[0], push[1]);
}

/** Off the horse's line (rad, + to his left, the bow side) the way to a point lies. */
function offTheLine(fighter, at) {
  const from = standingAt(fighter);
  let off = headingOf(at[0] - from[0], at[2] - from[2]) - fighter.mount.yaw;
  off = Math.atan2(Math.sin(off), Math.cos(off));
  return off;
}

/** No friend of his within `friend` m of the arrow's line, short of the mark or `beyond` m past it, now or `ahead` s on. */
function clearShot(world, fighter, target, spec) {
  const from = point(fighter.x, P.pelvis);
  const to = point(target.x, P.pelvis);
  const line = [to[0] - from[0], 0, to[2] - from[2]];
  const length = Math.hypot(line[0], line[2]) || 1e-6;
  const unit = vec.scale(line, 1 / length);
  // Where each of his own is now, and where he will be when the arrow goes (`ahead` s: the draw and the flight, his
  // comrades riding on and he with them): clear of the line at both.
  const mine = groundVelocity(fighter);
  return !world.fighters.some((mate) => {
    if (mate === fighter || mate.corner !== fighter.corner || mate.state === 'out') return false;
    const now = standingAt(mate);
    const theirs = groundVelocity(mate);
    return [0, spec.ahead].some((t) => {
      const offset = [now[0] + (theirs[0] - mine[0]) * t - from[0], 0, now[2] + (theirs[2] - mine[2]) * t - from[2]];
      const along = vec.dot(offset, unit);
      // (Short of the mark, or beyond it within `beyond` m: an arrow that misses flies on.)
      return along > 0 && along < length + spec.beyond && Math.hypot(offset[0] - unit[0] * along, offset[2] - unit[2] * along) < spec.friend;
    });
  });
}

/**
 * The body of men a man stands in, as a horse archer rides round it: the
 * middle of his side's men on foot within `body` m of him (or of him alone, a
 * rider or a man on his own), and how far its furthest man stands from that
 * middle (m).
 */
function bodyOf(world, man, spec) {
  const at = standingAt(man);
  if (man.mount) return { at, radius: 0 };
  const near = world.fighters.filter((other) => other.corner === man.corner && !other.mount && other.state !== 'out' && !other.fled && Math.hypot(other.x[P.pelvis * 3] - at[0], other.x[P.pelvis * 3 + 2] - at[2]) < spec.body);
  const middle = near.reduce((sum, other) => [sum[0] + other.x[P.pelvis * 3] / near.length, 0, sum[2] + other.x[P.pelvis * 3 + 2] / near.length], [0, 0, 0]);
  const radius = Math.max(0, ...near.map((other) => Math.hypot(other.x[P.pelvis * 3] - middle[0], other.x[P.pelvis * 3 + 2] - middle[2])));
  return { at: middle, radius };
}

/**
 * The horse archer: he rides round his man at a canter and shoots, never
 * lets heavier men come to him, and wheels back once they are left behind
 * (RIDING.archer). The arrow is aimed where the man will be against the
 * horse's own way (physics/ranged.js leadFor), loosed in the stride's
 * stillness (SADDLE_SPREAD), and carried at the horse's speed.
 */
function skirmish(world, fighter, opponent, gun, distance, along, setGoal) {
  const spec = RIDING.archer;
  const horse = fighter.mount;
  fighter.ride ??= { phase: 'charge' };
  const ride = fighter.ride;
  if (!ride.plan) drawPass(world, ride, world.time);
  const threats = threatsTo(world, fighter, spec);
  const nearest = threats[0]?.distance ?? Infinity;
  if (threats.length) {
    ride.away = true;
    ride.awayUntil = world.time + spec.away;
  } else if (ride.away && world.time >= ride.awayUntil && !threatsTo(world, fighter, { ...spec, wary: { horse: spec.wary.horse + spec.clear, foot: spec.wary.foot + spec.clear } }).length) ride.away = false;
  if (ride.away) {
    // Off at the gallop, away from what is coming (the last way he had, once it is behind him and he has not yet the room to turn).
    if (threats.length) ride.awayHeading = awayFrom(world, fighter, threats, spec);
    setGoal(ride.awayHeading ?? horse.yaw, horse.paces.gallop);
  } else {
    // His ring round the body of men his man stands in (all of his side's riders round the same body go round it
    // together, the same way, none crossing another's ring), `standoff` m off its edge (his own distance, a little
    // different each), the body on his left: from far off, in on a line that will pass it there; on the ring, a
    // quarter turn clockwise of the way to its middle, turned in or out to keep it.
    const body = bodyOf(world, opponent, spec);
    const radius = (body.radius + spec.standoff) * (1 + ride.plan.aim * spec.spread);
    const to = [body.at[0] - horse.at[0], body.at[2] - horse.at[1]];
    const apart = Math.hypot(to[0], to[1]) || 1e-6;
    const toward = headingOf(to[0], to[1]);
    setGoal(ringHeading(toward, apart, radius, spec), horse.paces.canter);
  }
  // The shot: any man in range within the sweep of his bow arm; his own man first, else whoever is nearest of those he can.
  fighter.aimAt = undefined;
  if (fighter.punch || fighter.cooldown > 0) return;
  const reachable = (other) => {
    if (other.corner === fighter.corner || other.state !== 'up' || other.fled) return false;
    const mark = aimPoint(other, 'body');
    const from = point(fighter.x, P.pelvis);
    if (Math.hypot(mark[0] - from[0], mark[2] - from[2]) > spec.range) return false;
    const off = offTheLine(fighter, mark);
    return off <= WORLD.mount.twist + spec.arc.left && off >= -spec.arc.right && clearShot(world, fighter, other, spec);
  };
  let target = reachable(opponent) ? opponent : null;
  if (!target) {
    let best = Infinity;
    for (const other of world.fighters) {
      if (other === opponent || !reachable(other)) continue;
      const apart = bearing(standingAt(fighter), standingAt(other)).distance;
      if (apart < best) {
        best = apart;
        target = other;
      }
    }
  }
  if (!target) return;
  const zone = world.random() < gun.headShare ? 'head' : 'body';
  // (Turned to his mark for the shot: the punch's target is who it is aimed at.)
  if (target !== opponent) fighter.focus = target.id;
  if (throwPunch(world, fighter, gun.move ?? 'loose', zone)) {
    fighter.punch.quick = true;
    fighter.cooldown = gun.between[0] + world.random() * gun.between[1];
    ride.shotAt = world.time;
    ride.nearest = nearest;
  }
}

/**
 * Out of arrows, back to his side's train (world.trains: where the level puts
 * it, behind its own end of the field) for a fresh quiver: there, slowed to a
 * stand, it takes him `resupply.seconds` s. Still kept clear of anyone coming at
 * him on the way.
 */
function resupply(world, fighter, setGoal, dt) {
  const spec = RIDING.archer;
  const horse = fighter.mount;
  const train = world.trains[fighter.corner];
  const there = bearing(standingAt(fighter), [train.at[0], 0, train.at[1]]);
  const threats = threatsTo(world, fighter, spec);
  if (threats.length && there.distance > spec.resupply.radius) {
    setGoal(awayFrom(world, fighter, threats, spec), horse.paces.gallop);
    return;
  }
  if (there.distance > spec.resupply.radius) {
    fighter.refilling = 0;
    // (The last stretch at a trot straight in: the train stands near the floor's end, where a rider would otherwise be turned back off it.)
    if (there.distance > spec.resupply.near) setGoal(there.heading, horse.paces.gallop);
    else horse.goal = { heading: there.heading, speed: horse.paces.trot };
    return;
  }
  setGoal(horse.yaw, 0);
  fighter.refilling = (fighter.refilling ?? 0) + dt;
  if (fighter.refilling < spec.resupply.seconds) return;
  fighter.refilling = 0;
  fighter.arrows = ammoCarried(fighter);
  fighter.resupplied = (fighter.resupplied ?? 0) + 1;
  fighter.weapon.spent = false;
  world.events.push({ time: world.time, kind: 'resupplied', fighter: fighter.id, effects: ['a fresh quiver from the train'] });
}

/** The lance couched when the point is about to meet him: its carry and drive do the rest (MOVES couched). True if it was. */
function couchLance(world, fighter, opponent, lance) {
  const spec = MOVES[lance.move];
  const mine = groundVelocity(fighter);
  const theirs = groundVelocity(opponent);
  const t = RIDING.couchAhead;
  const shoulder = vec.add(point(fighter.x, P.rShoulder), vec.scale(mine, t));
  const mark = vec.add(aimPoint(opponent, 'body'), vec.scale(theirs, t));
  if (vec.length(vec.sub(mark, shoulder)) > reachFromShoulder(fighter, spec) || !throwPunch(world, fighter, lance.move, 'body')) return false;
  fighter.cooldown = RIDING.rest;
  return true;
}

/**
 * The player's charge (control.js chargeOrder: the attack tapped at a man while he rides): the rider's part of the
 * charge as the riding AI rides it, at the one man. Phases (`charge.phase`):
 * - 'charge': at him at the gallop, on the line that passes him on the weapon side (passWidth, as ride()), and the
 *   blow when its moment comes (blowInPassing), leaning out to him as far as the blade needs (physics/mounted.js
 *   saddleReach). Ridden past him (or the blow made beside him at a walk), on to:
 * - 'past': on through, easing to a canter, until he is `assist.through` m behind;
 * - 'wheel': round to face him again, slowed to a pace whose turning circle fits (wheelPace). Facing him within
 *   `assist.face` rad, he is reined in and the charge is over.
 * - 'close': a man near, the horse slow (closeIn): come at as in a mêlée, not charged (closeOnHim).
 * A man down, out or gone: reined in where he is, and over once the horse stands (`assist.halted` m/s).
 * Tapped while the player is steering (`charge.reins` false), the horse stays his: only the blow is readied, made
 * when its moment comes as he rides past the man (asked for too late for it, with the man abreast or past, it is made
 * at once all the same), and given up after `assist.ready` s without one.
 * Sets the horse's goal (with the reins); returns whether the charge goes on (false: done, and `charge.end` says how
 * it ended: 'wheeled', 'beside', 'halted', 'struck', 'late' or 'lapsed').
 */
export function chargeAt(world, fighter, charge) {
  const horse = fighter.mount;
  const spec = RIDING.assist;
  const opponent = world.fighters[charge.target];
  if (fighter.punch && opponent) steerBlow(fighter, opponent);
  const style = STYLES[fighter.style] ?? STYLES.mix;
  const lance = style.couchedCharge && fighter.weapon?.held && fighter.weapon.kind === style.weapon ? style.couchedCharge : null;
  if (!charge.reins) {
    // Only the blow: made as he passes, steered on to him while it goes; over once it is, or given up.
    if (!charge.struck && opponent?.state === 'up' && world.time - charge.at <= spec.ready) {
      blowInPassing(world, fighter, charge, opponent, style, lance);
      // Asked for too late for its moment (he will be abreast before a blow begun now could land): made at once all the same, at him.
      const to = vec.sub(point(opponent.x, P.pelvis), point(fighter.x, P.pelvis));
      const asked = MOVES[charge.move];
      const late = vec.dot(to, aheadOf(fighter.mount.yaw)) < Math.abs(fighter.mount.speed) * (asked?.kind === 'strike' ? contactTime(fighter, asked) : 0);
      if (!charge.struck && !fighter.punch && fighter.cooldown <= 0 && late) {
        charge.struck = throwPunch(world, fighter, charge.move, charge.zone);
        charge.late = charge.struck;
      }
    }
    if (fighter.punch && charge.struck) return true;
    charge.end = charge.struck ? (charge.late ? 'late' : 'struck') : 'lapsed';
    return !charge.struck && opponent?.state === 'up' && world.time - charge.at <= spec.ready;
  }
  horse.goalAt = world.time;
  fighter.goTo = null;
  fighter.move = 0;
  fighter.strafe = 0;
  if (!opponent || opponent.state !== 'up') {
    charge.phase = 'halt';
    horse.goal = { heading: horse.yaw, speed: 0 };
    if (fighter.punch || Math.abs(horse.speed) > spec.halted) return true;
    charge.end = 'halted';
    return false;
  }
  const me = [horse.at[0], 0, horse.at[1]];
  const now = opponent.mount ? [opponent.mount.at[0], 0, opponent.mount.at[1]] : point(opponent.x, P.pelvis);
  const theirs = groundVelocity(opponent);
  const lead = Math.min(RIDING.leadMost, Math.hypot(now[0] - me[0], now[2] - me[2]) / Math.max(4, Math.abs(horse.speed)));
  const target = vec.add(now, vec.scale(theirs, lead));
  const to = [target[0] - me[0], 0, target[2] - me[2]];
  const distance = Math.hypot(to[0], to[2]);
  const along = distance > 1e-6 ? [to[0] / distance, 0, to[2] / distance] : aheadOf(horse.yaw);
  const forward = aheadOf(horse.yaw);
  const ahead = vec.dot(along, forward);
  const toward = headingOf(along[0], along[2]);
  const setGoal = (heading, speed, room = Infinity) => {
    let off = heading - horse.yaw;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    if (Math.abs(off) > RIDING.wheel.from) speed = Math.min(speed, wheelPace(horse, room));
    const clear = keepLane(world, fighter, heading, speed);
    horse.goal = { heading: steerInside(world, horse, clear.heading, undefined, { at: [target[0], target[2]], corner: opponent.corner }), speed: clear.speed };
  };
  if (charge.phase === 'close') return closeOnHim(world, fighter, charge, opponent, setGoal, me, target, along, distance);
  if (charge.phase === 'charge') {
    // His near side, on his weapon side, at the room the riding AI gives a pass (ride()); the player's horse is ridden
    // straight at his man, into him if he stands (a couched point still carried its own width off the horse's line).
    const width = fighter.player ? (lance ? WORLD.mount.passLance : 0) : passWidth(fighter, opponent, style, lance);
    const passAt = vec.add(target, vec.scale([-along[2], 0, along[0]], width));
    // (Close in, the line is held: no swerve at the last moment.)
    setGoal(distance > 3 ? headingOf(passAt[0] - me[0], passAt[2] - me[2]) : horse.goal.heading, horse.paces.gallop);
    if (!charge.struck) blowInPassing(world, fighter, charge, opponent, style, lance);
    if (ahead < -0.1 || distance < 1) charge.phase = 'past';
    // The blow made beside him at a walk (he was there already): nothing to ride through, it is over once it is.
    else if (charge.struck && !fighter.punch && Math.abs(horse.speed) < RIDING.passing) {
      horse.goal = { heading: horse.yaw, speed: 0 };
      charge.end = 'beside';
      return false;
    }
  } else if (charge.phase === 'past') {
    setGoal(horse.yaw, horse.paces.canter);
    if (distance > spec.through || horse.goal.heading !== horse.yaw) charge.phase = 'wheel';
  } else {
    setGoal(toward, WORLD.mount.turnSpeed, distance);
    if (ahead > Math.cos(spec.face) && !fighter.punch) {
      horse.goal = { heading: toward, speed: 0 };
      charge.end = 'wheeled';
      return false;
    }
  }
  return true;
}

/**
 * The blow of a charge, when its moment comes: a couched lance as the point is about to meet him (couchLance); else
 * the blow of his style the pass gives (strikeInPassing draws it by the style's weights, as the riding AI's: the move
 * tapped is not kept, the moment decides), at the place on the man the player asked for (a man on foot, his head,
 * unless the body was asked). Marks the charge struck once it is thrown.
 */
function blowInPassing(world, fighter, charge, opponent, style, lance) {
  if (fighter.punch || fighter.cooldown > 0) return;
  if (lance) charge.struck = couchLance(world, fighter, opponent, lance);
  else {
    const zone = ['head', 'body'].includes(charge.zone) ? charge.zone : markZone(opponent);
    const zoneOf = (made) => (made.zones.includes(zone) ? zone : made.zones[0]);
    charge.struck = strikeInPassing(world, fighter, opponent, style.attacks, (who) => aimPoint(who, zone), zoneOf, aheadOf(fighter.mount.yaw));
  }
  if (charge.struck) charge.struckAt = world.time;
}

/** A wing of horse held on the flank: the horse stands where it is, facing as it was set (formation.js releases it). */
export function holdWing(fighter, now) {
  const horse = fighter.mount;
  horse.goalAt = now;
  horse.goal = { heading: horse.yaw, speed: 0 };
  fighter.goTo = null;
  fighter.move = 0;
}

/**
 * A man on foot against a rider: a long weapon is braced and thrust at the
 * horse's chest as it comes (it comes first: reach decides); anyone else
 * gets off its line, at a run, and strikes at what passes in reach (the
 * horse, or the rider's body). When the horse is not coming at him he goes
 * after the rider. Always handles the turn.
 */
export function standToRider(world, fighter, opponent, style, dt) {
  const horse = opponent.mount;
  const me = point(fighter.x, P.pelvis);
  const chest = aimPoint(opponent, 'horse');
  const toMe = [me[0] - chest[0], 0, me[2] - chest[2]];
  const distance = Math.hypot(toMe[0], toMe[2]);
  const towardMe = distance > 1e-6 ? [toMe[0] / distance, 0, toMe[2] / distance] : [1, 0, 0];
  const velocity = horse.velocity ?? [0, 0, 0];
  const closing = vec.dot(vec.sub(velocity, groundVelocity(fighter)), towardMe);
  const charging = closing > RIDING.charging && distance < RIDING.within;
  const long = fighter.weapon?.held && !fighter.weapon.spec.ranged && fighter.weapon.spec.length >= RIDING.brace.length;
  fighter.running = false;
  fighter.goTo = null;
  if (charging && long) {
    // Braced: he stands to it and lets it come onto the point.
    fighter.move = 0;
    fighter.strafe = 0;
  } else if (charging) {
    // Off its line: the way he is already to one side of it, at a run.
    const line = vec.normalize([velocity[0], 0, velocity[2]]);
    let side = vec.sub(toMe, vec.scale(line, vec.dot(toMe, line)));
    if (vec.length(side) < 0.2) side = [-line[2], 0, line[0]];
    side = vec.normalize(side);
    const facing = aheadOf(fighter.yaw);
    const left = leftwardOf(fighter.yaw);
    fighter.move = Math.max(-1, Math.min(1, vec.dot(side, facing)));
    fighter.strafe = Math.max(-1, Math.min(1, vec.dot(side, left) * 2));
    fighter.running = true;
  } else {
    // It is not coming: go to the rider, his near side.
    const rider = point(opponent.x, P.pelvis);
    const gap = Math.hypot(rider[0] - me[0], rider[2] - me[2]);
    const reach = Math.max(...Object.keys(style.attacks).map((name) => (MOVES[name]?.kind === 'strike' ? moveRange(MOVES[name], fighter.body, fighter.weapon?.held ? fighter.weapon.spec : null) : 0)), fighter.body.reach);
    fighter.move = gap > reach * 0.8 ? 1 : gap < reach * 0.4 ? -0.5 : 0;
    fighter.strafe = 0;
  }
  // The blow: at whichever comes first in reach, the horse's chest or the rider.
  const markOf = (who) => {
    const rider = aimPoint(who, 'body');
    const horseChest = aimPoint(who, 'horse');
    const shoulder = point(fighter.x, P.rShoulder);
    return long || vec.length(vec.sub(horseChest, shoulder)) < vec.length(vec.sub(rider, shoulder)) ? horseChest : rider;
  };
  const attacks = long && charging ? Object.fromEntries(Object.entries(style.attacks).filter(([name]) => MOVES[name]?.mode === 'thrust')) : style.attacks;
  strikeInPassing(world, fighter, opponent, Object.keys(attacks).length ? attacks : style.attacks, markOf, (spec) => (spec.zones.includes('body') ? 'body' : spec.zones[0]), null);
  return true;
}
