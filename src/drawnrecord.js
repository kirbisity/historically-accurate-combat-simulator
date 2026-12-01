// The drawn record: what the presentation reads of the simulation, as plain data (the user's call, 2026-11-30: the simulation off
// the page's thread, shaped as the native port's split: the simulation in its own thread or jobs, the presentation reading a
// double-buffered snapshot and interpolating). The schema is DRAWN_RECORD below, one place, plain data (exported for the C#
// side: tools/exportdata.js writes data/drawnrecord.json); docs/drawnrecord.md has it with the survey it was made from.
//
// Three parts, by how what they carry changes:
// - The hot record: what moves continuously and is blended between steps, in typed arrays struct-of-arrays, one ArrayBuffer
//   per record, two sections (`before`: the world as its last step found it; `now`: after it), so the page interpolates as
//   main.js draw did with its snapshot: each man's particles and weapons' ways, a far man's last pose (the proxies' own
//   blend), the horses' places and gaits, the debris, arrows and loose helmets; the clock. Filled allocation-free into a
//   record reused frame to frame (a worker's pool of them, handed back and forth).
// - The slow channel: what changes in jumps (a man's state, wounds, what he holds, his fear; a horse's state; the battle's
//   verdict; a new piece of debris), sent only when it changed, as plain data whose references to the world's own objects
//   (a fighter, a horse, a piece of debris, the arena) are tags resolved on the other side to that side's objects.
// - The queues: append-only, each read from a cursor: the world's events (blows, deaths: main.js consumeEvents), the sound
//   log (audio/log.js), and in a later version level mode's UI messages.
//
// Reading: the page's drawing reads the presentation's mirror (simhost.js), a world made from the same setup and kept by the
// record (applyDrawn, applyDrawnSlow), or the record itself through drawnReader; blendDrawn puts the mirror (or the page's own
// world, the flag off) where the clock is between the two sections for one drawing, and puts it back after.

import { PARTICLES } from './body.js';
import { SOUND_RING } from './audio/log.js';

const PARTICLE_FLOATS = PARTICLES.length * 3;

// A weapon's fields that move every step (the hot record's, or the simulation's own working: its tip's track, its strain).
const WEAPON_HOT = ['dir', 'spec', 'saddled', 'spin', 'tip', 'tipPrev', 'tipVelocity', 'strain', 'turnPace', 'draw', 'facing', 'handling'];

// Types: what the page blends is kept in doubles (f64), as the simulation holds it, so the picture blended from the record is the
// one blended from the world's own numbers, bit for bit; what is only shown (a far man's last pose, arrows, helmets) in singles.
// (A port may carry all of it in singles: the blend's error is then under a micrometre at a battle's distances.)

/**
 * The schema. Each list's fields: [name, type, width, what it is]. `slow` lists the discrete fields sent on change, by what they
 * belong to (paths into the object, one level or two: `weapon.held`). Bumped `version` when a field changes meaning.
 */
