// A side that fights by doctrine, not by orders (the user's call, 2026-12-03, for Kirbisity: "decentralised control; units
// work as pods; no micromanagement; the lord isn't even on the battlefield"). An army that has a `doctrine` (scenarios.js
// ARMIES, e.g. optimal's 'pods') stamps it on each man it makes (randomarmy.js rankMan: `inputs.doctrine`); a man tagged
// with a pod (`inputs.pod`, cast.js ORDER_PODS) is of a pod doctrine too. A side of which `share` or more of the men are of a
// doctrine fights by it (sideDoctrine), which means three things:
// - nobody gives it orders: the man played plays his own man, the order bar is replaced by a note (command.js canCommand,
//   fightui/command.js), and an AI side gives none either;
// - it has no general on the field (battlegeneral.js armGenerals, ai.js keepGenerals): no commander's bump, no guards, and
//   no "the general has fallen" dread, nor the dread of the standard lost: the men never looked to one;
// - each pod fights its own way (DOCTRINE.pods), small behaviour modules the AI asks (ai.js decide): doctrineFocus (whom he
//   goes for), doctrineRide (a rider's horse), doctrineMove (a man on foot's footwork), doctrineKeepsPlace (his place over
//   the ranks'). The side's picture of the field (keepDoctrine: its middle, the enemy's, where the reserve stands, the enemy
//   men worth a charge who are stuck in a fight, the enemy pinned by its own foot) is drawn every `every` s, not per man.
//
// The pods (pod tag: behaviour):
// - alpha, the heavy shock horse: waits in reserve behind the line; charges only a man worth it (the dearest kit, or the
//   enemy's general) who is stuck in a melee with its own men and stands in no hedge of pikes, by a clear lane, on a horse not blown; rides through, breaks
//   off and rides back to the reserve, re-forms and comes again: never stands in a melee more than `stuck` s.
// - gamma, the light horse: round the enemy's flank wide to his rear, at his shot first, then his horse, then his foot, and
//   never at a man in a hedge of set points.
// - epsilon, the spear-guns: the one shot at the range their style holds fire for, then they stand where they are with the
//   point set (physics/setpoint.js) and pin whoever comes; they never chase.
// - deltaShot: the gunners go for an enemy stuck on the epsilons' or the betas' points, where the lane is clear of their own
//   men (ai.js laneFouled: the friendly-fire rule); else as they would.
// - beta, delta: as any drilled men.

import { P } from './body.js';
import { kitLevel } from './armycost.js';

