// A pistol carried at the belt (a weapon with `belt`: weapons.js WEAPONS.wheellockPistol), loaded and ready, one to a man whose
// kit or own choice carries one (outfits.js gearTraits `pistol`). Drawn with the hand that has no weapon in it, pointed at a man
// about to close, fired once, and let fall: never reloaded in the fight (`firesOnce`). Then he fights with what is in his other hand.
//
// When (pistolChoice): only at a man heavily armoured (heavyArmour: a plated kit whose bullet protection over the trunk is
// BELT_PISTOL.trunk or more), coming within BELT_PISTOL.lookFrom m before him; an unarmoured man is met with the weapon alone (the
// ball would do no more than the blade, and the draw costs the moment). Not with a shield on the arm or a second blade in the off
// hand (no hand free), nor by a man whose own weapon shoots. A weapon that reaches past the pistol's range (a pike: its point
// beyond BELT_PISTOL.fireAt from the hand) keeps the enemy out, and the pistol stays in the belt until he is inside where its head
// begins (`strikeFrom`: the pike choked or overrun). In the saddle (the reiter's way): with the reins hand, the reins let go for the
// shot, by a rider holding a one-handed weapon or none; a lance or another two-handed or saddle-only weapon in hand, no (the
// lance spent, broken or let fall, the sidearm drawn: then he may).
//
// How (stepPistol): BELT_PISTOL.draw s to have it out and up, longer by `freeHaft` when the off hand must first come off a
// two-handed haft (a pollaxe, a pike: held in the one hand meanwhile); fired when the man is within `fireAt` m (physics/ranged.js
// fire: the ball's flight, the armour by the energy it still has, bulletHit), held up for at most `hold` s waiting for him, then
// put back unfired. Fired, it leaves the hand `letFall` s later (a loose thing on the ground), and a two-handed weapon is taken
// again in `regrip` s. No blow is begun meanwhile (physics.js startStrike): that is the price of the shot.

import { P } from '../body.js';
import { vec } from '../pose.js';
import { BELT_PISTOL, WEAPONS } from '../weapons.js';
import { OUTFITS, outfitOf } from '../outfits.js';
import { fire } from './ranged.js';
import { point, toLocal } from '../physics.js';

/** What a man carries at his belt (gear.pistol, outfits.js gearTraits): { kind, left } or undefined. */
export function carriedPistol(gear) {
  const kind = gear?.pistol;
  return WEAPONS[kind]?.belt ? { kind, left: 1 } : undefined;
}

/** Whether a man is heavily armoured: his kit as worn is plated, and holds at least BELT_PISTOL.trunk of a ball over the trunk. */
export function heavyArmour(man) {
  const { kind } = outfitOf(man.body.inputs);
  return Boolean(OUTFITS[kind]?.plated) && (man.body.gear.protection?.bullet?.torso ?? 0) >= BELT_PISTOL.trunk;
}

/** The hand he would draw it with: the off hand of a weapon held, his right if he holds none; null if no hand is free. */
export function pistolHand(fighter) {
  if (fighter.shield || fighter.offWeapon?.held) return null;
  const weapon = fighter.weapon;
  if (weapon?.held && weapon.spec.mounted) return null;
  // In the saddle only beside a one-handed weapon (or none): the reins hand takes it.
  if (fighter.mount && weapon?.held && (weapon.twoHanded || weapon.spec.saddleOnly)) return null;
  return weapon?.held ? weapon.off ?? 'l' : 'r';
}

// The middle of a man's trunk, where the ball is pointed.
function chestOf(man) {
  return vec.lerp(point(man.x, P.pelvis), point(man.x, P.neck), 0.6);
}

function apartOf(a, b) {
  return Math.hypot(b.x[P.pelvis * 3] - a.x[P.pelvis * 3], b.x[P.pelvis * 3 + 2] - a.x[P.pelvis * 3 + 2]);
}

/** Whether he would draw his pistol on `opponent` now (see the head of this file). */
export function pistolChoice(world, fighter, opponent) {
  if (!(fighter.beltPistol?.left > 0) || fighter.pistolling || !opponent || opponent.state !== 'up' || world.time < (fighter.beltPistol.restUntil ?? 0)) return false;
  if (fighter.state !== 'up' || fighter.punch || fighter.clinch || fighter.crawling || fighter.netted || fighter.pain || fighter.throwing || fighter.pickup || fighter.reloading || fighter.finisher || fighter.panicked) return false;
  if (fighter.weapon?.held && fighter.weapon.spec.ranged) return false;
  if (!pistolHand(fighter) || !heavyArmour(opponent)) return false;
  const apart = apartOf(fighter, opponent);
  if (apart < BELT_PISTOL.from || apart > BELT_PISTOL.lookFrom) return false;
  // A long weapon still keeping him out (his point past the pistol's range, he not yet inside where its head begins): no draw.
  const spec = fighter.weapon?.held ? fighter.weapon.spec : null;
  if (spec && spec.length > BELT_PISTOL.fireAt && apart > spec.strikeFrom) return false;
  // Before him (within ~60° of his facing).
  const local = toLocal(fighter, point(opponent.x, P.pelvis));
  return local[0] > 0 && Math.abs(local[2]) < local[0] * 1.8;
}