export const DRAWN_RECORD = {
  version: 1,
  // A section's own header (Float64): its clock and how many of each loose list it holds.
  header: [['time', 'f64', 1, 'world.time (s)'], ['steps', 'f64', 1, 'world.steps'], ['debris', 'f64', 1, 'world.debris.length'], ['arrows', 'f64', 1, 'world.arrows.length'], ['props', 'f64', 1, 'world.props.length']],
  man: [
    ['x', 'f64', PARTICLE_FLOATS, 'fighter.x: the 15 particles (body.js PARTICLES) x, y, z (m)'],
    ['dir', 'f64', 3, 'fighter.weapon.dir: the main weapon\'s way, unit (flag hasDir)'],
    ['offDir', 'f64', 3, 'fighter.offWeapon.dir: the second weapon\'s way, unit (flag hasOffDir)'],
    ['root', 'f64', 2, 'fighter.root: where he stands on the floor (x, z)'],
    ['rootVelocity', 'f32', 2, 'fighter.rootVelocity: how he moves over the floor (m/s; the follow camera, the views\' lean)'],
    ['v', 'f32', PARTICLE_FLOATS, 'fighter.v: the particles\' velocities (m/s; blood thrown, a face\'s effort, a severed head\'s flight)'],
    ['weaponSpin', 'f32', 3, 'fighter.weapon.spin: the weapon\'s turn rate (rad/s; the blade\'s trail)'],
    ['weaponDraw', 'f32', 4, 'fighter.weapon.draw (a bow\'s draw, 0..1) and facing (the way the arrow points); NaN where none'],
    ['yaw', 'f64', 1, 'fighter.yaw: the way he faces (rad)'],
    ['proxyFrom', 'f32', PARTICLE_FLOATS, 'fighter.proxyFrom: a far man\'s pose before his last (physics.js poseProxy; flag hasProxy)'],
    ['proxyDirs', 'f32', 6, 'fighter.proxyDirs: his weapons\' ways then (flags hasProxyDir, hasProxyOffDir)'],
    ['proxyAt', 'f64', 1, 'fighter.proxyAt: the step he was last posed at'],
    ['proxyEvery', 'u8', 1, 'fighter.proxyEvery: his beat (steps)'],
    ['flags', 'u8', 1, 'bits: MAN_FLAGS'],
    ['tier', 'u8', 1, 'fighter.detail, the large battle\'s simulation tier (tableduel.js, physics.js tiers): its index in DETAIL_TIERS (255: none)'],
    ['tierFlags', 'u8', 1, 'bits: TIER_FLAGS (a ghost, posed far, in a table duel, unseen by the man played and the camera)'],
  ],
  horse: [
    ['at', 'f64', 2, 'horse.at: where it stands (x, z)'],
    ['gait', 'f64', 5, 'horse.yaw, stride (0..1, wraps), speed, roll, bank'],
  ],
  debris: [
    ['x', 'f64', 3, 'debris.x: its place (flag 1)'],
    ['q', 'f64', 4, 'debris.q: its turn, a quaternion (flag 2)'],
    ['flags', 'u8', 1, 'bits: 1 has x, 2 has q'],
  ],
  arrow: [
    ['x', 'f32', 3, 'arrow.x: its point'],
    ['v', 'f32', 3, 'arrow.v: its velocity (its way when drawn)'],
  ],
  prop: [
    ['x', 'f32', 3, 'prop.x: a helmet or crest off his head'],
    ['turn', 'f32', 3, 'prop.turn: its tumble'],
  ],
  // Room for the loose lists beyond what the world holds when a record is made (they only grow: a bigger record is made when one
  // outgrows it): enough for a battle's minutes of arrows between remakes.
  room: { debris: 64, arrows: 512, props: 16 },
  // The discrete fields the page reads (docs/drawnrecord.md: the survey of a 102-man battle and a duel, every read made outside the
  // steps), sent when they change. What the page reads that is set up with the man and never changes (his body and kit as built,
  // his corner, the arena) is not here: the mirror has it from the same setup. A man's weapons are sent without their ways (the
  // hot record's) and their grips (by which table they are: a weapon taken up, a grip changed).
  slow: {
    man: [
      // What only shows (the HUD's bars and numbers, sweat and breath, a face's fear), changing a little every step: looked at for
      // a man every few ticks (`every`, staggered over the men), so it costs a few men a tick rather than all of them.
      ...['stamina', 'fear', 'adrenaline', 'bloodLost', 'bleed', 'concussion', 'aiConfidence', 'aiWorth', 'motorScale', 'stats'].map((path) => [path, { every: 4 }]),
      ...['heat', 'cold'].map((path) => [path, { every: 15 }]),
      'state', 'dormant', 'player', 'style', 'fled', 'outFor', 'crawling', 'crawlChosen', 'floored', 'knockdowns',
      'broken', 'severed', 'severedCapsules', 'halves', 'cutParts', 'trauma', 'traumaDue', 'damage', 'damageVersion', 'armourWear',
      'vessels', 'gunshot', 'injuries', 'pain', 'legDamage', 'limp', 'maimShock',
      'panicked', 'rage', 'aiCharge',
      'dazed', 'stagger', 'stun', 'fainted', 'blackout', 'air', 'jump', 'jumpReadyAt', 'committed', 'defence', 'guardHigh',
      'focus', 'nearestFoe', ['hitAt', { every: 4 }], 'blowAt', 'clinch', 'pin', 'finisher', 'netted', 'net', 'burning', 'pickup', 'reloading',
      'rush', 'runMode', 'walking', 'stowed', 'tending', 'throwable', 'throwing', 'shield', 'wornStandard', 'artCharged',
      'mount', 'arrows', 'shieldPose',
      ['punch', { only: ['type', 'zone', 'target', 'landed', 'heavy', 'beaten'] }], ['punch.spec', { identity: true }],
      ['weapon', { skip: WEAPON_HOT }], ['weapon.spec', { identity: true }],
      ['weapon.saddled', { skip: ['spec'] }], ['weapon.saddled.spec', { identity: true }],
      ['offWeapon', { skip: WEAPON_HOT }], ['offWeapon.spec', { identity: true }],
      // (The kit as built, changed only by what the fight takes off him: looked at twice a second.)
      ['body.gear.protection', { every: 30 }], ['body.inputs', { skip: ['look'], every: 30 }],
    ],
    horse: ['state', 'fall', 'rider', 'dead', 'lame', 'sunk', 'wounds', 'bleed', 'bloodLost', ['spec', { identity: true }]],
    world: ['verdict', 'verdictPending', 'collapseSince', 'generals', 'commanders', 'worksState', 'holdFire', 'commands', 'groupCommands', 'armed', 'over', 'detailShare', ['detailLoad', { every: 8 }], ['stepLoad', { every: 8 }],
      // The world's machinery, whole when it changes (none of the surveyed battles had any: carried, not yet tried in the
      // battles that have them, docs/drawnrecord.md).
      'fireBy', 'fireSerial', 'nets', 'thrown', 'flame', 'artillery', 'siegeLadders'],
    debris: ['resting', 'taken', 'stuck', 'wear', 'owner'],
    arrow: ['landed', 'done'],
    prop: ['attached', 'resting', 'owner', 'off', 'worn', 'head'],
  },
  queues: ['events', 'sounds'],
};

/** A man's simulation tier (fighter.detail), by index: what the views and the batches choose his drawing by. */
export const DETAIL_TIERS = ['full', 'coarse', 'proxy', 'unseen', 'low'];
/** The tier's own bits, fighter's fields of the same names (tableduel.js, physics.js proxyEveryOf). */
export const TIER_FLAGS = { ghost: 1, poseFar: 2, tableDuel: 4, unperceived: 8 };
const TIER_FLAG_KEYS = Object.keys(TIER_FLAGS);

/** The man's flag bits. */
export const MAN_FLAGS = { dormant: 1, hasDir: 2, hasOffDir: 4, hasProxy: 8, hasProxyDir: 16, hasProxyOffDir: 32 };

const DRAWN_TYPED = { f32: Float32Array, f64: Float64Array, u8: Uint8Array };
const BYTES = { f32: 4, f64: 8, u8: 1 };
const align = (bytes) => Math.ceil(bytes / 8) * 8;

// The record's layout header (Float64, at the buffer's start): version, men, horses, the loose lists' room.
const LAYOUT_WORDS = 6;

/** A section's typed arrays over `buffer` from `offset`, for these counts; returns [section, next offset]. */
function sectionOver(buffer, offset, counts) {
  const section = { header: new Float64Array(buffer, offset, DRAWN_RECORD.header.length) };
  offset += align(DRAWN_RECORD.header.length * 8);
  const lists = [['man', counts.men], ['horse', counts.horses], ['debris', counts.debris], ['arrow', counts.arrows], ['prop', counts.props]];
  for (const [list, count] of lists) {
    const fields = (section[list] = {});
    for (const [name, type, width] of DRAWN_RECORD[list]) {
      fields[name] = buffer ? new DRAWN_TYPED[type](buffer, offset, count * width) : null;
      offset += align(count * width * BYTES[type]);
    }
  }
  return [section, offset];
}

/** The bytes a record of these counts takes. */
function recordBytes(counts) {
  let offset = align(LAYOUT_WORDS * 8);
  for (let index = 0; index < 2; index += 1) offset = sectionBytes(offset, counts);
  return offset;
}
function sectionBytes(offset, counts) {
  offset += align(DRAWN_RECORD.header.length * 8);
  const lists = [['man', counts.men], ['horse', counts.horses], ['debris', counts.debris], ['arrow', counts.arrows], ['prop', counts.props]];
  for (const [list, count] of lists) for (const [, type, width] of DRAWN_RECORD[list]) offset += align(count * width * BYTES[type]);
  return offset;
}

