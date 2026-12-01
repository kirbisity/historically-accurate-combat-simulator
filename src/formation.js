// Drill: men who fight in ranks (any kit with `drill`: Roman legionaries,
// Han crossbowmen) keep a place in their side's formation. Each remembers
// where he stood from his leader when the battle began (his slot: so far
// ahead, so far across, in the side's frame). The formation's anchor (the
// leader's place) moves up toward the enemy, or holds, and every man walks to
// his slot as it goes; the last stretch (the kit's `charge`) at a run. The front rank fights; a man may step out after a
// blow but not run on into their lines (his leash); those behind stand in
// their places, so they need no physics beyond a pose (see chooseDetail).
// A fallen man's place is taken by the man behind him in his file, and a
// shooter who has loosed changes places with a loaded man behind him.
// Nothing here knows a unit: it is all slots, files and the kit's `drill`
// (or a side's, given by its level: Qi Jiguang's army drilled as a whole).
// A squad's drill (`drill.squad`) is fought as Qi Jiguang taught his
// mandarin-duck squads: every man of it goes for the enemy at his place, its
// guns, standing before it, fall back through it as the enemy comes on (standing
// behind its front, they fire past it by ranks), its wounded are relieved.
//
// Wings: a side's horsemen (a level's `formation.wings`) are not in the ranks.
// They stand on the flanks of the foot line, held, and are released to charge
// when the two foot lines have closed (or the enemy's horse comes at them, or
// their patience runs out): placeWings puts them there, moveWings lets them go.

import { P } from './body.js';
import { SPACING } from './physics/config.js';
import { walkingDistance } from './physics/fieldworks.js';
import { heatStrain } from './physics/heat.js';