export const DOCTRINE = {
  // A side fights by a doctrine when this share of its men are of it.
  share: 0.5,
  // s between the side's looks at the field (keepDoctrine).
  every: 0.5,
  // An enemy is in a melee with a man of ours within `engaged` m of him.
  engaged: 2.6,
  // The line on foot (the pods on foot but a spent epsilon, who holds his own spot). With no general to form on, the men keep
  // with each other (`together`: ai.js keepLeaders forms them on the middle of the side's foot). They go forward until an
  // enemy is within `halt` m of the nearest of them, then each holds the spot he stands on (`hold`: fights a man come within
  // reach and `engage` m, never further than `leash` m from it; a shooter shoots from it), until the enemy is `release` m off.
  line: { together: true, hold: true, halt: 20, release: 28, engage: 1.2, leash: 2.5, arrive: 0.6, steer: 1.5 },
  pods: {
    alpha: {
      // The reserve: `behind` m behind the side's middle, the riders `spacing` m apart across it.
      behind: 14, spacing: 3.5,
      // A charge only at the `worthiest` dearest men stuck in a fight, by a lane with no more than `laneCrowd` of his own
      // within `laneWidth` m of it (outside `laneFree` m of the target), on a horse blown no more than `tired`, at most
      // `reach` m off, `rest` s after the last one.
      worthiest: 6, hedge: 2.5, hedgeWithin: 3, laneWidth: 1.6, laneFree: 4, laneCrowd: 1, tired: 0.55, reach: 70, rest: 5,
      // Breaking off: ridden through (the riding AI's pass), or `stuck` s within `close` m of an enemy, or `longest` s in all.
      stuck: 3, close: 4, longest: 14,
      // Home within `home` m: re-formed. An enemy rider within `meet` m of him there is met with a charge.
      home: 4, meet: 15,
      // Never at a rider worth `knightShare` of his own kit or more (a knight is an exchange: the epsilon lancer's), nor met
      // when he rides at the reserve; never at a man with `packed` or more of his own on foot within `packWithin` m (a
      // packed body or a hedge is no place for a horse).
      knightShare: 0.5, packed: 4, packWithin: 3,
    },
    gamma: {
      // The arc: to a point `wide` m out on the enemy's flank and `deep` m past his target, then in; given up for the strike
      // within `strikeFrom` m of the target, `turnIn` m of the point, or after `longest` s.
      wide: 16, deep: 8, strikeFrom: 14, turnIn: 6, longest: 25,
      // A target with an enemy on foot holding a point `hedge` m long or more within `hedgeWithin` m of him is passed over.
      hedge: 2.5, hedgeWithin: 3,
      // s between a fresh look for his target.
      retarget: 1,
      // His prey's kinds, first first (keepDoctrine's `shot`, `horse`, `foot`).
      order: ['gun', 'bow', 'horse', 'foot'],
    },
    epsilonHorse: {
      // The exchange: the enemy's dearest-kitted rider first, then his dearest-kitted man on foot; looked at again every
      // `retarget` s while the man he rides at stands.
      retarget: 1,
    },
    epsilon: {
      // Spent, he holds his spot: fights a man within reach and `engage` m, never further than `leash` m from it.
      engage: 1.2, leash: 2.5, arrive: 0.6, steer: 1.5,
    },
    deltaShot: {
      // A pinned man further than `within` m is not worth the shot; a man on him nearer than `self` m comes first.
      // A pinned man is taken over his own choice while no more than `prefer` times as far as the man he chose.
      within: 70, self: 6, prefer: 3,
    },
  },
};

const docAt = (fighter) => [fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2]];
const docApart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const docUp = (fighter) => fighter.state === 'up' && !fighter.fled && !fighter.panicked && !fighter.crawling;
const docHeading = (x, z) => Math.atan2(-z, x);

// The pod of a man of the order's ranks (randomarmy.js rankUnit "army.rank.style"), where his inputs carry no `pod`.
const RANK_PODS = { alpha: 'alpha', beta: 'beta', gamma: 'gamma', pike: 'delta', shot: 'deltaShot', epsilon: 'epsilon', lancer: 'epsilonHorse' };

/** A man's pod (inputs `pod`, cast.js ORDER_PODS; else read off his rank), or null. */
export function podOf(fighter) {
  const inputs = fighter?.body?.inputs ?? fighter?.inputs ?? fighter;
  if (!inputs) return null;
  if (inputs.pod) return inputs.pod;
  return inputs.doctrine ? RANK_PODS[inputs.rankUnit?.split('.')[1]] ?? null : null;
}

/** The doctrine a man is of: his army's (inputs `doctrine`), else 'pods' for a man of a pod, else null. */
export function doctrineOfInputs(inputs) {
  return inputs?.doctrine ?? (inputs?.pod ? 'pods' : null);
}

/** The doctrine a side fights by (DOCTRINE `share` of its men of it), or null. Read once a world. */
export function sideDoctrine(world, corner) {
  if (!world) return null;
  world.sideDoctrines ??= {};
  if (world.sideDoctrines[corner] !== undefined) return world.sideDoctrines[corner];
  const counts = new Map();
  let men = 0;
  for (const fighter of world.fighters) {
    if (fighter.corner !== corner) continue;
    men += 1;
    const doctrine = doctrineOfInputs(fighter.body?.inputs ?? fighter.inputs);
    if (doctrine) counts.set(doctrine, (counts.get(doctrine) ?? 0) + 1);
  }
  let found = null;
  for (const [doctrine, count] of counts) if (men && count / men >= DOCTRINE.share) found = doctrine;
  return (world.sideDoctrines[corner] = found);
}