/** The counts a record for this world is made with: its men and horses, and its loose lists with room to grow. */
function countsFor(world) {
  const room = DRAWN_RECORD.room;
  return {
    men: world.fighters.length,
    horses: world.horses?.length ?? 0,
    debris: world.debris.length + room.debris,
    arrows: (world.arrows?.length ?? 0) + room.arrows,
    props: (world.props?.length ?? 0) + room.props,
  };
}

/** A record's views over its buffer, read from the layout header at its start. */
export function recordFrom(buffer) {
  const layout = new Float64Array(buffer, 0, LAYOUT_WORDS);
  if (layout[0] !== DRAWN_RECORD.version) throw new Error(`drawnrecord: a record of version ${layout[0]}, this build reads ${DRAWN_RECORD.version}`);
  const counts = { men: layout[1], horses: layout[2], debris: layout[3], arrows: layout[4], props: layout[5] };
  let offset = align(LAYOUT_WORDS * 8);
  const [before, next] = sectionOver(buffer, offset, counts);
  offset = next;
  const [now] = sectionOver(buffer, offset, counts);
  return { buffer, counts, before, now };
}

/**
 * A record for this world: over `buffer` if one is given and it fits (a buffer handed back to be filled again; null if it does
 * not fit), else a new one.
 */
export function createDrawnRecord(world, buffer = null) {
  const counts = countsFor(world);
  if (buffer) {
    const record = recordFrom(buffer);
    return drawnFits(record, world) ? record : null;
  }
  const made = new ArrayBuffer(recordBytes(counts));
  const layout = new Float64Array(made, 0, LAYOUT_WORDS);
  layout.set([DRAWN_RECORD.version, counts.men, counts.horses, counts.debris, counts.arrows, counts.props]);
  return recordFrom(made);
}

/** Whether the world fits the record (the same men and horses; its loose lists within the record's room). */
export function drawnFits(record, world) {
  const counts = record.counts;
  return counts.men === world.fighters.length && counts.horses === (world.horses?.length ?? 0) && world.debris.length <= counts.debris && (world.arrows?.length ?? 0) <= counts.arrows && (world.props?.length ?? 0) <= counts.props;
}

// ---- Filling (the simulation's side: after a step, nothing allocated) ---------------------------------------------------------------

/** Three numbers of `from` into `to` at `at` (NaN-free: a missing one writes 0). */
function put3(to, at, from) {
  to[at] = from[0];
  to[at + 1] = from[1];
  to[at + 2] = from[2];
}

/** The world's hot state into the record's `before` or `now` section (clamped to the record's room). */
export function fillDrawn(record, which, world) {
  const section = record[which];
  const counts = record.counts;
  const header = section.header;
  header[0] = world.time;
  header[1] = world.steps ?? 0;
  const man = section.man;
  const fighters = world.fighters;
  for (let id = 0; id < counts.men; id += 1) {
    const fighter = fighters[id];
    let flags = fighter.dormant ? MAN_FLAGS.dormant : 0;
    man.x.set(fighter.x, id * PARTICLE_FLOATS);
    const dir = fighter.weapon?.dir;
    if (dir) {
      put3(man.dir, id * 3, dir);
      flags |= MAN_FLAGS.hasDir;
    }
    const offDir = fighter.offWeapon?.dir;
    if (offDir) {
      put3(man.offDir, id * 3, offDir);
      flags |= MAN_FLAGS.hasOffDir;
    }
    man.root[id * 2] = fighter.root[0];
    man.root[id * 2 + 1] = fighter.root[1];
    man.yaw[id] = fighter.yaw;
    man.rootVelocity[id * 2] = fighter.rootVelocity?.[0] ?? 0;
    man.rootVelocity[id * 2 + 1] = fighter.rootVelocity?.[1] ?? 0;
    if (fighter.v) man.v.set(fighter.v, id * PARTICLE_FLOATS);
    const weapon = fighter.weapon;
    put3(man.weaponSpin, id * 3, weapon?.spin ?? ZERO3);
    man.weaponDraw[id * 4] = weapon?.draw ?? NaN;
    put3(man.weaponDraw, id * 4 + 1, weapon?.facing ?? NAN3);
    if (fighter.proxyFrom) {
      man.proxyFrom.set(fighter.proxyFrom, id * PARTICLE_FLOATS);
      flags |= MAN_FLAGS.hasProxy;
      const dirs = fighter.proxyDirs;
      if (dirs?.[0]) {
        put3(man.proxyDirs, id * 6, dirs[0]);
        flags |= MAN_FLAGS.hasProxyDir;
      }
      if (dirs?.[1]) {
        put3(man.proxyDirs, id * 6 + 3, dirs[1]);
        flags |= MAN_FLAGS.hasProxyOffDir;
      }
    }
    const tier = DETAIL_TIERS.indexOf(fighter.detail);
    man.tier[id] = tier < 0 ? 255 : tier;
    let tierFlags = 0;
    for (const key of TIER_FLAG_KEYS) if (fighter[key]) tierFlags |= TIER_FLAGS[key];
    man.tierFlags[id] = tierFlags;
    man.proxyAt[id] = fighter.proxyAt ?? 0;
    man.proxyEvery[id] = fighter.proxyEvery ?? 0;
    man.flags[id] = flags;
  }
  const horses = world.horses ?? [];
  const horse = section.horse;
  for (let index = 0; index < counts.horses; index += 1) {
    const one = horses[index];
    horse.at[index * 2] = one.at[0];
    horse.at[index * 2 + 1] = one.at[1];
    const gait = horse.gait;
    gait[index * 5] = one.yaw;
    gait[index * 5 + 1] = one.stride;
    gait[index * 5 + 2] = one.speed;
    gait[index * 5 + 3] = one.roll;
    gait[index * 5 + 4] = one.bank;
  }
  const debrisCount = Math.min(world.debris.length, counts.debris);
  header[2] = debrisCount;
  const debris = section.debris;
  for (let index = 0; index < debrisCount; index += 1) {
    const piece = world.debris[index];
    let flags = 0;
    if (piece.x) {
      put3(debris.x, index * 3, piece.x);
      flags |= 1;
    }
    if (piece.q) {
      debris.q.set(piece.q, index * 4);
      flags |= 2;
    }
    debris.flags[index] = flags;
  }
  const arrows = world.arrows ?? [];
  const arrowCount = Math.min(arrows.length, counts.arrows);
  header[3] = arrowCount;
  const arrow = section.arrow;
  for (let index = 0; index < arrowCount; index += 1) {
    const one = arrows[index];
    if (one.done) continue;
    put3(arrow.x, index * 3, one.x);
    put3(arrow.v, index * 3, one.v);
  }
  const props = world.props ?? [];
  const propCount = Math.min(props.length, counts.props);
  header[4] = propCount;
  const prop = section.prop;
  for (let index = 0; index < propCount; index += 1) {
    put3(prop.x, index * 3, props[index].x);
    put3(prop.turn, index * 3, props[index].turn ?? ZERO3);
  }
}
const ZERO3 = [0, 0, 0];
const NAN3 = [NaN, NaN, NaN];

