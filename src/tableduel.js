// Large battles, phase 3's first cut (KB spec 2026-11-21-large-battles): an exchange nobody perceives, far from the man played
// and from the camera, decided by the table rather than blow by blow. Two men at grips there stand to each other as poses
// (physics.js chooseDetail: 'proxy'), think nothing step by step, and each step one of them may go down: at a rate that ends
// the exchange in about TABLE_DUEL.meanSeconds, the winner drawn by the men's fighting strengths (src/ratings.js: Bradley-Terry,
// fitted to some 25,000 bouts fought in the physics; his odds against a man of strength r are s / (s + r)). The loser is given
// what drops a man in the physics itself, a great vessel opened (physics.js openVessel): he bleeds and collapses as any man.
// The same man all through (his blood, wounds, man, place): the moment either comes into the player's sight or near him or the
// camera, the pair is let go and the physics takes them up from the pose, as it does any man leaving the ranks' poses.
// Off unless on (tableOn). Not drawing: the poses are drawn as every pose is.

import { P } from './body.js';
import { RATINGS } from './ratings.js';
import { outfitOf } from './outfits.js';
import { STYLES } from './moves.js';
import { crowdNear } from './crowdgrid.js';
import { WORLD } from './physics/config.js';

/**
 * The far tiers' cheaper thinking and stepping, with the table (each its own switch, to weigh them apart):
 * `fearMap`: a man not perceived weighs the strength before him against his own round him off the sides' map (fearmap.js; ai.js
 * standingFear). `foeFrom` m: a man not perceived with no enemy in the fight nearer than this (by the map) is far from the fighting:
 * he keeps the man he is going for, looking again only every `focusEvery` s (ai.js chooseFocus), and, on foot with no missile,
 * thinks every `farEvery` s. `markFor` s: a shooter not perceived whose man is fouled shoots on at the clear mark he or his company
 * found last (within that long, the line to it still clear for him), before looking along the lines for another (ai.js clearMark).
 * `poseBeat`: a pose on foot has his timers (bleeding, breath, cooldowns) run on his own beat, for the time since (physics.js
 * stepWorld), not every step.
 * `shotPose`: a man on foot shooting whom the player does not watch close to is not kept in the physics for his shot (physics.js
 * farShot), nor the man he shoots at, unperceived, for being shot at. `unseenEvery` s: how often a man on foot in an exchange the
 * player does not perceive (physics.js 'unseen': stepped at half the rate) thinks, where a man in an exchange he watches thinks
 * every step: 0.05 s is a twentieth of a second, a quarter of the quickest a man answers what he sees (some 0.2 s), and the
 * think is handed the time since his last, as every man on a beat is.
 * `poseFar`: a pose on foot the player does not perceive, ghost or not (a man in the ranks behind the front, a bowman shooting
 * from afar), is worked out on the ghosts' beat (WORLD.tiers.ghostEvery, 10 Hz) and drawn eased between, where a pose he
 * perceives is at WORLD.tiers.proxyEvery (30 Hz): measured, the custom battle of 110 men, working out the poses (their intent,
 * their parts, their timers) was a quarter of the step with the general standing behind his line.
 * `horseFar`: a horse the player does not watch close to (its rider unperceived or past WORLD.tiers.unseen.far of the man
 * played), its rider not in full, steps with the coarse men whatever is near it (physics/mounted.js horseEngaged).
 */
const LEAN = { fearMap: true, foeFrom: 10, focusEvery: 1, farEvery: 0.4, markFor: 0.5, poseBeat: true, shotPose: true, unseenEvery: 0.05, poseFar: true, horseFar: true };