/** Whether a man's side fights by doctrine (and so takes no orders). */
export const byDoctrine = (world, fighter) => Boolean(fighter) && Boolean(sideDoctrine(world, fighter.corner));

// The pod a man fights as now, under his side's doctrine: null off a doctrine side, broken, or out.
function podNow(world, fighter) {
  if (!fighter || fighter.player || !docUp(fighter) || sideDoctrine(world, fighter.corner) !== 'pods') return null;
  return podOf(fighter);
}

/** What a man's kit is worth to a charge: his kit's level (armycost.js kitLevel, once), the enemy general's twice. */
function worthOf(world, fighter) {
  fighter.docWorth ??= kitLevel(fighter.body.inputs);
  const general = world.generals?.[fighter.corner]?.id ?? world.commanders?.[fighter.corner];
  return fighter.docWorth * (general === fighter.id ? 2 : 1);
}

/**
 * Once a think (ai.js thinkEachMan): each doctrine side's picture of the field, every DOCTRINE `every` s: its middle and
 * the enemy's (`at`, `foe`), the way to him (`axis`), the reserve (`reserve`), the enemy's dearest men stuck in a fight
 * (`prizes`, ids), the enemy stuck on its epsilons' or betas' points (`pinned`, ids), his men by kind (`shot`, `horse`, `foot`).
 */
export function keepDoctrine(world) {
  for (const corner of ['red', 'blue']) {
    if (sideDoctrine(world, corner) !== 'pods') continue;
    world.doctrine ??= {};
    const known = world.doctrine[corner];
    if (known && world.time - known.at < DOCTRINE.every && world.time >= known.at) continue;
    const ours = [];
    const theirs = [];
    for (const fighter of world.fighters) {
      if (!docUp(fighter) || fighter.dormant || fighter.corner === 'grey') continue;
      (fighter.corner === corner ? ours : theirs).push(fighter);
    }
    const middle = (men) => {
      if (!men.length) return null;
      let x = 0;
      let z = 0;
      for (const man of men) {
        const [a, b] = docAt(man);
        x += a;
        z += b;
      }
      return [x / men.length, z / men.length];
    };
    const mid = middle(ours.filter((man) => !man.mount)) ?? middle(ours);
    const foe = middle(theirs);
    if (!mid || !foe) {
      world.doctrine[corner] = { at: world.time, mid, foe, axis: [1, 0], reserve: mid, prizes: [], pinned: [], shot: [], gun: [], bow: [], horse: [], foot: [], hold: false };
      continue;
    }
    const length = docApart(mid, foe) || 1;
    const axis = [(foe[0] - mid[0]) / length, (foe[1] - mid[1]) / length];
    const spec = DOCTRINE.pods.alpha;
    // (Behind the side's rearmost man on foot, if that is further back.)
    let rear = 0;
    for (const man of ours) if (!man.mount) rear = Math.min(rear, (docAt(man)[0] - mid[0]) * axis[0] + (docAt(man)[1] - mid[1]) * axis[1]);
    const back = Math.max(spec.behind, -rear + 6);
    const reserve = [mid[0] - axis[0] * back, mid[1] - axis[1] * back];
    const ourAt = ours.map(docAt);
    const engagedWith = (man, pods = null) => {
      const at = docAt(man);
      for (let index = 0; index < ours.length; index += 1) {
        if (pods && !pods.includes(podOf(ours[index]))) continue;
        if (docApart(ourAt[index], at) < DOCTRINE.engaged) return true;
      }
      return false;
    };
    const prizes = theirs.filter((man) => engagedWith(man)).sort((a, b) => worthOf(world, b) - worthOf(world, a)).slice(0, spec.worthiest).map((man) => man.id);
    const pinned = theirs.filter((man) => engagedWith(man, ['epsilon', 'beta'])).map((man) => man.id);
    const shot = [];
    const gun = [];
    const bow = [];
    const horse = [];
    const foot = [];
    for (const man of theirs) {
      const weapon = man.weapon;
      if (weapon?.held && weapon.spec.ranged && !weapon.spent && !weapon.spec.firesOnce) {
        shot.push(man.id);
        (weapon.spec.shot ? gun : bow).push(man.id);
      } else if (man.mount) horse.push(man.id);
      else foot.push(man.id);
    }
    // The gap between the nearest of his foot and the nearest of ours: the line halts inside `halt`, goes on again past `release`.
    let gap = Infinity;
    const theirAt = theirs.map(docAt);
    for (let index = 0; index < ours.length; index += 1) {
      if (ours[index].mount) continue;
      for (const there of theirAt) gap = Math.min(gap, docApart(ourAt[index], there));
    }
    const line = DOCTRINE.line;
    const hold = line.hold && (known?.hold ? gap < line.release : gap < line.halt);
    world.doctrine[corner] = { at: world.time, mid, foe, axis, reserve, prizes, pinned, shot, gun, bow, horse, foot, gap, hold };
  }
}