// ---- Applying (the presentation's side: the mirror kept by the record) --------------------------------------------------------------

/** Three numbers of the record into an array of the mirror's (made if it has none). */
function take3(target, from, at) {
  const out = target ?? [0, 0, 0];
  out[0] = from[at];
  out[1] = from[at + 1];
  out[2] = from[at + 2];
  return out;
}

/** The record's `now` section put on the mirror world: what moves continuously (the slow channel is applied before it). */
export function applyDrawn(record, world) {
  const section = record.now;
  const header = section.header;
  world.time = header[0];
  world.steps = header[1];
  const man = section.man;
  const fighters = world.fighters;
  for (let id = 0; id < record.counts.men; id += 1) {
    const fighter = fighters[id];
    const flags = man.flags[id];
    const x = fighter.x;
    const base = id * PARTICLE_FLOATS;
    for (let at = 0; at < PARTICLE_FLOATS; at += 1) x[at] = man.x[base + at];
    if (flags & MAN_FLAGS.hasDir && fighter.weapon) fighter.weapon.dir = take3(fighter.weapon.dir, man.dir, id * 3);
    if (flags & MAN_FLAGS.hasOffDir && fighter.offWeapon) fighter.offWeapon.dir = take3(fighter.offWeapon.dir, man.offDir, id * 3);
    fighter.root[0] = man.root[id * 2];
    fighter.root[1] = man.root[id * 2 + 1];
    fighter.yaw = man.yaw[id];
    if (fighter.rootVelocity) {
      fighter.rootVelocity[0] = man.rootVelocity[id * 2];
      fighter.rootVelocity[1] = man.rootVelocity[id * 2 + 1];
    }
    if (fighter.v) for (let at = 0; at < PARTICLE_FLOATS; at += 1) fighter.v[at] = man.v[base + at];
    const weapon = fighter.weapon;
    if (weapon) {
      weapon.spin = take3(weapon.spin, man.weaponSpin, id * 3);
      const draw = man.weaponDraw[id * 4];
      weapon.draw = Number.isNaN(draw) ? undefined : draw;
      weapon.facing = Number.isNaN(man.weaponDraw[id * 4 + 1]) ? undefined : take3(weapon.facing, man.weaponDraw, id * 4 + 1);
    }
    fighter.detail = man.tier[id] === 255 ? undefined : DETAIL_TIERS[man.tier[id]];
    const tierFlags = man.tierFlags[id];
    for (const key of TIER_FLAG_KEYS) if (Boolean(fighter[key]) !== Boolean(tierFlags & TIER_FLAGS[key])) fighter[key] = Boolean(tierFlags & TIER_FLAGS[key]);
    if (flags & MAN_FLAGS.hasProxy) {
      (fighter.proxyFrom ??= new Float32Array(PARTICLE_FLOATS)).set(man.proxyFrom.subarray(base, base + PARTICLE_FLOATS));
      const dirs = (fighter.proxyDirs ??= [null, null]);
      dirs[0] = flags & MAN_FLAGS.hasProxyDir ? take3(dirs[0], man.proxyDirs, id * 6) : null;
      dirs[1] = flags & MAN_FLAGS.hasProxyOffDir ? take3(dirs[1], man.proxyDirs, id * 6 + 3) : null;
      fighter.proxyAt = man.proxyAt[id];
      fighter.proxyEvery = man.proxyEvery[id];
    }
  }
  const horses = world.horses ?? [];
  const horse = section.horse;
  for (let index = 0; index < record.counts.horses; index += 1) {
    const one = horses[index];
    one.at[0] = horse.at[index * 2];
    one.at[1] = horse.at[index * 2 + 1];
    const gait = horse.gait;
    one.yaw = gait[index * 5];
    one.stride = gait[index * 5 + 1];
    one.speed = gait[index * 5 + 2];
    one.roll = gait[index * 5 + 3];
    one.bank = gait[index * 5 + 4];
  }
  const debrisCount = Math.min(header[2], world.debris.length);
  for (let index = 0; index < debrisCount; index += 1) {
    const piece = world.debris[index];
    const flags = section.debris.flags[index];
    if (flags & 1) piece.x = take3(piece.x, section.debris.x, index * 3);
    if (flags & 2) {
      const q = (piece.q ??= [0, 0, 0, 1]);
      for (let at = 0; at < 4; at += 1) q[at] = section.debris.q[index * 4 + at];
    }
  }
  const arrows = world.arrows ?? [];
  const arrowCount = Math.min(header[3], arrows.length);
  for (let index = 0; index < arrowCount; index += 1) {
    const one = arrows[index];
    if (one.done) continue;
    one.x = take3(one.x, section.arrow.x, index * 3);
    one.v = take3(one.v, section.arrow.v, index * 3);
  }
  const props = world.props ?? [];
  const propCount = Math.min(header[4], props.length);
  for (let index = 0; index < propCount; index += 1) {
    props[index].x = take3(props[index].x, section.prop.x, index * 3);
    props[index].turn = take3(props[index].turn, section.prop.turn, index * 3);
  }
}

// ---- Blending for one drawing (both ways: the page's own world, or the mirror) ------------------------------------------------------

const blendMen = [];
const blendHorses = [];
const blendDebris = [];

/** A unit vector `share` of the way from `from` (the record, at `at`) to `to`, into `out`. */
function unitBlendAt(from, at, to, share, out) {
  const x = from[at] + (to[0] - from[at]) * share;
  const y = from[at + 1] + (to[1] - from[at + 1]) * share;
  const z = from[at + 2] + (to[2] - from[at + 2]) * share;
  const length = Math.hypot(x, y, z) || 1;
  out[0] = x / length;
  out[1] = y / length;
  out[2] = z / length;
  return out;
}