export const DRILL = {
  // Drilled men on a side before it forms up.
  minMembers: 4,
  // The anchor's pace up to the enemy (m/s: a steady walk), and the gap
  // (m, between our front rank and theirs) at which it halts.
  pace: 0.8,
  contact: 1.1,
  // Inside the kit's `charge` distance (m of gap) the line goes in at a run.
  chargePace: 3,
  // The testudo (a kit's `drill.testudo`): advancing under their missiles, out
  // beyond the charge, the ranks close to `close` of their spacing (eased in
  // at `ease` a second), the front rank's shields square before it, the
  // rest raised overhead as a roof; it walks at `pace`.
  testudo: { close: 0.7, ease: 1.2, pace: 0.7 },
  // The line dresses as it goes: the anchor waits while its men are on
  // average further than this (m) from their slots.
  dressed: 0.8,
  // A man's slot this close is reached; he walks straight there from this far.
  arrive: 0.15,
  steer: 0.4,
  runFrom: 3,
  // How far (m) a man may be out ahead of his slot before he steps back.
  leash: 0.9,
  // An enemy this near (m) his slot, beyond his own reach, is the front rank's to fight.
  engage: 1.2,
  // A squad (a drill with `squad`): every man of it goes for an enemy this near (m, beyond both reaches) his place.
  squadEngage: 0.6,
  // Slots within this (m) of the foremost are the front rank.
  frontDepth: 0.6,
  // Slots within this (m) across are one file.
  file: 0.45,
  // Places are reviewed this often (s): gaps filled, shooters relieved.
  reviewEvery: 0.25,
  // A shooter changes places at most this often (s).
  swapEvery: 1.5,
  // The guns standing before a squad (a drill with `squad`, its guns in its front rank) have one shot each before the rush is on them, and it
  // is fired as one volley, on the word (formation.volleyAt), when the nearest of the enemy is `volley.at`
  // m from the guns' front as he would have to go on his feet (over a ditch and its bank, the climb
  // counted: physics/fieldworks.js walkingDistance), unless he is far enough off that a piece can be
  // loaded again before he arrives at a run of `runIn` m/s (ai.js holdsFire). The Jixiao xinshu has the
  // fowling pieces fire only when the enemy is close: a volley at long range is mostly thrown away
  // (MATCHLOCK spread 0.014 rad, a man of middling skill a little wider: about one ball in five into
  // a man's trunk at 25 m, two in five at 15 m, nine in ten at 6 m), and with the pieces empty the
  // rush arrives unhurt. How close: as close as leaves the gunner his shot and then his sword before
  // the man is on him. The word given, the aim takes ~0.8 s (MOVES fireLong), and letting the gun go and
  // drawing the sword (`draw` s, below) as long again, while a raider runs 5-6 m/s; with ~2 m of a
  // sword's reach and a step left over, 2 + 6 × 1.6 ≈ 12 m. So the balls go off at 6-8 m (the trench
  // before the guns puts the raiders in it as they do), and the swords are out as the rush gets there.
  // In a drill with `sidearm` the gunners before a squad, their volley fired and no time to load again,
  // let the piece fall and draw their kit's sidearm (the dao at a brigandine man's belt: as quick as a
  // man drops a gun and pulls a sword, `draw` s before his first blow), and fall in at the front of the
  // hand-to-hand men, in their own files (fallIn): the shields' rank, beside the shields and before the
  // wolf-brushes, as many blades more in the squad's front as it had guns. A man standing behind his
  // squad with a gun he cannot load in time is a man out of the fight. (Without it, they fall back
  // through the squad: retireAt.)
  volley: { at: 12, draw: 0.8 },
  runIn: 5,
  // Fire by ranks (the Spanish arquebusiers, the Han crossbows, Qi Jiguang's fowling pieces): one rank of a formation's
  // guns and crossbows fires together in a window `volleyWindow` s long, then holds while the next makes ready, the next
  // volley due a reload's time over the number of ranks after it (volleyDue): so with three ranks of matchlocks (15 s to
  // load) a volley every five seconds, the fire never stopping. The rank that fires is the one whose men are ready
  // first: the front rank, its men changing places with loaded men behind them in their files after each volley (the
  // countermarch: relieveShooters), or, ranks standing in files of their own (Qi's), each rank in turn from where it
  // stands, the first while the second loads. Slots within `rank` m of each other along the line are one rank. A bow is
  // shot at will.
  volleyWindow: 1.2,
  rank: 0.4,
  // Holding fire (a drill with `holdFire`: Gonzalo's arquebusiers, Qi Jiguang's gunners): a gun or a crossbow is not
  // fired at a man until he is within its effective range, where one deviation of its spread (the weapon's own
  // `spread`, rad: physics/ranged.js fire) is no wider than half a man's breadth (`halfBreadth`, m), so that about two
  // balls in five find his trunk: a matchlock (0.014 rad) at 14 m, a crossbow (0.012) at 17. Further off, a volley is
  // mostly thrown away, and the pieces are empty when the enemy comes on. The drill of the day had the shot hold its
  // fire until the enemy was close (the Jixiao xinshu: the fowling pieces not fired until he is within the range the
  // gun carries true).
  holdFire: { halfBreadth: 0.2 },
  // A shooter in the ranks whose lane is fouled by a comrade's body (physics/ranged.js comradeInLane) and who has no
  // other man to lay on leans and shifts out of his place, away from the man in his way, up to `lean` m across at
  // `leanPace` m/s, for the gap between the files; his shot fired, he steps back into his place to load.
  lean: 0.3,
  leanPace: 0.6,
  // A squad's drill (a drill with `squad`, Qi Jiguang's):
  // shooters before a formation of other arms (the fowling pieces before
  // his squads): with the enemy within `retireAt` m of the front
  // they have fired from, they fall back through the files to stand
  // `retireBehind` m behind its rearmost man, and the hand-to-hand men are its front.
  retireAt: 5,
  retireBehind: 1,
  // The wounded, in a squad: a man of the front rank hurt past `woundedAt` (ai.js
  // hurtShare) changes places with the first man behind him in his file
  // hurt less than `freshBelow`, and for `relief` s goes back to his new
  // place whatever is in front of him (ai.js holdRank), guarding as he goes.
  woundedAt: 0.3,
  freshBelow: 0.15,
  relief: 2.5,
  // The spent, in any drill: a man of the front rank blown (his stamina under `spentBelow`, + `spentHot` × his heat strain,
  // physics/heat.js: as ai.js AI.breather's) changes places with the first man behind him in his file with his wind (stamina
  // at least `freshAbove`) and not hurt past `woundedAt`, and drifts back to his new place as the wounded do (`relief`). The
  // ranks behind a front were there to feed it fresh men: the Roman line relieved by the files behind it, a medieval press's
  // front rank changing as men tired. A man with no one fresh behind him gets his wind where he stands (ai.js catchBreath).
  spentBelow: 0.3,
  spentHot: 0.4,
  freshAbove: 0.7,
};