const pictureOf = (world, fighter) => world.doctrine?.[fighter.corner] ?? null;

/** Whether the way from `from` to the man `target` is clear of his own side's men (DOCTRINE.pods.alpha lane). */
function laneClear(world, fighter, from, target) {
  const spec = DOCTRINE.pods.alpha;
  const to = docAt(target);
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const length = Math.hypot(dx, dz) || 1;
  let crowd = 0;
  for (const man of world.fighters) {
    if (man === fighter || man.corner !== fighter.corner || man.state !== 'up') continue;
    const [x, z] = docAt(man);
    const along = ((x - from[0]) * dx + (z - from[1]) * dz) / length;
    if (along < 0 || along > length - spec.laneFree) continue;
    if (Math.abs((x - from[0]) * -dz + (z - from[1]) * dx) / length < spec.laneWidth) crowd += 1;
    if (crowd > spec.laneCrowd) return false;
  }
  return true;
}

/** Whether a man stands in a hedge of set points: he or a man of his on foot within `hedgeWithin` m holds one `hedge` m long or more. */
function inHedge(world, man, { hedge, hedgeWithin }) {
  const there = docAt(man);
  return world.fighters.some((other) => other.corner === man.corner && !other.mount && other.state === 'up' && other.weapon?.held && !other.weapon.spec.ranged && other.weapon.spec.length >= hedge && docApart(docAt(other), there) < hedgeWithin);
}

/** The alpha rider's place in the reserve: the side's reserve, the riders spread across it. */
function alphaHome(world, fighter, picture) {
  const riders = world.fighters.filter((man) => man.corner === fighter.corner && podOf(man) === 'alpha');
  const index = riders.indexOf(fighter);
  const offset = (index - (riders.length - 1) / 2) * DOCTRINE.pods.alpha.spacing;
  return [picture.reserve[0] - picture.axis[1] * offset, picture.reserve[1] + picture.axis[0] * offset];
}

/** Ride to `at` at up to `speed` (m/s), slowing as he comes; there, stand facing `face` ([x, z]). */
function rideTo(world, fighter, at, speed, face) {
  const horse = fighter.mount;
  horse.goalAt = world.time;
  fighter.goTo = null;
  fighter.move = 0;
  fighter.strafe = 0;
  const dx = at[0] - horse.at[0];
  const dz = at[1] - horse.at[1];
  const apart = Math.hypot(dx, dz);
  if (apart < 1.5) {
    const heading = face ? docHeading(face[0] - horse.at[0], face[1] - horse.at[1]) : horse.yaw;
    let off = heading - horse.yaw;
    off = Math.atan2(Math.sin(off), Math.cos(off));
    horse.goal = { heading, speed: Math.abs(off) > 0.4 ? Math.min(1, horse.paces?.walk ?? 1) : 0 };
    return;
  }
  horse.goal = { heading: docHeading(dx, dz), speed: Math.min(speed, Math.max(horse.paces?.walk ?? 1.5, apart * 0.8)) };
}