/**
 * The world put where the clock is, `share` of the way from the record's `before` to the world as it stands (the last step:
 * the page's own world, or the mirror as applyDrawn left it), for one drawing; returns how to put it back. Each man's own
 * place kept in a buffer of his, reused frame to frame.
 */
export function blendDrawn(record, world, share) {
  if (!record || share <= 0 || share >= 1 || record.counts.men !== world.fighters.length) return NO_RESTORE;
  const before = record.before;
  const man = before.man;
  let men = 0;
  for (let id = 0; id < record.counts.men; id += 1) {
    const fighter = world.fighters[id];
    // (A dormant man of a stage is not drawn and does not move: nothing to blend.)
    if (man.flags[id] & MAN_FLAGS.dormant || fighter.dormant) continue;
    const kept = (blendMen[men] ??= { fighter: null, x: null, dir: null, offDir: null, dirBlend: [0, 0, 0], offBlend: [0, 0, 0] });
    men += 1;
    if (kept.x?.length !== fighter.x.length) kept.x = new fighter.x.constructor(fighter.x.length);
    kept.x.set(fighter.x);
    kept.fighter = fighter;
    kept.dir = fighter.weapon?.dir;
    kept.offDir = fighter.offWeapon?.dir;
    const x = fighter.x;
    const base = id * PARTICLE_FLOATS;
    for (let at = 0; at < PARTICLE_FLOATS; at += 1) x[at] = man.x[base + at] + (kept.x[at] - man.x[base + at]) * share;
    if (kept.dir && man.flags[id] & MAN_FLAGS.hasDir) fighter.weapon.dir = unitBlendAt(man.dir, id * 3, kept.dir, share, kept.dirBlend);
    if (kept.offDir && man.flags[id] & MAN_FLAGS.hasOffDir) fighter.offWeapon.dir = unitBlendAt(man.offDir, id * 3, kept.offDir, share, kept.offBlend);
  }
  const horses = world.horses ?? [];
  let horseCount = 0;
  for (let index = 0; index < record.counts.horses; index += 1) {
    const horse = horses[index];
    const gait = before.horse.gait;
    const kept = (blendHorses[horseCount] ??= { horse: null, at: null, blended: [0, 0], yaw: 0, stride: 0, speed: 0, roll: 0, bank: 0 });
    horseCount += 1;
    Object.assign(kept, { horse, at: horse.at, yaw: horse.yaw, stride: horse.stride, speed: horse.speed, roll: horse.roll, bank: horse.bank });
    const fromX = before.horse.at[index * 2];
    const fromZ = before.horse.at[index * 2 + 1];
    // (A fresh array each time, as main.js blendWorld did: the horse's `at` is replaced, not written into, so code holding the
    // old one keeps the step's place.)
    horse.at = [fromX + (horse.at[0] - fromX) * share, fromZ + (horse.at[1] - fromZ) * share];
    const yaw = gait[index * 5];
    horse.yaw = yaw + Math.atan2(Math.sin(horse.yaw - yaw), Math.cos(horse.yaw - yaw)) * share;
    // The stride wraps round at 1: blended the short way.
    let stride = horse.stride - gait[index * 5 + 1];
    stride -= Math.round(stride);
    horse.stride = (((gait[index * 5 + 1] + stride * share) % 1) + 1) % 1;
    // His pace and his lean into a turn too (they set the gait's reach and the body's tilt the bard hangs from).
    const blendKey = (key, at) => {
      const from = gait[index * 5 + at];
      if (Number.isFinite(from) && Number.isFinite(horse[key])) horse[key] = from + (horse[key] - from) * share;
    };
    blendKey('speed', 2);
    blendKey('roll', 3);
    blendKey('bank', 4);
  }
  const debrisCount = Math.min(before.header[2], world.debris.length);
  let pieces = 0;
  for (let index = 0; index < debrisCount; index += 1) {
    const piece = world.debris[index];
    const flags = before.debris.flags[index];
    if (!(flags & 1) || !piece.x) continue;
    const kept = (blendDebris[pieces] ??= { piece: null, x: null, q: null });
    pieces += 1;
    kept.piece = piece;
    kept.x = piece.x;
    kept.q = piece.q;
    const from = before.debris.x;
    piece.x = [from[index * 3] + (piece.x[0] - from[index * 3]) * share, from[index * 3 + 1] + (piece.x[1] - from[index * 3 + 1]) * share, from[index * 3 + 2] + (piece.x[2] - from[index * 3 + 2]) * share];
    if (flags & 2 && piece.q) {
      const q = before.debris.q;
      const at = index * 4;
      // The short way round: q and -q are the same turn.
      const sign = q[at] * piece.q[0] + q[at + 1] * piece.q[1] + q[at + 2] * piece.q[2] + q[at + 3] * piece.q[3] < 0 ? -1 : 1;
      const blended = [0, 1, 2, 3].map((k) => q[at + k] * sign + (piece.q[k] - q[at + k] * sign) * share);
      const length = Math.hypot(...blended) || 1;
      piece.q = blended.map((value) => value / length);
    }
  }
  return () => {
    for (let index = 0; index < men; index += 1) {
      const kept = blendMen[index];
      kept.fighter.x.set(kept.x);
      if (kept.dir && kept.fighter.weapon) kept.fighter.weapon.dir = kept.dir;
      if (kept.offDir && kept.fighter.offWeapon) kept.fighter.offWeapon.dir = kept.offDir;
    }
    for (let index = 0; index < horseCount; index += 1) {
      const kept = blendHorses[index];
      Object.assign(kept.horse, { at: kept.at, yaw: kept.yaw, stride: kept.stride, speed: kept.speed, roll: kept.roll, bank: kept.bank });
    }
    for (let index = 0; index < pieces; index += 1) {
      const kept = blendDebris[index];
      kept.piece.x = kept.x;
      kept.piece.q = kept.q;
    }
  };
}
const NO_RESTORE = () => {};

// ---- The reader: the record read directly (views moved off the fighter objects) ----------------------------------------------------

/**
 * A reader over a record and the share of the way between its sections the clock is: what a view reads instead of a fighter's
 * own fields. `men()`, `dormant(id)`, `particle(id, p, out)` (body.js P: a particle where the clock is), `root(id, out)`,
 * `yaw(id)`, `time()`. With no record yet (a world not stepped), it reads the world `live` as it stands.
 */