/**
 * `from`: the men in all past which a battle is a large one (largeBattleOf): seventy, what nearly every set battle is drawn up
 * with or under, so those fight as they did; anything bigger (a story chapter's seventy-two to ninety, the set battle before
 * Pyongyang's walls at seventy-three, a side mustered larger, a custom battle) has the tiers.
 * `far` m: how far from the man played and from the camera's eye an exchange must be, besides unperceived (out of the camera's
 * frame or past AI.perceive's `sharp`, 25 m, and not on him): past arm's length and a few strides, out of Hall's public distance. `reach` m: hips apart within which two men at each other are at grips. `meanSeconds`: how long
 * such an exchange lasts on average (fitted, tools/tableduel.js, four seeds, 30 s, men down (red, blue): Sarhu at 600 men 98/16.5 with
 * the table against 112/13.5 in the physics alone, Wokou at 400 men 25/51 against 23/62; 16 s put down 180 of Sarhu's red, 24 s 87).
 * `collapse` s: how soon the loser goes down. `recheck` s: how often a pair looks whether it is still unperceived and far.
 * `shooterEvery` s: how often a man with a missile weapon thinks while eligible and in no exchange (0: as any man unperceived;
 * 0.5 put fewer men down by missile at Wokou, 400 men, four seeds: 18/49 down at 30 s against 23/64.5 at 0 and 23/62 in the physics).
 * `ghostEvery` s: how often a ghost (a man with no missile, eligible, not yet at grips: ai.js) thinks; a rider every step.
 * `inFull`: how many of the men he perceives are kept in full at most (the rest, past `far`, are poses fighting by the table). `keep`:
 * a man in full last think counts as this much nearer, so men at the edge of the count do not come and go.
 * `ghostCheck` steps: how often whether a man may be a ghost is looked at afresh (ghostStill); 0.1 s, a running man's half metre.
 * `near` m: an enemy within this who cannot be a ghost keeps a man out of the ghosts (ghostNow).
 * `sharpness`: the odds' power, s^k / (s^k + r^k): a battle's exchange (the man beside, behind, the line holding) tells for the better man
 * more than a bout alone; fitted as `meanSeconds` is (Sarhu at 600 men, two seeds, 30 s, before a man going down was kept from being put down again: men down (red, blue) at 30 s 105/18.5 at 4,
 * 96/23.5 at 2.5, against 103/13.5 in the physics alone).
 */
export const TABLE_DUEL = { enabled: false, from: 70, far: 12, reach: 2.6, meanSeconds: 18, collapse: 2.5, recheck: 0.5, ghostEvery: 0.5, ghostCheck: 6, shooterEvery: 0, inFull: 60, keep: 0.8, near: 4, sharpness: 4, ...LEAN };

/**
 * Whether the table, and the far tiers' cheaper ways with it, are on in this world: everywhere (TABLE_DUEL.enabled, the tools' and
 * tests' switch), or in a battle big enough to need them (`world.largeBattle`: largeBattleOf).
 */
export const tableOn = (world) => TABLE_DUEL.enabled || Boolean(world.largeBattle);

/**
 * Whether a battle's world is big enough to be fought as a large one: more than TABLE_DUEL `from` men in all. Any battle, a set
 * one, a story chapter's or the player's own (the user's call, 2026-11-30; until then only a custom battle was): what makes
 * the far tiers worth their approximations is how many men there are, not which screen the battle was chosen on. Asked as the
 * world is made (sim.js createSim, a story battle's world: story/runner.js, main.js); a duel, a team fight and a level-mode
 * stage are never asked.
 */
export const largeBattleOf = (world) => world.fighters.length > TABLE_DUEL.from;

/**
 * `far` and `inFull` as the world has them now: shrunk by its `detailShare` (detailload.js: the modelled cost of its steps
 * against its budget; 1, or none set, as TABLE_DUEL has them): `far` by the share, `inFull` by its square (the men in a circle).
 * And `watch` m: how far from the man played an exchange he perceives is still stepped in full (WORLD.tiers.unseen.far, physics.js
 * markSeenExchanges), by the share as `far` is.
 */
export function fullCircle(world) {
  const share = world.detailShare ?? 1;
  return { far: TABLE_DUEL.far * share, inFull: Math.round(TABLE_DUEL.inFull * share * share), watch: WORLD.tiers.unseen.far * share };
}

// Strengths by `style|kind` (a rated character's own), and for a pairing not rated (men of the armies not on the roster, a man
// disarmed or fighting with what he picked up) a fitted guess: log strength as a style's part plus a kit's part, least squares over
// the rated characters (a little drawn to nothing, so a style or kit seen once is not taken wholly at its one man's word).
let strengths = null;
function strengthTables() {
  if (strengths) return strengths;
  const rated = Object.values(RATINGS.characters ?? {}).filter((character) => character.type && character.score > 0)
    .map((character) => [...character.type.split('|'), Math.log(character.score)]);
  const byType = new Map(rated.map(([style, kind, log]) => [`${style}|${kind}`, Math.exp(log)]));
  const centre = rated.reduce((sum, [, , log]) => sum + log, 0) / Math.max(1, rated.length);
  const ofStyle = new Map();
  const ofKind = new Map();
  // (Alternating: each style's part given the kits', then each kit's given the styles'; the ridge, 1, as one man's worth at nothing.)
  const fit = (parts, key, other, otherKey) => {
    const sums = new Map();
    for (const row of rated) {
      const entry = sums.get(row[key]) ?? [0, 0];
      entry[0] += row[2] - centre - (other.get(row[otherKey]) ?? 0);
      entry[1] += 1;
      sums.set(row[key], entry);
    }
    for (const [name, [sum, count]] of sums) parts.set(name, sum / (count + 1));
  };
  for (let round = 0; round < 30; round += 1) {
    fit(ofStyle, 0, ofKind, 1);
    fit(ofKind, 1, ofStyle, 0);
  }
  strengths = { byType, centre, ofStyle, ofKind };
  return strengths;
}