/** The nearest enemy's distance from him (m), Infinity for none. */
function nearestFoe(world, fighter) {
  const at = docAt(fighter);
  let least = Infinity;
  for (const man of world.fighters) if (man.corner !== fighter.corner && man.corner !== 'grey' && man.state === 'up' && !man.fled) least = Math.min(least, docApart(at, docAt(man)));
  return least;
}

/** Whether `man` is a rider kitted at DOCTRINE.pods.alpha `knightShare` of the alpha's own kit or more (an exchange, not a prize). */
function isKnight(world, fighter, man) {
  return Boolean(man.mount) && worthOf(world, man) >= DOCTRINE.pods.alpha.knightShare * worthOf(world, fighter);
}

/** Whether `packed` or more of his own side on foot stand within `packWithin` m of `man` (him not counted). */
function packedAbout(world, man, { packed, packWithin }) {
  const there = docAt(man);
  let near = 0;
  for (const other of world.fighters) {
    if (other === man || other.corner !== man.corner || other.mount || !docUp(other) || docApart(docAt(other), there) >= packWithin) continue;
    if ((near += 1) >= packed) return true;
  }
  return false;
}

/** The epsilon lancer's pick: the enemy's dearest-kitted rider up, else his dearest-kitted man on foot; or null. */
function lancerPrey(world, fighter) {
  let best = null;
  let bestRider = false;
  let most = -Infinity;
  for (const man of world.fighters) {
    if (man.corner === fighter.corner || man.corner === 'grey' || man.dormant || !docUp(man)) continue;
    const rider = Boolean(man.mount);
    if (bestRider && !rider) continue;
    const worth = worthOf(world, man);
    if ((rider && !bestRider) || worth > most) {
      best = man;
      bestRider = rider;
      most = worth;
    }
  }
  return best;
}

/** The alpha rider's pick: the worthiest prize stuck in a fight within reach, by a clear lane; or null. */
function alphaPrize(world, fighter, picture) {
  const spec = DOCTRINE.pods.alpha;
  const at = docAt(fighter);
  for (const id of picture.prizes) {
    const man = world.fighters[id];
    if (!man || !docUp(man) || docApart(at, docAt(man)) > spec.reach || inHedge(world, man, spec)) continue;
    if (isKnight(world, fighter, man) || packedAbout(world, man, spec)) continue;
    if (laneClear(world, fighter, at, man)) return man;
  }
  return null;
}

/** The gamma rider's pick: the enemy's shot first, then his horse, then his foot; nearest of the first kind there is, out of any hedge of points. */
function gammaPrey(world, fighter, picture) {
  const spec = DOCTRINE.pods.gamma;
  const at = docAt(fighter);
  const hedged = (man) => inHedge(world, man, spec);
  const order = spec.order;
  for (const kind of order) {
    let best = null;
    let least = Infinity;
    let fallback = null;
    for (const id of picture[kind]) {
      const man = world.fighters[id];
      if (!man || !docUp(man)) continue;
      const apart = docApart(at, docAt(man));
      if (apart >= least) continue;
      if (hedged(man)) {
        fallback ??= man;
        continue;
      }
      best = man;
      least = apart;
    }
    if (best) return best;
    if (kind === order[order.length - 1] && fallback) return fallback;
  }
  return null;
}

/**
 * The man he goes for under his pod's doctrine (ai.js decide, after his own choice `chosen`): an alpha charging, his prize;
 * a gamma, his prey; a gunner of delta, an enemy pinned by the epsilons or betas whose lane is clear (`fouled`: ai.js
 * laneFouled, the friendly-fire rule); else `chosen`.
 */