export function drawnReader() {
  const reader = {
    record: null, share: 1, live: null,
    set(record, share, live = null) {
      reader.record = record;
      reader.share = record && share > 0 && share < 1 ? share : 1;
      reader.live = live;
      return reader;
    },
    men: () => reader.record?.counts.men ?? reader.live?.fighters.length ?? 0,
    dormant: (id) => Boolean(reader.record ? reader.record.now.man.flags[id] & MAN_FLAGS.dormant : reader.live.fighters[id].dormant),
    /** Particle `p` of man `id` (body.js P) where the clock is, into `out` (x, y, z). */
    particle(id, p, out) {
      if (!reader.record) {
        const x = reader.live.fighters[id].x;
        out[0] = x[p * 3];
        out[1] = x[p * 3 + 1];
        out[2] = x[p * 3 + 2];
        return out;
      }
      const at = id * PARTICLE_FLOATS + p * 3;
      const now = reader.record.now.man.x;
      const before = reader.record.before.man.x;
      const share = reader.record.before.man.flags[id] & MAN_FLAGS.dormant ? 1 : reader.share;
      out[0] = before[at] + (now[at] - before[at]) * share;
      out[1] = before[at + 1] + (now[at + 1] - before[at + 1]) * share;
      out[2] = before[at + 2] + (now[at + 2] - before[at + 2]) * share;
      return out;
    },
    root(id, out) {
      const root = reader.record ? reader.record.now.man.root : null;
      out[0] = root ? root[id * 2] : reader.live.fighters[id].root[0];
      out[1] = root ? root[id * 2 + 1] : reader.live.fighters[id].root[1];
      return out;
    },
    yaw: (id) => (reader.record ? reader.record.now.man.yaw[id] : reader.live.fighters[id].yaw),
    time: () => (reader.record ? reader.record.now.header[0] : reader.live.time),
  };
  return reader;
}

// ---- The slow channel: discrete changes, sent when they change ----------------------------------------------------------------------

// A value's references to the world's own objects, as tags: a fighter { $f: id }, a horse { $h: index }, a piece of debris
// { $d: index }, an arrow { $a: index }, the arena { $arena: 1 }, the world { $world: 1 }; a Set { $set: [...] }, a Map
// { $map: [[k, v]...] }; a function is left out (code, not data: the other side's own object keeps its own).
const MOST_DEPTH = 8;

/** The world's objects that are referred to, not copied: object to tag. Rebuilt when the loose lists grow (refsFor). */
function refsFor(world, refs = { map: new Map(), debris: 0, arrows: 0 }) {
  const map = refs.map;
  if (!map.size) {
    world.fighters.forEach((fighter, id) => map.set(fighter, { $f: id }));
    (world.horses ?? []).forEach((horse, index) => map.set(horse, { $h: index }));
    if (world.arena) map.set(world.arena, { $arena: 1 });
    map.set(world, { $world: 1 });
  }
  for (; refs.debris < world.debris.length; refs.debris += 1) map.set(world.debris[refs.debris], { $d: refs.debris });
  const arrows = world.arrows ?? [];
  for (; refs.arrows < arrows.length; refs.arrows += 1) map.set(arrows[refs.arrows], { $a: refs.arrows });
  return refs;
}

/** A value as plain data, its references to the world's objects as tags (`refs`: refsFor, or made from `world`). */
export function encodeDrawn(value, world, refs = null, depth = 0, seen = null) {
  if (value === null || value === undefined || typeof value !== 'object') return typeof value === 'function' ? undefined : value;
  refs ??= refsFor(world);
  const tag = depth > 0 || !refs.top ? refs.map.get(value) : null;
  if (tag) return tag;
  if (ArrayBuffer.isView(value)) return value.slice();
  if (depth > MOST_DEPTH) return null;
  seen ??= new Set();
  if (seen.has(value)) return null;
  seen.add(value);
  let out;
  if (Array.isArray(value)) out = value.map((item) => encodeDrawn(item, world, refs, depth + 1, seen));
  else if (value instanceof Set) out = { $set: [...value].map((item) => encodeDrawn(item, world, refs, depth + 1, seen)) };
  else if (value instanceof Map) out = { $map: [...value].map(([key, item]) => [encodeDrawn(key, world, refs, depth + 1, seen), encodeDrawn(item, world, refs, depth + 1, seen)]) };
  else {
    out = {};
    for (const key of Object.keys(value)) {
      const item = value[key];
      if (typeof item === 'function') continue;
      out[key] = encodeDrawn(item, world, refs, depth + 1, seen);
    }
  }
  seen.delete(value);
  return out;
}

/** Plain data back into values, its tags resolved to this side's world's objects. */
export function decodeDrawn(value, world) {
  if (value === null || value === undefined || typeof value !== 'object' || ArrayBuffer.isView(value)) return value;
  if (Array.isArray(value)) return value.map((item) => decodeDrawn(item, world));
  if ('$f' in value) return world.fighters[value.$f];
  if ('$h' in value) return world.horses?.[value.$h];
  if ('$d' in value) return world.debris[value.$d];
  if ('$a' in value) return world.arrows?.[value.$a];
  if ('$arena' in value) return world.arena;
  if ('$world' in value) return world;
  if ('$set' in value) return new Set(value.$set.map((item) => decodeDrawn(item, world)));
  if ('$map' in value) return new Map(value.$map.map(([key, item]) => [decodeDrawn(key, world), decodeDrawn(item, world)]));
  const out = {};
  for (const key of Object.keys(value)) out[key] = decodeDrawn(value[key], world);
  return out;
}