/**
 * A man's fighting strength (Maximus 100): his own kit and style's if rated; else the fitted guess from his style's part and his
 * kit's (strengthTables; a style or kit never rated adds nothing). Worked out again when his style changes (disarmed, taking up a
 * weapon from the ground).
 */
export function fightingStrength(fighter) {
  if (fighter.tableStrength?.style === fighter.style) return fighter.tableStrength.value;
  const { byType, centre, ofStyle, ofKind } = strengthTables();
  const kind = outfitOf(fighter.body.inputs).kind;
  const style = fighter.style;
  const value = byType.get(`${style}|${kind}`) ?? Math.exp(centre + (ofStyle.get(style) ?? 0) + (ofKind.get(kind) ?? 0));
  fighter.tableStrength = { style, value };
  return value;
}

const hips = (fighter) => [fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2]];

/**
 * Where on the floor the fight is watched from ([x, z]), or null with nobody watching: the man played's hips while he is in
 * it; with him out of it, or nobody played, in a large battle (tableOn) with the camera's view handed in, what the camera
 * looks at (`world.view.at`). So a large battle watched, or gone on with after the man played has fallen, keeps its far tiers
 * (the poses, the ghosts, the table) round the place the player is looking at, rather than every man going back to full
 * physics and full thought the moment there is no man to measure from (measured, the custom battle of 110 men watched: 27 ms
 * a step against 11 played). A fallen man played with no camera's view still counts where he lies, as before.
 */
export function watchPlace(world) {
  const man = world.perceiver === undefined || world.perceiver === null ? null : world.fighters[world.perceiver] ?? null;
  if (man && man.state !== 'out' && !man.fled) return hips(man);
  if (tableOn(world) && world.view?.at) return world.view.at;
  return man ? hips(man) : null;
}
const apartFrom = (fighter, [x, z]) => Math.hypot(fighter.x[P.pelvis * 3] - x, fighter.x[P.pelvis * 3 + 2] - z);

/**
 * Whether a man may fight by the table now: on his feet (a rider in a steady saddle), free, unperceived, and far from the man played
 * (or, with none in the fight, from what the camera looks at: watchPlace) and the camera. (A rider at the table or a ghost is a pose carried by his horse, physics.js carryProxyRider; the horse stays in the
 * physics, its weight into the men it meets included: physics/mounted.js rideDown. He still thinks every step, steering it.)
 */
export function tableEligible(world, fighter) {
  if (fighter.mount && (fighter.mount.state !== 'up' || fighter.mount.air)) return false;
  if (fighter.player || fighter.state !== 'up' || !fighter.unperceived || fighter.climbing || fighter.caught || fighter.holding !== undefined) return false;
  if (fighter.clinch || fighter.pin || fighter.finisher || fighter.netted || fighter.crawling || fighter.fled || fighter.dormant || fighter.hidden || fighter.driven) return false;
  const place = watchPlace(world);
  if (!place) return false;
  const { far } = fullCircle(world);
  if (apartFrom(fighter, place) < far) return false;
  if (world.view?.eye && apartFrom(fighter, world.view.eye) < far) return false;
  return true;
}

/** Whether a man may be a ghost or fight by the table at all: eligible (tableEligible), without a missile weapon. */
export function ghostable(world, fighter) {
  return !STYLES[fighter.style]?.ranged && tableEligible(world, fighter);
}

/**
 * Whether a ghostable man may be a ghost now: no enemy within `near` m of him who is not (a man in the physics, a
 * shooter: a pose could neither be struck by him nor strike him). Men at grips go to the table or stay in the physics together.
 */
export function ghostNow(world, fighter) {
  if (!ghostable(world, fighter)) return false;
  const x = fighter.x[P.pelvis * 3];
  const z = fighter.x[P.pelvis * 3 + 2];
  const around = crowdNear(world, [[x, z, TABLE_DUEL.near]]) ?? world.fighters;
  for (const other of around) {
    // (Nor one crawling, nor one at a man on the floor (finisher.js): neither is in an exchange with a man standing.)
    if (other === fighter || other.corner === fighter.corner || other.corner === 'grey' || other.state !== 'up' || other.crawling || other.finisher) continue;
    if (Math.hypot(other.x[P.pelvis * 3] - x, other.x[P.pelvis * 3 + 2] - z) < TABLE_DUEL.near && !ghostable(world, other)) return false;
  }
  return true;
}

/**
 * Whether he is (still) a ghost, each step: ghostNow looked at on his own beat, every TABLE_DUEL `ghostCheck` steps (spread by his
 * id); between, a ghost stays one while he is standing and unperceived, and a man who is not waits for his beat.
 */