export function doctrineFocus(world, fighter, chosen, { fouled = null } = {}) {
  const pod = podNow(world, fighter);
  const picture = pod ? pictureOf(world, fighter) : null;
  if (!picture) return chosen;
  const state = (fighter.pod ??= { phase: pod === 'alpha' ? 'reserve' : pod === 'gamma' ? 'flank' : 'free', since: world.time, target: null });
  if (pod === 'alpha' && fighter.mount) {
    const target = state.target === null ? null : world.fighters[state.target];
    if (state.phase === 'charge' && target && docUp(target)) {
      fighter.focus = target.id;
      return target;
    }
    return chosen;
  }
  if (pod === 'gamma' && fighter.mount) {
    let target = state.target === null ? null : world.fighters[state.target];
    if (!target || !docUp(target) || world.time >= (state.retargetAt ?? 0)) {
      const prey = gammaPrey(world, fighter, picture);
      state.retargetAt = world.time + DOCTRINE.pods.gamma.retarget;
      if (prey && prey !== target) {
        // A fresh prey far off: round his flank again; near, straight at him.
        if (!target || docApart(docAt(fighter), docAt(prey)) > DOCTRINE.pods.gamma.strikeFrom * 2) {
          state.phase = 'flank';
          state.since = world.time;
        }
        fighter.ride = null;
        state.target = prey.id;
      }
      target = prey;
    }
    if (target) {
      fighter.focus = target.id;
      return target;
    }
    return chosen;
  }
  if (pod === 'epsilonHorse' && fighter.mount) {
    let target = state.target === null ? null : world.fighters[state.target];
    if (!target || !docUp(target) || world.time >= (state.retargetAt ?? 0)) {
      const prey = lancerPrey(world, fighter);
      state.retargetAt = world.time + DOCTRINE.pods.epsilonHorse.retarget;
      // (Kept while he still stands and is still the dearest: a fresh pick only when he is down or another is dearer.)
      if (prey && prey !== target) {
        fighter.ride = null;
        state.target = prey.id;
      }
      target = prey;
    }
    if (target) {
      fighter.focus = target.id;
      return target;
    }
    return chosen;
  }
  if (pod === 'deltaShot') {
    const spec = DOCTRINE.pods.deltaShot;
    const weapon = fighter.weapon;
    if (!weapon?.held || !weapon.spec.ranged || weapon.spent || !picture.pinned.length) return chosen;
    const at = docAt(fighter);
    if (chosen && docApart(at, docAt(chosen)) < spec.self) return chosen;
    let best = null;
    let least = Math.min(spec.within, chosen ? docApart(at, docAt(chosen)) * spec.prefer : Infinity);
    for (const id of picture.pinned) {
      const man = world.fighters[id];
      if (!man || !docUp(man)) continue;
      const apart = docApart(at, docAt(man));
      if (apart >= least || fouled?.(world, fighter, man)) continue;
      best = man;
      least = apart;
    }
    if (best) {
      fighter.focus = best.id;
      return best;
    }
  }
  return chosen;
}

/**
 * A rider's horse under his pod's doctrine (ai.js decide, before the wing or the riding AI): true when it has set his horse's
 * goal this think. `ride` is riding.js ride with its `gunfight` (handed in: the bundle is one scope, and no import cycle).
 */
export function doctrineRide(world, fighter, opponent, style, dt, { ride, gunfight }) {
  const pod = podNow(world, fighter);
  const picture = pod ? pictureOf(world, fighter) : null;
  if (!picture || !picture.mid || !fighter.mount) return false;
  const state = fighter.pod;
  if (!state) return false;
  if (pod === 'alpha') return alphaRide(world, fighter, opponent, style, dt, { ride, gunfight, picture, state });
  if (pod === 'gamma') return gammaRide(world, fighter, opponent, style, dt, { ride, gunfight, picture, state });
  if (pod === 'epsilonHorse') {
    // Straight at his man, as the riding AI charges.
    const target = state.target === null ? null : world.fighters[state.target];
    if (!target || !docUp(target)) return false;
    ride(world, fighter, target, style, dt, { gunfight });
    return true;
  }
  return false;
}