// A value's fingerprint, to tell whether it changed since it was last sent without encoding it: a number for a number, a string
// or a boolean as itself, an object hashed (FNV-1a over its numbers' bits, its strings and its keys; a reference to the world's
// objects by its tag).
const drawnHashBits = new Float64Array(1);
const drawnHashWords = new Uint32Array(drawnHashBits.buffer);
const drawnMix = (hash, number) => Math.imul(hash ^ (number >>> 0), 16777619) >>> 0;
function hashInto(value, hash, refs, depth) {
  if (value === null) return drawnMix(hash, 1);
  if (value === undefined) return drawnMix(hash, 2);
  const type = typeof value;
  if (type === 'number') {
    drawnHashBits[0] = value;
    return drawnMix(drawnMix(hash, drawnHashWords[0]), drawnHashWords[1]);
  }
  if (type === 'boolean') return drawnMix(hash, value ? 3 : 4);
  if (type === 'string') {
    for (let index = 0; index < value.length; index += 1) hash = drawnMix(hash, value.charCodeAt(index));
    return drawnMix(hash, 5);
  }
  if (type !== 'object') return hash;
  if (depth > 0) {
    const tag = refs.map.get(value);
    if (tag) {
      for (const key in tag) hash = drawnMix(drawnMix(hash, key.charCodeAt(1)), tag[key]);
      return hash;
    }
  }
  if (depth > MOST_DEPTH) return hash;
  if (ArrayBuffer.isView(value) || Array.isArray(value)) {
    hash = drawnMix(hash, value.length + 7);
    for (let index = 0; index < value.length; index += 1) hash = hashInto(value[index], hash, refs, depth + 1);
    return hash;
  }
  if (value instanceof Set || value instanceof Map) {
    hash = drawnMix(hash, value.size + 11);
    for (const item of value) hash = hashInto(item, hash, refs, depth + 1);
    return hash;
  }
  // (An object's values in its keys' order, and how many: its keys' names are its shape, which a change of value keeps.)
  let count = 0;
  for (const key in value) {
    const item = value[key];
    if (typeof item === 'function') continue;
    hash = hashInto(item, hash, refs, depth + 1);
    count += 1;
  }
  return drawnMix(hash, count + 13);
}
function fingerprint(value, refs) {
  if (value === null || value === undefined || typeof value !== 'object') return value;
  const tag = refs.map.get(value);
  if (tag) return JSON.stringify(tag);
  return `#${hashInto(value, 2166136261, refs, 0)}`;
}

/** A dotted path's value (`weapon.held`), or undefined where a link is missing. */
function pathValue(object, parts) {
  let at = object;
  for (const part of parts) {
    if (at === null || at === undefined) return undefined;
    at = at[part];
  }
  return at;
}

/**
 * The slow lists as entries: { path, parts, skip (keys of its value left out: the hot record's, or another entry's), only (the
 * keys of its value kept, the rest left out), identity (compared by which object it is, not by what it holds: a weapon's grip, a
 * table shared by many), every (looked at every so many ticks for an object, staggered by its place in its list) }. A list's item
 * is a path, or [path, { skip, only, identity, every }].
 */
const SLOW = {};
for (const [list, items] of Object.entries(DRAWN_RECORD.slow)) {
  SLOW[list] = items.map((item) => {
    const [path, { skip = [], identity = false, only = null, every = 1 } = {}] = Array.isArray(item) ? item : [item];
    return { path, parts: path.split('.'), skip: new Set(skip), identity, only, every };
  });
}

// Each object's own number, for the entries compared by identity.
const identities = new WeakMap();
let nextIdentity = 1;
function identityOf(value) {
  if (value === null || typeof value !== 'object') return value;
  let id = identities.get(value);
  if (!id) identities.set(value, (id = nextIdentity++));
  return `@${id}`;
}

/** A value with an entry's skipped keys left out, or only its kept ones (a shallow copy), or the value itself. */
function trimmed(value, entry) {
  if ((!entry.skip.size && !entry.only) || !plain(value) || Array.isArray(value)) return value;
  const out = {};
  if (entry.only) {
    for (const key of entry.only) if (key in value) out[key] = value[key];
    return out;
  }
  for (const key of Object.keys(value)) if (!entry.skip.has(key)) out[key] = value[key];
  return out;
}

/** The simulation side's memory of what it last sent: each field's fingerprint, by object. */
export function createSlowTracker(world) {
  return { refs: refsFor(world), last: new Map(), sent: { debris: 0, arrows: 0, props: 0 }, ticks: 0 };
}

/** One object's slow fields that changed since last sent ({ path: value } encoded), or null. */
function changesOf(tracker, object, list, world, place = 0) {
  const entries = SLOW[list];
  let last = tracker.last.get(object);
  if (!last) tracker.last.set(object, (last = new Array(entries.length).fill(NEVER)));
  let out = null;
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    if (entry.every > 1 && last[index] !== NEVER && (tracker.ticks + place) % entry.every !== 0) continue;
    const value = pathValue(object, entry.parts);
    const print = entry.identity ? identityOf(value) : entry.only ? fingerprint(trimmed(value, entry), tracker.refs) : fingerprintSkipping(value, tracker.refs, entry.skip);
    if (Object.is(print, last[index])) continue;
    last[index] = print;
    (out ??= {})[entry.path] = encodeDrawn(trimmed(value, entry), world, tracker.refs, 1);
  }
  return out;
}
const NEVER = Symbol('never sent');

/** A fingerprint of a value with an entry's skipped keys left out (fingerprint). */
function fingerprintSkipping(value, refs, skip) {
  if (!skip.size || value === null || typeof value !== 'object') return fingerprint(value, refs);
  let hash = 2166136261;
  let count = 0;
  for (const key in value) {
    if (skip.has(key) || typeof value[key] === 'function') continue;
    hash = hashInto(value[key], hash, refs, 1);
    count += 1;
  }
  return `#${drawnMix(hash, count + 13)}`;
}

/**
 * What changed in jumps since the last call, as plain data: `men` { id: { path: value } }, `horses`, `world`, the loose lists'
 * new items whole (`debris`, `arrows`, `props`: [index, item]) and their old items' changes. The first call sends everything.
 */
export function slowChanges(tracker, world) {
  refsFor(world, tracker.refs);
  tracker.ticks += 1;
  const out = { men: null, horses: null, world: null, debris: null, arrows: null, props: null };
  world.fighters.forEach((fighter, id) => {
    const changes = changesOf(tracker, fighter, 'man', world, id);
    if (changes) (out.men ??= {})[id] = changes;
  });
  (world.horses ?? []).forEach((horse, index) => {
    const changes = changesOf(tracker, horse, 'horse', world);
    if (changes) (out.horses ??= {})[index] = changes;
  });
  out.world = changesOf(tracker, world, 'world', world);
  const lists = [['debris', world.debris, 'debris'], ['arrows', world.arrows ?? [], 'arrow'], ['props', world.props ?? [], 'prop']];
  for (const [key, items, list] of lists) {
    const sent = tracker.sent[key];
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (index >= sent) {
        // New: the whole item (its own references as tags), and its slow fields marked as sent.
        (out[key] ??= []).push([index, encodeDrawn(item, world, { ...tracker.refs, top: true }, 0)]);
        changesOf(tracker, item, list, world);
        continue;
      }
      // (A finished arrow does not change again: not looked at.)
      if (key === 'arrows' && item.done && tracker.last.get(item)?.done) continue;
      const changes = changesOf(tracker, item, list, world);
      if (changes) (out[key] ??= []).push([index, null, changes]);
      if (key === 'arrows' && item.done) tracker.last.get(item).done = true;
    }
    tracker.sent[key] = items.length;
  }
  return out;
}