/** Draw it at `opponent`. Returns whether he did. */
export function startPistol(world, fighter, opponent) {
  const hand = pistolHand(fighter);
  if (!hand) return false;
  const haft = Boolean(fighter.weapon?.held && fighter.weapon.twoHanded);
  fighter.pistolling = { kind: fighter.beltPistol.kind, hand, target: opponent.id, t: 0, ready: BELT_PISTOL.draw + (haft ? BELT_PISTOL.freeHaft : 0), haft, firedAt: null, dropped: false };
  world.events.push({ time: world.time, kind: 'drew', fighter: fighter.id, weapon: fighter.beltPistol.kind, effects: [`draws the ${WEAPONS[fighter.beltPistol.kind].label.toLowerCase()}`] });
  return true;
}

/**
 * The pistol of `kind` in his `hand` fired at `target`'s chest (physics/ranged.js fire takes it as it takes a second gun: not his
 * own weapon). Returns whether the charge was spent (fired, or a flash in the pan); false when a comrade on the line held it.
 */
export function pistolShot(world, fighter, hand, kind, target) {
  const at = chestOf(target);
  const from = point(fighter.x, P[`${hand}Hand`]);
  const pistol = { kind, spec: WEAPONS[kind], held: true, main: hand, off: hand === 'l' ? 'r' : 'l', dir: vec.normalize(vec.sub(at, from)), loaded: true, charges: 1, make: null };
  fire(world, fighter, pistol, at, target.id);
  return !pistol.loaded;
}

// It leaves his hand: a loose thing on the ground (spent), as a weapon let fall does.
function letFall(world, fighter, pistolling) {
  pistolling.dropped = true;
  fighter.beltPistol.left = 0;
  const spec = WEAPONS[pistolling.kind];
  const hand = point(fighter.x, P[`${pistolling.hand}Hand`]);
  world.debris.push({
    id: world.debris.length, kind: 'weapon', weapon: pistolling.kind, owner: fighter.id, x: hand, loaded: false, charges: 0, make: null,
    v: vec.add(point(fighter.v, P[`${pistolling.hand}Hand`]), [0, 0.5, 0]), q: [0, 0, 0, 1], spin: [2, 3, 1], radius: spec.radius * 1.6, axis: [0, 1, 0], half: (spec.length + spec.handle) / 2, resting: false,
  });
  world.events.push({ time: world.time, kind: 'disarmed', fighter: fighter.id, weapon: pistolling.kind, point: hand, effects: [`${spec.label} let fall`] });
}

/** The pistol drawn, each step (see the head of this file). */
export function stepPistol(world, fighter, dt) {
  const pistolling = fighter.pistolling;
  pistolling.t += dt;
  // Down, held, netted: it falls from his hand (unfired, it is lost with him).
  if (fighter.state !== 'up' || fighter.netted || fighter.pain || fighter.crawling || fighter.clinch) {
    if (!pistolling.dropped) letFall(world, fighter, pistolling);
    fighter.pistolling = null;
    return;
  }
  // Which way the pistol in his hand points (its drawing, weaponview.js): down at his side as it comes out, up at the man's chest
  // as it is raised.
  const aimed = world.fighters[pistolling.target];
  const from = point(fighter.x, P[`${pistolling.hand}Hand`]);
  const aim = aimed ? vec.normalize(vec.sub(chestOf(aimed), from)) : [Math.cos(fighter.yaw), 0, -Math.sin(fighter.yaw)];
  const raised = pistolling.dropped ? 0 : Math.min(1, pistolling.t / Math.max(0.05, pistolling.ready));
  pistolling.dir = vec.normalize(vec.lerp([aim[0] * 0.3, -1, aim[2] * 0.3], aim, raised));
  if (pistolling.firedAt === null) {
    if (pistolling.t < pistolling.ready) return;
    const target = world.fighters[pistolling.target];
    const apart = target ? apartOf(fighter, target) : Infinity;
    if (target && target.state === 'up' && apart <= BELT_PISTOL.fireAt) {
      const local = toLocal(fighter, point(target.x, P.pelvis));
      if (local[0] > 0) {
        if (pistolShot(world, fighter, pistolling.hand, pistolling.kind, target)) {
          pistolling.firedAt = pistolling.t;
          fighter.beltPistol.fired = (fighter.beltPistol.fired ?? 0) + 1;
        }
      }
    }
    // Not come on (or gone down) in the time he holds it up: back in the belt, unfired.
    if (pistolling.firedAt === null && (pistolling.t > pistolling.ready + BELT_PISTOL.hold || !target || target.state === 'out')) {
      fighter.pistolling = null;
      fighter.beltPistol.restUntil = world.time + BELT_PISTOL.rest;
    }
    return;
  }
  const since = pistolling.t - pistolling.firedAt;
  if (!pistolling.dropped && since >= BELT_PISTOL.letFall) letFall(world, fighter, pistolling);
  if (since >= BELT_PISTOL.letFall + (pistolling.haft ? BELT_PISTOL.regrip : 0)) fighter.pistolling = null;
}

// The hand's way (× height: forward, up, out to its side): at the hip, then pointed out at the shoulder's height.
const DRAWN_FROM = [0.04, 0.5, 0.14];
const POINTED = [0.36, 0.8, 0.08];

/** The drawing arm: from the belt to pointed out at him, held there for the shot, and down as it is let fall. */
export function pistolPose(fighter, intent) {
  const pistolling = fighter.pistolling;
  const H = fighter.body.heightM;
  const side = pistolling.hand === 'l' ? 1 : -1;
  const up = pistolling.dropped ? 0 : Math.min(1, pistolling.t / Math.max(0.05, pistolling.ready));
  const ease = up * up * (3 - 2 * up);
  const hand = vec.lerp(DRAWN_FROM, POINTED, ease);
  intent[`${pistolling.hand}Hand`] = [hand[0] * H, hand[1] * H, hand[2] * H * side];
  intent.twoHanded = false;
}
