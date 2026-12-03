// Set for horse: a spear or pike's butt grounded against a charge. The man drops into a deep lunge, his rear leg straight back,
// the butt set by the rear foot, the shaft run back through his hands to be gripped low, and the point raised to a horse's
// breast (WORLD.mount.setPoint `aim`): the pike's "charge for horse" (de Gheyn, 1607), the spear's set against horse of every
// infantry that stood to cavalry. What it does (one rule, the physics'):
// - A horse that runs onto the point meets the ground through the shaft, not his arms (physics/mounted.js hitHorse `grounded`):
//   the point is stopped as hard as the shaft bears (WORLD.mount.brace `shaft`), so it goes in as deep as the wood can drive it
//   and the horse is checked by its own momentum on it; little of the recoil comes back into his hands.
// - A horse sees a set point before it as the thing it will not run onto (physics/mounted.js hedgeBalk `braced`), still by how
//   thick they stand: a lone set pike is a hazard, a front of them a hedge.
// - His feet hold a shove longer (physics.js groundBrace, `hold`), front-on: a horse's mass on him still puts him down.
// - Its costs: no step, a slow turn, no dodge or guard, only a short jab of his own, and a moment to get into it and out of it.
//
// Who can (WEAPONS `setsForHorse`): the pike, the two-handed war spear (the generic spearman, the Ming and Manchu spear foot,
// the VOC and Ottoman spearmen) and the yari. Who cannot, and why:
// - the one-handed spear with a shield (the hoplomachus's, an arena fighter's): no drill of setting it, the shield arm busy;
// - the lance, the kontos and the heavy spear (`manchuLance`): a horseman's weapons, and he is on a horse;
// - the halberd, the naginata, the guandao, the zhanmadao and the Green Dragon blade: cutting and hooking polearms; the
//   halberdiers stood inside the pike square, not at its edge, and the horse-cutting sabre cut at legs, it was not set;
// - the dangpa (a trident fork for catching blades and launching rockets) and the langxian (the wolf-brush spear, whose
//   branches entangle and screen: Qi Jiguang's spearmen and carts took the charge, not the brush);
// - the pitchfork, the stone-tipped spear, the trident, the tepoztopilli: no cavalry to meet (the stone age and the pre-Conquest
//   Americas had none) or no drill;
// - thrown weapons (javelins, pila) and every gun: a gun with a bayonet stays a gun here (Fire on its button); but the
//   spear-gun (weapons.js spearGun, `firesOnce`), once its one shot is gone, is a short spear and sets as one.

import { MOVES } from '../moves.js';
import { POSE, vec, yawRotate } from '../pose.js';
import { WORLD } from './config.js';

// How far either side of straight ahead (rad) the set point is swung to what comes, on its grounded butt, the hands carrying it.
const BRACE_SWING = 0.4;

/** The weapon as listed (not as its grip now holds it, physics/polegrip.js). */
function listed(weapon) {
  return weapon.gripBase ?? weapon.spec;
}

/** Whether he can set his weapon for horse now: on his feet, not riding, a weapon marked for it in his hands. */
export function canSetForHorse(fighter) {
  const weapon = fighter.weapon;
  // (A gun marked for it, the spear-gun: one loaded once for good (`firesOnce`) only once that charge is spent; one that is
  // reloaded, at any time, the point set between shots.)
  if (!weapon?.held || (weapon.spec.ranged && weapon.spec.firesOnce && !weapon.spent) || !listed(weapon).setsForHorse) return false;
  return fighter.state === 'up' && !fighter.mount && !fighter.crawling && !fighter.netted && !fighter.climbing && !fighter.jump && !fighter.clinch;
}

/** Ask to set the weapon for horse (`on`) or to come out of it. False if he cannot set it. */
export function askBrace(fighter, on) {
  if (on && !canSetForHorse(fighter)) return false;
  if (!on && !fighter.brace) return false;
  fighter.brace ??= { share: 0, want: false, set: false };
  fighter.brace.want = on;
  return true;
}

/** How far into the stance he is (0..1): none, getting in or out, or set. */
export function braceShare(fighter) {
  return fighter.brace?.share ?? 0;
}

/** Whether he means to be set (getting into it, or in it). */
export function braceWanted(fighter) {
  return Boolean(fighter.brace?.want);
}

/**
 * The stance's lines in his own frame (m; x ahead, y up, z to his left): the butt on the ground by the rear foot, the shaft's
 * pointing (raised so the point stands at a horse's breast), the rear (main) hand where it reaches low on the shaft before his
 * hips, the front hand a grip ahead of it, the feet of the lunge, and the grip that puts the rear hand there (`lead`: m of the
 * weapon ahead of the main hand).
 */