function alphaRide(world, fighter, opponent, style, dt, { ride, gunfight, picture, state }) {
  const spec = DOCTRINE.pods.alpha;
  const horse = fighter.mount;
  const home = alphaHome(world, fighter, picture);
  const toPhase = (phase) => {
    state.phase = phase;
    state.since = world.time;
    state.closeSince = null;
  };
  if (state.phase === 'reserve') {
    const rested = (horse.tire ?? 0) <= spec.tired && world.time - (state.lastCharge ?? -Infinity) >= spec.rest;
    // An enemy riding at him where he waits: he meets him (a horse standing is a horse ridden down), then rides off as from
    // any charge; not again before `rest` s, so he does not wheel to and fro at a rider hanging about the reserve.
    const threat = world.time - (state.lastCharge ?? -Infinity) >= spec.rest && opponent && opponent.mount && docUp(opponent) && !isKnight(world, fighter, opponent) && docApart(docAt(fighter), docAt(opponent)) < spec.meet ? opponent : null;
    const prize = threat ?? (rested ? alphaPrize(world, fighter, picture) : null);
    if (prize) {
      toPhase('charge');
      state.target = prize.id;
      state.charges = (state.charges ?? 0) + 1;
      state.lastCharge = world.time;
      fighter.ride = null;
      fighter.focus = prize.id;
      world.events?.push({ time: world.time, kind: 'podCharge', fighter: fighter.id, target: prize.id, effects: ['charges'] });
    } else {
      rideTo(world, fighter, home, horse.paces?.canter ?? 6, picture.foe);
      return true;
    }
  }
  if (state.phase === 'charge') {
    const target = state.target === null ? null : world.fighters[state.target];
    const close = nearestFoe(world, fighter) < spec.close;
    state.closeSince = close ? state.closeSince ?? world.time : null;
    const through = fighter.ride?.phase === 'past' || fighter.ride?.phase === 'wheel';
    const stuck = state.closeSince !== null && world.time - state.closeSince > spec.stuck;
    if (!target || !docUp(target) || through || stuck || world.time - state.since > spec.longest) {
      toPhase('withdraw');
      state.target = null;
      fighter.ride = null;
    } else {
      ride(world, fighter, target, style, dt, { gunfight });
      return true;
    }
  }
  // Withdrawing: back to the reserve at the gallop (the canter on a blown horse), then re-formed there.
  const apart = docApart([horse.at[0], horse.at[1]], home);
  if (apart < spec.home) {
    toPhase('reserve');
    rideTo(world, fighter, home, horse.paces?.walk ?? 1.5, picture.foe);
    return true;
  }
  const pace = (horse.tire ?? 0) > 0.25 ? horse.paces?.canter ?? 6 : horse.paces?.gallop ?? 10;
  rideTo(world, fighter, home, pace, picture.foe);
  return true;
}

function gammaRide(world, fighter, opponent, style, dt, { ride, gunfight, picture, state }) {
  const spec = DOCTRINE.pods.gamma;
  const target = state.target === null ? null : world.fighters[state.target];
  if (!target || !docUp(target)) return false;
  const horse = fighter.mount;
  const me = [horse.at[0], horse.at[1]];
  const there = docAt(target);
  if (state.phase === 'flank') {
    // Out on the flank he is on (of the enemy's middle, across the way to him), and past his target.
    const across = [-picture.axis[1], picture.axis[0]];
    const side = Math.sign((me[0] - picture.foe[0]) * across[0] + (me[1] - picture.foe[1]) * across[1]) || (fighter.id % 2 ? 1 : -1);
    state.side ??= side;
    const point = [there[0] + across[0] * state.side * spec.wide + picture.axis[0] * spec.deep, there[1] + across[1] * state.side * spec.wide + picture.axis[1] * spec.deep];
    if (docApart(me, there) < spec.strikeFrom || docApart(me, point) < spec.turnIn || world.time - state.since > spec.longest) {
      state.phase = 'strike';
      state.since = world.time;
      fighter.ride = null;
    } else {
      const pace = (horse.tire ?? 0) > 0.4 ? horse.paces?.canter ?? 6 : horse.paces?.gallop ?? 10;
      rideTo(world, fighter, point, pace, there);
      return true;
    }
  }
  ride(world, fighter, target, style, dt, { gunfight });
  return true;
}

/**
 * A man on foot under his pod's doctrine (ai.js decide, where an order would be obeyed): 'obeyed' (his footwork set),
 * 'fight' (fight the man before him where he stands) or null. An epsilon, his one shot gone and in no rank, holds the spot
 * he fired from: fights a man come to him, chases nobody.
 */