/**
 * Where a side's horse waits and when it goes. A wing stands `out` m beyond the
 * end of the foot line (so the charge never crosses its own ranks), on one flank
 * (`side`: +1 or -1 across the field; the two sides take opposite flanks, so the
 * wings ride past each other rather than into each other), `back` m behind the
 * front rank, `abreast` horses to a rank across, `spacing` m apart (a horse's
 * width and a gap: the lane-keeping needs room to steer), the ranks `rankBack` m
 * behind each other. It is released when the foot lines are within
 * `release` m of each other (the flank is then the enemy's soft side, and a
 * gallop from standing needs ~15 m to get up to speed), or an enemy horseman
 * comes within `alarm` m of one of the wing, or `by` s have passed (a foot
 * battle that does not close must not leave the horse standing). A rider of
 * a wing rides at the enemy's shooters before others (`shooters`, m taken off
 * their distance when he picks his man).
 */
export const WINGS = { out: 2.5, back: 10, abreast: 3, spacing: 3.2, rankBack: 4, release: 9, alarm: 16, by: 25, shooters: 8, reviewEvery: 0.25 };

const at = (fighter) => [fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
/** Still in his place in the ranks: on his feet or down for a moment, not out, crawling or broken. */
const holding = (fighter) => fighter.state !== 'out' && !fighter.crawling && !fighter.panicked;
/** Of the fighting: standing and not crawling away. */
const fighting = (fighter) => fighter.state === 'up' && !fighter.crawling;

/**
 * Form up every side with enough drilled men: the anchor at its leader
 * (`leaderOf(corner)`: a fighter, or null for the man nearest its middle),
 * facing the enemy; each drilled man's slot his offset from it.
 */
export function formUp(world, leaderOf = () => null, orders = {}) {
  world.formations = {};
  for (const corner of ['red', 'blue']) {
    // Drilled by his kit (the legion's), or his whole side by its level's order (`orders[corner].drill`).
    const sideDrill = orders[corner]?.drill ?? null;
    const drillOf = (fighter) => fighter.body.gear.drill ?? sideDrill;
    const members = world.fighters.filter((fighter) => fighter.corner === corner && drillOf(fighter) && !fighter.mount);
    if (members.length < DRILL.minMembers) continue;
    const enemies = world.fighters.filter((fighter) => fighter.corner !== corner);
    if (!enemies.length) continue;
    const mean = (list) => list.reduce((sum, fighter) => [sum[0] + at(fighter)[0] / list.length, sum[1] + at(fighter)[1] / list.length], [0, 0]);
    const middle = mean(members);
    const theirs = mean(enemies);
    // A line drawn up facing straight down the field (a level's order `facing: 'ahead'`: a line of several bodies side
    // by side, its middle not across from the enemy's) faces that way, from its own end toward the other; else toward them.
    const toward = orders[corner]?.facing === 'ahead' ? [corner === 'red' ? 1 : -1, 0] : [theirs[0] - middle[0], theirs[1] - middle[1]];
    const length = Math.hypot(toward[0], toward[1]) || 1;
    const forward = [toward[0] / length, toward[1] / length];
    // Left of forward on the floor (x, z), the way the AI's strafe leans.
    const left = [-forward[1], forward[0]];
    let leader = leaderOf(corner);
    if (!leader || !drillOf(leader)) {
      leader = members.reduce((best, fighter) => (Math.hypot(at(fighter)[0] - middle[0], at(fighter)[1] - middle[1]) < Math.hypot(at(best)[0] - middle[0], at(best)[1] - middle[1]) ? fighter : best));
    }
    const anchor = at(leader);
    for (const fighter of members) {
      const offset = [at(fighter)[0] - anchor[0], at(fighter)[1] - anchor[1]];
      fighter.slot = { ahead: dot(offset, forward), across: dot(offset, left) };
      fighter.formation = corner;
    }
    // (The level's order for the side over its kit's drill: Crassus's legion, drilled to advance, stood in its square.)
    // (Its hand-to-hand men's front, as drawn up: where its gunners fall in once their swords are out, fallIn.)
    const hands = members.filter((fighter) => !shoots(fighter));
    const handFront = hands.length ? Math.max(...hands.map((fighter) => fighter.slot.ahead)) : null;
    world.formations[corner] = { anchor, forward, left, leader: leader.id, drill: { ...drillOf(leader), ...sideDrill }, members: members.map((fighter) => fighter.id), review: 0, handFront };
  }
}

/** Where a slot is on the floor ([x, z]): closed up toward the anchor as the formation is (`close`). */
export function slotAt(formation, slot) {
  const close = formation.close ?? 1;
  return [
    formation.anchor[0] + (formation.forward[0] * slot.ahead + formation.left[0] * slot.across) * close,
    formation.anchor[1] + (formation.forward[1] * slot.ahead + formation.left[1] * slot.across) * close,
  ];
}

/**
 * Each formation, once a step: the anchor up toward the enemy (or held),
 * the front rank marked, and now and then the places reviewed.
 */
export function moveFormations(world, dt, hurt = () => 0) {
  for (const [corner, formation] of Object.entries(world.formations ?? {})) {
    const members = formation.members.map((id) => world.fighters[id]);
    const standing = members.filter(holding);
    if (!standing.length) continue;
    let front = -Infinity;
    for (const fighter of standing) front = Math.max(front, fighter.slot.ahead);
    // Their nearest man on foot, along our way forward from the anchor (their horse is not the line we are closing on);
    // an army all of horse (the Xiongnu, the Parthians), their nearest rider: that is the enemy the ranks face.
    let theirs = Infinity;
    let nearest = Infinity;
    const middle = formation.drill.square ? slotsMiddle(formation, standing) : null;
    for (const mounted of [false, true]) {
      for (const other of world.fighters) {
        if (other.corner === corner || Boolean(other.mount) !== mounted || !fighting(other)) continue;
        const position = at(other);
        theirs = Math.min(theirs, dot([position[0] - formation.anchor[0], position[1] - formation.anchor[1]], formation.forward));
        if (middle) nearest = Math.min(nearest, Math.hypot(position[0] - middle.at[0], position[1] - middle.at[1]) - middle.radius);
      }
      if (theirs < Infinity) break;
    }
    if (theirs === Infinity) continue;
    // A square (`drill.square`) has no front: the gap is from its outer ring to the nearest of them, whichever way.
    const gap = middle ? nearest : theirs - front;
    // How near the enemy could come to our front on his feet: across open ground the gap; behind a palisade or a ditch
    // (an arena's works: physics/fieldworks.js walkingDistance), the way round it or over it. The shooters change places
    // while he cannot be on them (relieveShooters).
    formation.reachGap = world.arena?.works ? walkingGap(world, corner, formation, front) : gap;
    // Its shooters behind a rank of its own hand-to-hand men (the shot behind the pikes): screened, while the men
    // before them hold the enemy off (relieveShooters).
    let shotFront = -Infinity;
    for (const fighter of standing) if (shoots(fighter)) shotFront = Math.max(shotFront, fighter.slot.ahead);
    formation.screened = shotFront > -Infinity && shotFront < front - DRILL.frontDepth;
    // A squad's guns are given the word to fire (DRILL.volley) once the enemy is that near on his feet; it stands.
    if (formation.drill.squad && formation.volleyAt === undefined && formation.reachGap <= DRILL.volley.at) formation.volleyAt = world.time;
    let lag = 0;
    for (const fighter of standing) {
      const slot = slotAt(formation, fighter.slot);
      const position = at(fighter);
      lag += Math.hypot(position[0] - slot[0], position[1] - slot[1]) / standing.length;
    }
    formation.lag = lag;
    const charging = formation.drill.charge && gap < formation.drill.charge;
    // The testudo while they come on under the missiles, opened for the charge (or at contact).
    formation.testudo = Boolean(formation.drill.testudo) && !charging && gap > DRILL.contact;
    const closeTo = formation.testudo ? DRILL.testudo.close : 1;
    formation.close = (formation.close ?? 1) + (closeTo - (formation.close ?? 1)) * Math.min(1, DRILL.testudo.ease * dt);
    if (formation.drill.advance && gap > DRILL.contact && (charging || lag < DRILL.dressed)) {
      const pace = charging ? DRILL.chargePace : formation.testudo ? DRILL.testudo.pace : DRILL.pace;
      const step = Math.min(pace * dt, gap - DRILL.contact);
      formation.anchor = [formation.anchor[0] + formation.forward[0] * step, formation.anchor[1] + formation.forward[1] * step];
    }
    formation.gap = gap;
    for (const fighter of members) {
      // A square's front rank is its outer ring, facing out every way.
      fighter.inFront = holding(fighter) && (middle ? ringOf(formation, fighter.slot) >= middle.ring - DRILL.frontDepth : fighter.slot.ahead >= front - DRILL.frontDepth);
      // In the testudo: the front rank's shields a wall, the rest a roof. (Else his own: held up waiting at a wall's ladder,
      // physics/ladders.js ladderCover.)
      fighter.shieldPose = formation.testudo && fighter.shield ? (fighter.inFront ? 'wall' : 'roof') : fighter.ladderQueue?.cover ?? null;
    }
    formation.review -= dt;
    if (formation.review > 0) continue;
    formation.review = DRILL.reviewEvery;
    closeRanks(world, members);
    // A squad's drill (`drill.squad`, Qi Jiguang's) has its guns fall back through it and its wounded relieved.
    if (formation.drill.squad) retireShooters(members, formation);
    relieveShooters(world, members, formation);
    if (formation.drill.squad) relieveWounded(world, members, hurt);
    relieveSpent(world, members, hurt);
  }
}

/**
 * The middle of a square's slots on the floor, the half-width of its outer ring
 * from there (`ring`: the furthest a slot stands off the middle, along or
 * across: a square's rings), and the radius on the floor its outermost men stand
 * at (`radius`).
 */
function slotsMiddle(formation, standing) {
  const slots = standing.length ? standing.map((fighter) => fighter.slot) : [{ ahead: 0, across: 0 }];
  const ahead = (Math.max(...slots.map((slot) => slot.ahead)) + Math.min(...slots.map((slot) => slot.ahead))) / 2;
  const across = (Math.max(...slots.map((slot) => slot.across)) + Math.min(...slots.map((slot) => slot.across))) / 2;
  formation.middle = { ahead, across };
  const centre = slotAt(formation, formation.middle);
  const ring = Math.max(...slots.map((slot) => ringOf(formation, slot)));
  return { at: centre, ring, radius: ring * (formation.close ?? 1) };
}

/** How far a slot stands off its square's middle: the larger of along and across (its ring). */
function ringOf(formation, slot) {
  const middle = formation.middle ?? { ahead: 0, across: 0 };
  return Math.max(Math.abs(slot.ahead - middle.ahead), Math.abs(slot.across - middle.across));
}

/** The walking distance (m) from the nearest enemy on foot to the point of our front line before him. */
function walkingGap(world, corner, formation, front) {
  let nearest = Infinity;
  for (const other of world.fighters) {
    if (other.corner === corner || other.mount || !fighting(other)) continue;
    const position = at(other);
    const along = dot([position[0] - formation.anchor[0], position[1] - formation.anchor[1]], formation.forward);
    const toFront = along - front;
    if (toFront > nearest + 4) continue;
    const onLine = [position[0] - formation.forward[0] * toFront, position[1] - formation.forward[1] * toFront];
    nearest = Math.min(nearest, walkingDistance(world, position, onLine) * Math.sign(toFront || 1));
  }
  return nearest;
}

/** A man with a bow or gun (his weapon shoots). */
const shoots = (fighter) => Boolean(fighter.weapon?.held && (fighter.weapon.spec.shot || fighter.weapon.spec.ranged) && !fighter.weapon.spec.shot?.thrown);

/**
 * The ranks a formation's guns and crossbows stand in: the `ahead` of each (m), the foremost first; slots within
 * DRILL.rank of each other along the line are one rank.
 */
function shotRanks(world, formation) {
  const aheads = formation.members.map((id) => world.fighters[id]).filter((man) => man.weapon?.spec.shot).map((man) => man.slot.ahead).sort((a, b) => b - a);
  const ranks = [];
  for (const ahead of aheads) if (!ranks.length || ranks[ranks.length - 1] - ahead > DRILL.rank) ranks.push(ahead);
  return ranks;
}

/** The rank (an index into shotRanks, the foremost 0) a slot stands in. */
function rankOf(ranks, slot) {
  let best = 0;
  for (let index = 1; index < ranks.length; index += 1) if (Math.abs(ranks[index] - slot.ahead) < Math.abs(ranks[best] - slot.ahead)) best = index;
  return best;
}

/**
 * Whether a drilled man may fire his gun or crossbow now: in the window of his formation's volley, which opens a
 * reload's time over the ranks of its shooters after the last one opened (DRILL.volleyWindow), for the rank of the
 * first man ready to fire once it is due (loaded, his lane clear and his man in range: ai.js holdRank). Only that
 * rank fires in it. (A squad's guns standing before it fire their one volley on the word: ai.js holdsFire.)
 */
export function volleyDue(world, formation, fighter) {
  const shot = fighter.weapon?.spec.shot;
  // Men not drilled to it (a drill with `atWill`: the Green Standard at Canton) fire each as he is ready.
  if (!shot || formation.drill.atWill || (formation.drill.squad && fighter.inFront)) return true;
  const volley = (formation.volley ??= { opened: -Infinity, rank: null, ranks: null });
  volley.ranks ??= shotRanks(world, formation);
  const rank = rankOf(volley.ranks, fighter.slot);
  if (world.time < volley.opened + DRILL.volleyWindow) return rank === volley.rank;
  if (world.time < volley.opened + (shot.reloadSeconds ?? 0) / Math.max(1, volley.ranks.length)) return false;
  volley.opened = world.time;
  volley.rank = rank;
  return true;
}

/**
 * Whether his rank's volley has been called (a drill with `holdFire`): the first of the rank to have his man within the
 * gun's effective range opens it (volleyDue), and on the word every loaded man of the rank gives fire with him, wherever
 * his own mark stands: the rank's fire at once, as the line's drill had it ("Make ready, present, fire").
 */
export function volleyCalled(world, formation, fighter) {
  const volley = formation.volley;
  if (!formation.drill.holdFire || !volley?.ranks || world.time >= volley.opened + DRILL.volleyWindow) return false;
  return rankOf(volley.ranks, fighter.slot) === volley.rank;
}

/**
 * Shooters standing before a formation's hand-to-hand men fall back through
 * the files once the enemy is near (DRILL.retireAt): each to the rear, in
 * his own file. A formation all of shooters (the Han crossbowmen) has no one
 * to fall back behind, and keeps its ranks.
 */
function retireShooters(members, formation) {
  if (formation.gap >= DRILL.retireAt) return;
  const standing = members.filter(holding);
  const fighters = standing.filter((fighter) => !shoots(fighter));
  if (!fighters.length) return;
  const foremost = Math.max(...fighters.map((fighter) => fighter.slot.ahead));
  const rearmost = Math.min(...fighters.map((fighter) => fighter.slot.ahead));
  for (const fighter of standing) {
    if (shoots(fighter) && fighter.slot.ahead > foremost - DRILL.frontDepth) fighter.slot = { ...fighter.slot, ahead: rearmost - DRILL.retireBehind };
  }
}

/**
 * A man of the front rank badly hurt changes places with a fresh man
 * behind him in his file, and goes back (DRILL.woundedAt, relief).
 */
function relieveWounded(world, members, hurt) {
  for (const fighter of members) {
    if (!fighter.inFront || !fighting(fighter) || fighter.panicked || hurt(fighter) < DRILL.woundedAt) continue;
    const fresh = behindInFile(members, fighter.slot, (other) => fighting(other) && !other.panicked && other.weapon?.held && !shoots(other) && hurt(other) < DRILL.freshBelow);
    if (!fresh) continue;
    swapSlots(fighter, fresh);
    fighter.relievedAt = world.time;
  }
}

/** A blown front-rank man changes places with a fresh one behind him in his file (DRILL.spentBelow). Never the player. */
function relieveSpent(world, members, hurt) {
  for (const fighter of members) {
    if (!fighter.inFront || fighter.player || !fighting(fighter) || fighter.panicked || shoots(fighter) || fighter.body.gear.machine) continue;
    if (fighter.stamina >= DRILL.spentBelow + DRILL.spentHot * heatStrain(fighter)) continue;
    const fresh = behindInFile(members, fighter.slot, (other) => fighting(other) && !other.player && !other.panicked && other.weapon?.held && !shoots(other) && other.stamina >= DRILL.freshAbove && hurt(other) < DRILL.woundedAt);
    if (!fresh) continue;
    swapSlots(fighter, fresh);
    fighter.relievedAt = world.time;
  }
}

/** The nearest man holding his place behind this slot in its file, or null. */
function behindInFile(members, slot, accept = () => true) {
  let best = null;
  for (const fighter of members) {
    if (!holding(fighter) || fighter.slot.ahead >= slot.ahead - 1e-6) continue;
    if (Math.abs(fighter.slot.across - slot.across) > DRILL.file || !accept(fighter)) continue;
    if (!best || fighter.slot.ahead > best.slot.ahead) best = fighter;
  }
  return best;
}

/**
 * A squad's gunner who has let his piece fall and drawn his sidearm (DRILL.volley, ai.js drawAfterVolley) falls in at
 * the front of its hand-to-hand men (their foremost rank as they were drawn up), in his own file.
 */
export function fallIn(world, fighter, formation) {
  if (formation.handFront === null || !fighter.slot) return;
  fighter.slot = { ...fighter.slot, ahead: formation.handFront };
  fighter.fellIn = world.time;
}

/** Whether a man holding his place (and `accept`ed) stands before this slot in its file. */
function aheadInFile(members, slot, accept = () => true) {
  return members.some((fighter) => holding(fighter) && fighter.slot.ahead > slot.ahead + 1e-6 && Math.abs(fighter.slot.across - slot.across) <= DRILL.file && accept(fighter));
}

/** Swap two men's places. */
function swapSlots(a, b) {
  const slot = a.slot;
  a.slot = b.slot;
  b.slot = slot;
}

/**
 * A fallen man's place is taken by the man behind him in his file (who
 * leaves his own to the fallen, so the gap moves back a rank at a time).
 */
function closeRanks(world, members) {
  const fallen = members.filter((fighter) => !holding(fighter)).sort((a, b) => b.slot.ahead - a.slot.ahead);
  for (const gone of fallen) {
    const next = behindInFile(members, gone.slot);
    if (next) swapSlots(gone, next);
  }
}

/**
 * A shooter at the head of his file of shooters who has loosed changes places with the first loaded man behind him
 * in his file, and goes back to span again (the countermarch); not with the enemy on the shooters' line (then they
 * fight with what they have), unless a palisade or a ditch keeps him off it (moveFormations' `reachGap`), or a rank
 * of their own hand-to-hand men stands before them and holds him there (`screened`: the shot behind the pikes
 * changing places while the pikes keep the enemy at the line, until he is through them).
 */
function relieveShooters(world, members, formation) {
  const gap = formation.reachGap ?? formation.gap;
  if (formation.screened ? gap <= 0 : gap < DRILL.contact + 2) return;
  for (const fighter of members) {
    const weapon = fighter.weapon;
    if (!fighting(fighter) || fighter.punch || !weapon?.held || !weapon.spec.shot || weapon.loaded) continue;
    if (aheadInFile(members, fighter.slot, shoots)) continue;
    if (world.time - (fighter.swappedAt ?? -Infinity) < DRILL.swapEvery) continue;
    // In a squad, another shooter: its spearmen do not come forward into the guns' place.
    const loaded = behindInFile(members, fighter.slot, (other) => fighting(other) && other.weapon?.held && other.weapon.loaded && !other.punch && (!formation.drill.squad || shoots(other)));
    if (!loaded) continue;
    swapSlots(fighter, loaded);
    fighter.swappedAt = world.time;
    loaded.swappedAt = world.time;
  }
}

/**
 * Walk to his slot, facing his man: the move along the line to him, the
 * strafe across it. Returns how far the slot still is (m).
 */
export function walkToSlot(fighter, formation, opponent) {
  // (Leaning out of his place for a clear lane to shoot down: DRILL.lean.)
  const slot = slotAt(formation, fighter.lean ? { ...fighter.slot, across: fighter.slot.across + fighter.lean } : fighter.slot);
  const me = at(fighter);
  const offset = [slot[0] - me[0], slot[1] - me[1]];
  const distance = Math.hypot(offset[0], offset[1]);
  if (distance < DRILL.arrive) {
    fighter.move = 0;
    fighter.strafe = 0;
    return distance;
  }
  const him = opponent ? at(opponent) : [me[0] + formation.forward[0], me[1] + formation.forward[1]];
  const line = [him[0] - me[0], him[1] - me[1]];
  const length = Math.hypot(line[0], line[1]) || 1;
  const forward = [line[0] / length, line[1] / length];
  const left = [-forward[1], forward[0]];
  const clamp = (value) => Math.max(-1, Math.min(1, value));
  fighter.move = clamp(dot(offset, forward) / DRILL.steer);
  fighter.strafe = clamp(dot(offset, left) / DRILL.steer);
  fighter.running = distance > DRILL.runFrom;
  return distance;
}

/** How far (m) a man is out ahead of his slot, toward the enemy. */
export function aheadOfSlot(fighter, formation) {
  const slot = slotAt(formation, fighter.slot);
  const me = at(fighter);
  return dot([me[0] - slot[0], me[1] - slot[1]], formation.forward);
}

/** How far (m) an enemy is from a man's slot. */
export function fromSlot(fighter, formation, other) {
  const slot = slotAt(formation, fighter.slot);
  const position = at(other);
  return Math.hypot(position[0] - slot[0], position[1] - slot[1]);
}

/**
 * Put a side's horsemen on the wings of its foot line (`order.wings` of a level's
 * formation, over WINGS): alternately left and right, the inner places first, in
 * ranks of `abreast`, and mark each as held (`wing`, see moveWings). `foot` is the
 * line they flank: { front, width } (m from the middle to its first rank, and across
 * its widest row); `sign` is -1 for red, 1 for blue. `place(fighter, x, z)` puts a man.
 * `horse` is the ground one horse needs ({ length, width }, m: physics/mounted.js mountFootprint): no two riders are put
 * closer than that, across or along. Where the floor is too narrow for `abreast` beside the foot line there are fewer
 * abreast and more ranks; where it is too short for the ranks behind, they close up (to a horse's length) and only then
 * does the wing stand further forward than the foot's front rank. (Squeezed onto the edge of the floor instead, two horses stood on one spot, and the men in their
 * saddles crashed into each other before anything had moved.)
 */
export function placeWings(riders, sign, order, foot, arena, place, horse = { length: 0, width: 0 }) {
  const wings = { ...WINGS, ...order.wings };
  const room = arena.halfZ - 1.2;
  const deepest = arena.halfX - 1;
  // Its intervals at a horse's room (SPACING.horse: the across, the ranks' depth and the gap from the foot), or as near it as
  // the floor's width lets the wing keep as many abreast as at its close intervals (a narrow field does not string it out
  // nose to tail instead).
  const laidOut = (scale) => {
    const spacing = Math.max(wings.spacing * scale, horse.width);
    const edge = foot.width / 2 + wings.out * scale;
    return { scale, spacing, edge, abreast: Math.max(1, Math.min(wings.abreast, Math.floor((room - edge) / spacing) + 1)) };
  };
  const close = laidOut(1);
  const { scale, spacing, edge, abreast } = [SPACING.horse, (SPACING.horse + 1) / 2].map(laidOut).find((laid) => laid.abreast >= close.abreast) ?? close;
  const rankBack = Math.max(wings.rankBack * scale, horse.length);
  // One wing on the flank `side` names (+1 or -1 across the field), or half and half.
  const both = wings.side === undefined;
  const sideOf = (index) => (both ? (index % 2 === 0 ? 1 : -1) : wings.side);
  const nthOf = (index) => (both ? Math.floor(index / 2) : index);
  const ranks = (side) => Math.ceil(riders.filter((_, index) => sideOf(index) === side).length / abreast);
  // Ranks that do not fit behind close up first (to a horse's length nose to tail), and only then come forward of the foot's front.
  const along = (side) => (ranks(side) > 1 ? Math.max(horse.length, Math.min(rankBack, (deepest - foot.front) / (ranks(side) - 1))) : rankBack);
  const first = (side) => Math.min(foot.front + wings.back, deepest - (ranks(side) - 1) * along(side));
  riders.forEach((fighter, index) => {
    const side = sideOf(index);
    const nth = nthOf(index);
    const across = Math.min(room, edge + (nth % abreast) * spacing) * side;
    const back = first(side) + Math.floor(nth / abreast) * along(side);
    place(fighter, sign * Math.min(deepest, back), across);
    fighter.wing = { held: true, side };
  });
}

/**
 * Release the wings that are due: the held riders go when the foot lines have
 * closed or time is up, and any one of them at once if an enemy horseman is near
 * him or he is struck. Checked every WINGS.reviewEvery s.
 */
export function moveWings(world, dt) {
  const wings = world.wings;
  if (!wings) return;
  wings.review -= dt;
  if (wings.review > 0) return;
  wings.review = WINGS.reviewEvery;
  const held = world.fighters.filter((fighter) => fighter.wing?.held && fighter.mount && fighter.state === 'up');
  if (!held.length) {
    world.wings = null;
    return;
  }
  // The foot lines' fronts, along x (red stands at -x): how far apart their first men are.
  let red = -Infinity;
  let blue = Infinity;
  for (const fighter of world.fighters) {
    if (fighter.mount || !fighting(fighter)) continue;
    const x = at(fighter)[0];
    if (fighter.corner === 'red') red = Math.max(red, x);
    else if (fighter.corner === 'blue') blue = Math.min(blue, x);
  }
  const closed = blue - red <= wings.release;
  const late = world.time >= wings.by;
  for (const fighter of held) {
    const horse = fighter.mount;
    const near = world.fighters.some((other) => other.mount && other.corner !== fighter.corner && other.state === 'up' && Math.hypot(other.mount.at[0] - horse.at[0], other.mount.at[1] - horse.at[1]) < WINGS.alarm);
    const struck = fighter.hitAt.some((time) => time > world.time - 1);
    // Reined in by his general's Hold (command.js horseHeld): only an enemy upon him lets him go.
    if (fighter.wing.byOrder && world.groupCommands?.[fighter.corner]?.horse?.kind === 'hold') {
      if (near || struck) fighter.wing.held = false;
      continue;
    }
    if (closed || late || near || struck) fighter.wing.held = false;
  }
}