export function braceLines(fighter) {
  const H = fighter.body.heightM;
  const L = fighter.body.lengths;
  const spec = listed(fighter.weapon);
  const whole = spec.length + spec.handle;
  const leadFoot = [0.27 * H, L.ankle, 0.07 * H];
  const rearFoot = [-0.4 * H, L.ankle, -0.1 * H];
  const butt = [rearFoot[0] + 0.06 * H, 0.03, rearFoot[2] + 0.05 * H];
  const rise = Math.min(0.8, Math.max(0.25, Math.asin(Math.min(1, (WORLD.mount.setPoint.aim - butt[1]) / whole))));
  // Pointed at what comes (`braceAim`, a world point: the horse's breast, ai.js keepBraces), as far round as the shaft swings on
  // its grounded butt (`swing` rad either side); else straight ahead, the shaft in from the rear foot's side to the line before him.
  const aim = fighter.braceAim ? yawRotate([fighter.braceAim[0] - fighter.root[0], 0, fighter.braceAim[2] - fighter.root[1]], -fighter.yaw) : null;
  const ahead = aim && aim[0] > 0.5 ? Math.max(-BRACE_SWING, Math.min(BRACE_SWING, Math.atan2(aim[2] - butt[2], aim[0] - butt[0]))) : Math.atan2(-butt[2], whole);
  const dir = vec.normalize([Math.cos(rise) * Math.cos(ahead), Math.sin(rise), Math.cos(rise) * Math.sin(ahead)]);
  // The rear hand before his hips, as far back on the shaft as puts it there; a headed weapon's hand stays behind its head.
  const most = whole - (spec.length - spec.strikeFrom) - 0.15;
  const behind = Math.min(most, Math.max(0.3, (0.17 * H - butt[0]) / Math.max(0.2, dir[0])));
  const main = vec.add(butt, vec.scale(dir, behind));
  const off = vec.add(main, vec.scale(dir, spec.spacing ?? 0.5));
  return { butt, dir, main, off, leadFoot, rearFoot, lead: whole - behind };
}

/**
 * Each step: the stance eased in (`into` s) or out (`out` s), the grip slid to it (the weapon's `braceLead`, physics/polegrip.js);
 * all of it gone at once if he can no longer hold it (down, disarmed, mounted, grappled).
 */
export function stepBrace(fighter, dt) {
  const brace = fighter.brace;
  if (!brace) return;
  const weapon = fighter.weapon;
  if (!canSetForHorse(fighter)) {
    if (weapon) weapon.braceLead = undefined;
    fighter.brace = undefined;
    return;
  }
  const spec = WORLD.mount.setPoint;
  brace.share = Math.max(0, Math.min(1, brace.share + (brace.want ? dt / spec.into : -dt / spec.out)));
  brace.set = brace.want && brace.share >= 1 && !fighter.punch;
  weapon.braceLead = brace.want ? braceLines(fighter).lead : undefined;
  if (!brace.want && brace.share === 0) fighter.brace = undefined;
}

/**
 * Whether the stance forbids this: every defence (a dodge, a block, a guard: the point is in the ground and his feet are set),
 * and every move but a short jab (a thrust no deeper than `jab`).
 */
export function braceForbids(fighter, spec, defence = false) {
  if (!fighter.brace) return false;
  if (defence) return true;
  // (A man the AI set against a horse coming on at a pace, ai.js keepBraces `braceCharged`, lets it come onto the point: a jab
  // would lift the point off the ground and, on the horse, wrench the shaft from his hands.)
  if (!fighter.player && fighter.braceCharged) return true;
  return !(spec?.kind === 'strike' && spec.mode === 'thrust' && spec.path === 'blade' && (spec.depth ?? 1) <= WORLD.mount.setPoint.jab);
}

/** His heading's turn this step, braced: `turn` as fast. */
export function braceTurn(fighter, change) {
  const share = braceShare(fighter);
  return share > 0 ? change * (1 - share * (1 - WORLD.mount.setPoint.turn)) : change;
}

/** The thrust the set point lands as (a horse onto it: physics/mounted.js setPointsOnHorses). */
export const SET_POINT_MOVE = { ...MOVES.spearThrust, set: true };

/**
 * The pose (physics.js updateIntent): the stance blended in by how far in he is. The feet of the lunge, the hips dropped and
 * the trunk leaned out over the front knee; the hands low on the shaft, the butt to the ground (unless a jab has them).
 */
export function bracePose(fighter, intent) {
  const share = braceShare(fighter);
  if (share <= 0 || !fighter.weapon?.held) return;
  const s = share * share * (3 - 2 * share);
  const H = fighter.body.heightM;
  const L = fighter.body.lengths;
  const lines = braceLines(fighter);
  const stance = intent.stance ?? {};
  const width = stance.width ?? 1;
  const lerp = (a, b) => a * (1 - s) + b * s;
  intent.lFoot = vec.lerp(intent.lFoot ?? [POSE.leadFoot[0] * H * width, L.ankle, POSE.leadFoot[1] * H * width], lines.leadFoot, s);
  intent.rFoot = vec.lerp(intent.rFoot ?? [POSE.rearFoot[0] * H * width, L.ankle, POSE.rearFoot[1] * H * width], lines.rearFoot, s);
  intent.stance = { ...stance, crouch: lerp(stance.crouch ?? POSE.crouch, 0.19), lean: lerp(stance.lean ?? POSE.forwardLean, 0.5), blade: lerp(stance.blade ?? POSE.bladeAngle, 0.55), guardHeight: lerp(stance.guardHeight ?? 0, 0), weight: lerp(stance.weight ?? 0, 0) };
  intent.shift = lerp(intent.shift ?? 0, 0.05);
  intent.twist = lerp(intent.twist ?? 0, 0);
  intent.dip = lerp(intent.dip ?? 0, 0);
  if (fighter.punch) return;
  const weapon = fighter.weapon;
  const main = `${weapon.main}Hand`;
  const off = `${weapon.off}Hand`;
  if (intent[main]) intent[main] = vec.lerp(intent[main], lines.main, s);
  if (intent[off] && intent.twoHanded) intent[off] = vec.lerp(intent[off], lines.off, s);
  if (intent.bladeDir) intent.bladeDir = vec.normalize(vec.lerp(intent.bladeDir, lines.dir, s));
  intent.weaponReach = null;
}