export function ghostStill(world, fighter) {
  if (((world.steps ?? 0) + fighter.id) % TABLE_DUEL.ghostCheck === 0) return ghostNow(world, fighter);
  return Boolean(fighter.ghost) && fighter.state === 'up' && fighter.unperceived;
}

/** Let a man go from the table: he thinks and fights in the physics again from where he stands. */
export function leaveTable(fighter) {
  fighter.tableDuel = undefined;
}

/**
 * After a man's think: if he and his man are both eligible and at grips, the pair goes to the table. Before it, for a man at the
 * table: whether he stays (rechecked every TABLE_DUEL.recheck s), and if so, held to his man; `true` if his think is to be skipped.
 */
export function keepTable(world, fighter, dt, { strike }) {
  const duel = fighter.tableDuel;
  if (!duel) return false;
  const foe = world.fighters[duel.foe];
  if (!foe || foe.state !== 'up' || fighter.state !== 'up' || foe.tableStruck || fighter.tableStruck) {
    leaveTable(fighter);
    return false;
  }
  if (world.time >= duel.checkAt) {
    if (!ghostNow(world, fighter) || !ghostNow(world, foe)) {
      leaveTable(fighter);
      return false;
    }
    duel.checkAt = world.time + TABLE_DUEL.recheck;
  }
  // Held to him: standing, facing him, no blow under way (the pose stands in for the exchange).
  fighter.move = 0;
  fighter.running = false;
  fighter.goTo = undefined;
  fighter.focus = foe.id;
  fighter.faceFoe = true;
  // Each step the exchange may end: one of the two goes down.
  if (world.random() < dt / TABLE_DUEL.meanSeconds) {
    const mine = fightingStrength(fighter) ** TABLE_DUEL.sharpness;
    const theirs = fightingStrength(foe) ** TABLE_DUEL.sharpness;
    const [winner, loser] = world.random() < mine / (mine + theirs) ? [fighter, foe] : [foe, fighter];
    strike(loser, TABLE_DUEL.collapse, winner);
    // (Going down: no more exchanges for him at the table, his others let go; a pose still, he falls as any man bleeding out.)
    loser.tableStruck = true;
    // (Counted, for tools/tableduel.js: the men the table put down, by side.)
    (world.tableDowned ??= {})[loser.corner] = (world.tableDowned[loser.corner] ?? 0) + 1;
    leaveTable(fighter);
    if (foe.tableDuel?.foe === fighter.id) leaveTable(foe);
  }
  return true;
}

/** After a man's think: to the table, if he and the man he is on are both eligible and at grips. */
export function joinTable(world, fighter) {
  if (fighter.tableDuel || fighter.focus === undefined) return;
  const foe = world.fighters[fighter.focus];
  if (!foe || fighter.tableStruck || foe.tableStruck || apartFrom(fighter, hips(foe)) > TABLE_DUEL.reach || !ghostNow(world, fighter) || !ghostNow(world, foe)) return;
  fighter.tableDuel = { foe: foe.id, since: world.time, checkAt: world.time + TABLE_DUEL.recheck };
}

/**
 * The men perceived (`perceived(man)`) who stay in full (a Set of ids): every one within `far` of the man played or the camera, and
 * of the rest the nearest to him (a man kept last think counted `keep` as far), up to TABLE_DUEL.inFull in all. The others perceived
 * are let go to the poses and the table: seen across the field, not the men he is among. (Both as fullCircle has them.)
 */
export function keptInFull(world, view, perceived) {
  const { far, inFull } = fullCircle(world);
  const before = world.inFull ?? new Set();
  const close = [];
  const rest = [];
  const eye = view.eye;
  for (const fighter of world.fighters) {
    if (fighter.state === 'out' || fighter.dormant || !perceived(fighter)) continue;
    const fromMan = Math.hypot(fighter.x[P.pelvis * 3] - view.at[0], fighter.x[P.pelvis * 3 + 2] - view.at[1]);
    const fromEye = Math.hypot(fighter.x[P.pelvis * 3] - eye[0], fighter.x[P.pelvis * 3 + 2] - eye[1]);
    const apart = Math.min(fromMan, fromEye);
    if (apart < far || fighter.mount || view.engaged?.has(fighter.id)) close.push(fighter.id);
    else rest.push({ id: fighter.id, score: apart * (before.has(fighter.id) ? TABLE_DUEL.keep : 1) });
  }
  rest.sort((a, b) => a.score - b.score || a.id - b.id);
  const kept = new Set(close);
  for (const { id } of rest) {
    if (kept.size >= inFull) break;
    kept.add(id);
  }
  world.inFull = kept;
  return kept;
}