const LINE_PODS = new Set(['beta', 'delta', 'deltaShot', 'epsilon']);

export function doctrineMove(world, fighter, opponent) {
  const pod = podNow(world, fighter);
  if (!LINE_PODS.has(pod) || fighter.mount || fighter.slot || !opponent) return null;
  const weapon = fighter.weapon;
  const spent = pod === 'epsilon' && weapon?.spec.firesOnce && weapon.spent;
  const picture = pictureOf(world, fighter);
  const state = (fighter.pod ??= { phase: 'free', since: world.time, target: null });
  if (!spent) {
    // The line: on the move, as he would; halted, on the spot he stood on when it halted.
    if (!picture?.hold) {
      if (state.phase === 'line') {
        state.phase = 'free';
        state.spot = null;
      }
      // Going on: further than `halt` from his man, he walks on the way to the enemy with the rest (a shooter too, who would
      // otherwise keep his distance and drag the line back); nearer, he fights as he would.
      if (!DOCTRINE.line.hold || !picture?.mid || docApart(docAt(fighter), docAt(opponent)) <= DOCTRINE.line.halt) return null;
      const me = docAt(fighter);
      fighter.goTo = [me[0] + picture.axis[0] * 5, 0, me[1] + picture.axis[1] * 5];
      fighter.move = 1;
      fighter.strafe = 0;
      fighter.running = false;
      return 'obeyed';
    }
    if (state.phase !== 'line') {
      state.phase = 'line';
      state.since = world.time;
      state.spot = docAt(fighter);
    }
  } else {
    if (state.phase !== 'hold') {
      state.phase = 'hold';
      state.since = world.time;
      state.spot = state.spot ?? docAt(fighter);
    }
  }
  const spec = spent ? DOCTRINE.pods.epsilon : DOCTRINE.line;
  if (fighter.clinch || fighter.pin || fighter.pickup) return 'fight';
  const me = docAt(fighter);
  const away = docApart(me, state.spot);
  // A loaded shooter shoots from his spot (the gunfight's own), so long as it does not walk him off it.
  if (!spent && weapon?.held && weapon.spec.ranged && !weapon.spent && away < spec.leash) return 'fight';
  const reach = (fighter.weapon?.spec.length ?? 1) + (opponent.weapon?.held ? opponent.weapon.spec.length ?? 1 : 1);
  if (opponent.state === 'up' && docApart(me, docAt(opponent)) < reach + spec.engage && away < spec.leash) return 'fight';
  // Back to (or standing on) his spot, facing his man.
  fighter.running = false;
  if (away < spec.arrive) {
    fighter.goTo = null;
    fighter.move = 0;
    fighter.strafe = 0;
    return 'obeyed';
  }
  const him = docAt(opponent);
  const line = [him[0] - me[0], him[1] - me[1]];
  const length = Math.hypot(line[0], line[1]) || 1;
  const forward = [line[0] / length, line[1] / length];
  const left = [-forward[1], forward[0]];
  const offset = [state.spot[0] - me[0], state.spot[1] - me[1]];
  const clamp = (value) => Math.max(-1, Math.min(1, value));
  fighter.goTo = null;
  fighter.move = clamp((offset[0] * forward[0] + offset[1] * forward[1]) / spec.steer);
  fighter.strafe = clamp((offset[0] * left[0] + offset[1] * left[1]) / spec.steer);
  return 'obeyed';
}

/** Whether his pod, not his place in the ranks or a wing, decides where he stands (ai.js keepPlace). */
export function doctrineKeepsPlace(world, fighter) {
  const pod = podNow(world, fighter);
  if (!pod || !fighter.pod) return false;
  if (fighter.mount) return pod === 'alpha' || pod === 'gamma' || pod === 'epsilonHorse';
  return (fighter.pod.phase === 'hold' || fighter.pod.phase === 'line') && LINE_PODS.has(pod) && !fighter.slot;
}