/** A changed value laid onto the mirror's at `parts`: a plain object or array merged in place (so what holds it keeps it), else set. */
function layOnto(object, parts, value, skip = NO_SKIP, own = NO_OWN) {
  let at = object;
  for (let index = 0; index < parts.length - 1; index += 1) {
    if (at[parts[index]] === null || at[parts[index]] === undefined) at[parts[index]] = {};
    at = at[parts[index]];
  }
  const key = parts[parts.length - 1];
  at[key] = mergeValue(at[key], value, skip, own);
}
const NO_OWN = new Set();
const NO_SKIP = new Set();

/** A value put at `parts` (the links to it made where missing), replacing what was there. */
function setAt(object, parts, value) {
  let at = object;
  for (let index = 0; index < parts.length - 1; index += 1) {
    if (at[parts[index]] === null || at[parts[index]] === undefined) at[parts[index]] = {};
    at = at[parts[index]];
  }
  at[parts[parts.length - 1]] = value;
}
// (Merged keeping every key the mirror's value has: an entry that sends only some of its value's keys.)
const KEEP_ALL = { has: () => true, size: 1 };
const plain = (value) => value !== null && typeof value === 'object' && !ArrayBuffer.isView(value) && !(value instanceof Set) && !(value instanceof Map) && (Object.getPrototypeOf(value) === Object.prototype || Array.isArray(value));
/** `next` (decoded) merged into `held` where both are plain objects or both arrays: `held` kept, its fields made `next`'s. */
function mergeValue(held, next, skip = NO_SKIP, own = NO_OWN) {
  // (One of the world's own objects, a reference (a man's horse, the arena), is put in place, never merged into another.)
  if (own.has(next) || own.has(held)) return next;
  if (!plain(held) || !plain(next) || Array.isArray(held) !== Array.isArray(next)) return next;
  if (Array.isArray(held)) {
    for (let index = 0; index < next.length; index += 1) held[index] = mergeValue(held[index], next[index], NO_SKIP, own);
    held.length = next.length;
    return held;
  }
  for (const key of Object.keys(held)) if (!(key in next) && typeof held[key] !== 'function' && !skip.has(key)) delete held[key];
  for (const key of Object.keys(next)) held[key] = mergeValue(held[key], next[key], NO_SKIP, own);
  return held;
}

/** The slow channel's changes (slowChanges) applied to the mirror world. */
export function applyDrawnSlow(world, slow) {
  if (!slow) return;
  // (The world's own objects: what a reference resolves to.)
  const own = new Set([world, world.arena, ...world.fighters, ...(world.horses ?? []), ...world.debris, ...(world.arrows ?? [])]);
  const lay = (object, changes, list) => {
    for (const entry of SLOW[list]) {
      if (!(entry.path in changes)) continue;
      const value = decodeDrawn(changes[entry.path], world);
      // (An entry compared by identity is a table many share, a weapon's grip: put in its place, never merged into the one the
      // mirror holds, which is the page's own shared table.)
      if (entry.identity) setAt(object, entry.parts, value);
      else layOnto(object, entry.parts, value, entry.only ? KEEP_ALL : entry.skip, own);
    }
  };
  // New loose items first (a man's change may refer to the debris his weapon became).
  const lists = [['debris', world.debris], ['arrows', (world.arrows ??= [])], ['props', (world.props ??= [])]];
  for (const [key, items] of lists) {
    for (const [index, item] of slow[key] ?? []) {
      if (!item) continue;
      // (Placed by index, the references among new items resolved once all are in.)
      items[index] = {};
    }
    for (const [index, item] of slow[key] ?? []) if (item) Object.assign(items[index], decodeDrawn(item, world));
  }
  for (const [id, changes] of Object.entries(slow.men ?? {})) lay(world.fighters[id], changes, 'man');
  for (const [index, changes] of Object.entries(slow.horses ?? {})) lay(world.horses[index], changes, 'horse');
  if (slow.world) lay(world, slow.world, 'world');
  const listOf = { debris: 'debris', arrows: 'arrow', props: 'prop' };
  for (const [key, items] of lists) for (const [index, item, changes] of slow[key] ?? []) if (!item && changes) lay(items[index], changes, listOf[key]);
}

// ---- The queues -------------------------------------------------------------------------------------------------------------------

/** The world's events since the host's cursor, as plain data (the cursor moved on). */
export function newEventsOf(host, world) {
  const events = world.events;
  if (host.eventCursor >= events.length) return null;
  const refs = host.tracker?.refs ?? refsFor(world);
  const out = [];
  for (; host.eventCursor < events.length; host.eventCursor += 1) out.push(encodeDrawn(events[host.eventCursor], world, { ...refs, top: true }, 0));
  return out;
}

/** The world's sound log since the host's cursor (audio/log.js: plain events already). */
export function newSoundsOf(host, world) {
  const count = world.soundsCount ?? 0;
  if (host.soundCursor >= count) return null;
  const out = [];
  for (let index = Math.max(host.soundCursor, count - SOUND_RING); index < count; index += 1) out.push(world.sounds[index % SOUND_RING]);
  host.soundCursor = count;
  return out;
}

/** Events from the worker put on the mirror's queue, where the page's reader (main.js consumeEvents) finds them. */
export function appendDrawnEvents(world, events) {
  if (!events) return;
  for (const event of events) world.events.push(decodeDrawn(event, world));
}

/** Sounds from the worker put in the mirror's sound log, as audio/log.js soundEvent would (the ear reads them from its cursor). */
export function appendDrawnSounds(world, sounds) {
  if (!sounds) return;
  world.sounds ??= new Array(SOUND_RING);
  for (const sound of sounds) {
    const count = world.soundsCount ?? 0;
    world.sounds[count % SOUND_RING] = sound;
    world.soundsCount = count + 1;
  }
}
