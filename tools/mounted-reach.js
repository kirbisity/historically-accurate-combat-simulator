// Blows from the saddle at men on foot, measured: how many a rider lands
// per pass and per minute, with a short weapon (a sabre, a long sword) and a
// long one (a lance). Three ways of riding at the man:
//   ai      the riding AI (riding.js ride) against him, as in any fight;
//   player  the player's own controls, ridden as a player would: the stick
//           at the gallop on a line that takes him past the man on his
//           weapon side, the attack tapped (the fight pad's tap,
//           orders.requests) once he is within the move's reach, on through,
//           wheeled round, again;
//   early   the same, the attack tapped while the man is still `early` m
//           (8) ahead: the blow readied for the pass, the reins kept;
//   assist  the player taps the attack once while the man is far off and
//           lets the assisted charge (control.js chargeOrder) ride him
//           down and make the blow; a new tap when it hands control back.
//           Per tap: whether it landed, the time from the tap to the blow,
//           and how the rider was left (his horse's pace, the man ahead of
//           him or not).
//   melee   the player in a mêlée, not a charge: his horse walked up beside
//           the man (the stick at a walk on a line `side` m off him) and
//           reined in there, the attack tapped every 1.2 s once the man is
//           within 2.5 m of his hips; the stick let go to stand, taken up
//           again to walk on round him if he gets behind. Per tap: whether a
//           blow went, and whether it met him (or his guard); and what the
//           horse did to him (trampled).
//   close    a man close by but out of the blow's reach, the horse standing: the man set `out` m from the rider's hips
//           (2.2 to 6) at a bearing off the horse's head (ahead on the sword side, abreast of it, ahead on the bridle side,
//           behind on the sword side), one tap: the time to the blow that meets him, how far the horse went and how fast
//           (a full charge gallops through and wheels back; a mêlée rider turns and steps in), and how the tap ended.
//   flank    a man pressed against the horse's flank on the sword side (0.5 to 0.8 m from the horse's middle, a little
//           ahead, abreast, a little behind), standing his ground (he thinks: he guards), the horse standing: one tap,
//           whether the blow met him (or his guard) and landed.
//   reach    how far out to the sword side a man standing still is cut at from the standing horse (1 to 2.3 m from the
//           rider's hips): whether the tap's blow is made at once, whether it lands, and its energy (J).
// A bout runs until the man is out or the rider is off his horse (or the time
// is up): per minute is per minute of a rider at a man. A blow "connects"
// when it meets the man or his guard (landed or blocked);
// a blow on his horse does not count (these men have none).
// Usage: node tools/mounted-reach.js [seeds] [seconds] [mode ...] [-- rider ...]
//   modes: ai player early assist melee close flank reach (all eight by default)
//   riders: sabre sword katana lance (all by default); the men on foot: a yari man and a knight on foot (long sword, plate)

import { P, PRESETS } from '../src/body.js';
import { thinkAll } from '../src/ai.js';
import { directFighter, newOrders } from '../src/control.js';
import { MOVES, STYLES, moveRange } from '../src/moves.js';
import { advance, createWorld, placeFighter, point } from '../src/physics.js';
import { vec, yawRotate } from '../src/pose.js';

const args = process.argv.slice(2);
const split = args.indexOf('--');
const [seedsArg = '12', secondsArg = '60', ...modeArgs] = split < 0 ? args : args.slice(0, split);
const riderArgs = split < 0 ? [] : args.slice(split + 1);
const seeds = Number(seedsArg) || 12;
const seconds = Number(secondsArg) || 60;
const FIELD = { halfX: 30, halfZ: 20 };

export const RIDERS = {
  sabre: { label: 'sabre (kheshig, steppe horse)', inputs: { ...PRESETS.saber, style: 'saberShield' }, move: 'gladiusCut' },
  sword: { label: 'long sword (Sir Edric, destrier)', inputs: { ...PRESETS.knight }, move: 'oberhau' },
  katana: { label: 'katana (Takeda Shingen)', inputs: { ...PRESETS.samurai }, move: 'kesagiri' },
  lance: { label: 'lance (Maximilian, destrier)', inputs: { ...PRESETS.maximilian }, move: 'lanceThrust' },
};
export const MEN = {
  yari: { label: 'yari man', inputs: { ...PRESETS.yari } },
  knight: { label: 'knight on foot', inputs: { ...PRESETS.knight } },
};

/** A world of one rider (red, the player in the player's modes) and one man on foot. */
export function riderAndMan(riderKey, manKey, seed) {
  const sides = [
    { inputs: { ...structuredClone(RIDERS[riderKey].inputs), mounted: true }, corner: 'red' },
    { inputs: structuredClone(MEN[manKey].inputs), corner: 'blue' },
  ];
  return createWorld(sides, { seed, arena: FIELD });
}

/**
 * Run a bout a step at a time with `think` until `length` s, or until the man is out or the rider off his horse (what is
 * measured is a rider at a man): the time it ran.
 */
function runWhile(world, length, think) {
  const [rider, man] = world.fighters;
  while (world.time < length - 1e-9 && rider.mount && man.state !== 'out') advance(world, 1 / 60, think);
  return world.time;
}
/** What the bout did to the man on foot: the times he fell, and whether he was killed (out). */
const harm = (world, man) => ({ falls: world.events.filter((event) => event.kind === 'fell' && event.fighter === man.id).length, kills: man.state === 'out' ? 1 : 0 });
/** The energies (J) of the blows that landed on a man (the blade's, the horse's speed in it). */
const energies = (world, attacker) => world.events.filter((event) => event.kind === 'landed' && event.attacker === attacker && Number.isFinite(event.energy)).map((event) => event.energy);
const connects = (world, attacker, since = -Infinity) => world.events.filter((event) => event.time >= since && (event.kind === 'landed' || event.kind === 'blocked') && event.attacker === attacker).length;

/** The riding AI against the man: passes (each time his phase turns to 'past') and blows. */
export function aiBout(riderKey, manKey, seed, length = seconds) {
  const world = riderAndMan(riderKey, manKey, seed);
  const rider = world.fighters[0];
  let passes = 0;
  let phase = null;
  runWhile(world, length, (w, dt) => {
    thinkAll(w, dt);
    const now = rider.mount ? rider.ride?.phase : null;
    if (now === 'past' && phase !== 'past') passes += 1;
    phase = now;
  });
  return { passes, thrown: rider.stats.thrown, connects: connects(world, rider.id), landed: world.events.filter((event) => event.kind === 'landed' && event.attacker === rider.id).length, ...harm(world, world.fighters[1]), energies: energies(world, rider.id), minutes: world.time / 60 };
}

/**
 * The player's controls, ridden as a player would (see the head of the file): the stick and a tap, nothing else.
 * `side` m: how far to the left of the man the line is ridden (his weapon side, the right, towards the man).
 */
export function playerBout(riderKey, manKey, seed, length = seconds, { side = 1.2, early = null } = {}) {
  const world = riderAndMan(riderKey, manKey, seed);
  const [me, man] = world.fighters;
  const orders = newOrders();
  const spec = MOVES[RIDERS[riderKey].move];
  let phase = 'in';
  let tapped = false;
  let passes = 0;
  runWhile(world, length, (w, dt) => {
    thinkAll(w, dt, new Set([me.id]));
    if (me.mount && man.state === 'up') {
      const horse = me.mount;
      const at = point(man.x, P.pelvis);
      const to = [at[0] - horse.at[0], at[2] - horse.at[1]];
      const distance = Math.hypot(to[0], to[1]);
      const forward = yawRotate([1, 0, 0], horse.yaw);
      if (phase === 'in') {
        const left = [-to[1] / distance, to[0] / distance];
        const pass = [at[0] + left[0] * side - horse.at[0], at[2] + left[1] * side - horse.at[1]];
        const length = Math.hypot(pass[0], pass[1]);
        orders.stick = { dir: [pass[0] / length, pass[1] / length], amount: 1 };
        // The tap, once he is near enough for the pad to throw it at the man (control.js padAttack).
        const hips = point(me.x, P.pelvis);
        const reach = moveRange(spec, me.body, me.weapon?.held ? me.weapon.spec : null) + me.body.lengths.headRadius + (spec.step ?? 0) * 0.5 + 0.3;
        if (!tapped && Math.hypot(at[0] - hips[0], at[2] - hips[2]) <= (early ?? reach)) {
          orders.requests.push({ move: RIDERS[riderKey].move, zone: 'head', strength: 'quick', at: w.time });
          tapped = true;
        }
        if (forward[0] * to[0] + forward[2] * to[1] < 0) {
          phase = 'out';
          passes += 1;
        }
      } else if (phase === 'out') {
        orders.stick = { dir: [forward[0], forward[2]], amount: 1 };
        if (distance > 10) phase = 'turn';
      } else {
        orders.stick = { dir: [to[0] / distance, to[1] / distance], amount: 0.7 };
        if ((forward[0] * to[0] + forward[2] * to[1]) / distance > Math.cos(0.4)) {
          phase = 'in';
          tapped = false;
        }
      }
    } else orders.stick = null;
    directFighter(w, me, orders, dt);
  });
  return { passes, thrown: me.stats.thrown, connects: connects(world, me.id), landed: world.events.filter((event) => event.kind === 'landed' && event.attacker === me.id).length, ...harm(world, man), energies: energies(world, me.id), minutes: world.time / 60 };
}

/** The assist: a tap while it is idle (control.js orders.charge), and what came of each. */
export function assistBout(riderKey, manKey, seed, length = seconds) {
  const world = riderAndMan(riderKey, manKey, seed);
  const [me, man] = world.fighters;
  const orders = newOrders();
  const taps = [];
  let current = null;
  const settle = () => {
    if (!current) return;
    const blows = world.events.filter((event) => event.time >= current.at && (event.kind === 'landed' || event.kind === 'blocked') && event.attacker === me.id);
    current.hit = blows.length > 0;
    current.toHit = blows.length ? blows[0].time - current.at : null;
    current.handedBack = world.time;
    const horse = me.mount;
    if (horse) {
      const at = point(man.x, P.pelvis);
      const forward = yawRotate([1, 0, 0], horse.yaw);
      const to = vec.normalize([at[0] - horse.at[0], 0, at[2] - horse.at[1]]);
      current.pace = Math.abs(horse.speed);
      current.facing = vec.dot(forward, to);
    }
    current.manDown = man.state !== 'up';
    current.end = orders.charged?.end ?? null;
    taps.push(current);
    current = null;
  };
  runWhile(world, length, (w, dt) => {
    thinkAll(w, dt, new Set([me.id]));
    const busy = Boolean(orders.charge);
    if (current && !busy && w.time - current.at > 0.5) settle();
    if (!current && !busy && me.mount && man.state === 'up' && !me.punch) {
      orders.requests.push({ move: RIDERS[riderKey].move, zone: 'head', strength: 'quick', at: w.time });
      const at = point(man.x, P.pelvis);
      current = { at: w.time, from: Math.hypot(at[0] - me.mount.at[0], at[2] - me.mount.at[1]) };
    }
    directFighter(w, me, orders, dt);
  });
  if (current) settle();
  return { taps, connects: connects(world, me.id), ...harm(world, man), minutes: world.time / 60 };
}

/** The player in a mêlée (see the head of the file): taps, blows made, blows that met the man, and his tramplings. */
export function meleeBout(riderKey, manKey, seed, length = Math.min(seconds, 20), { side = 1.3 } = {}) {
  const world = riderAndMan(riderKey, manKey, seed);
  const [me, man] = world.fighters;
  const orders = newOrders();
  let taps = 0;
  let nextTap = 0;
  const thrown = me.stats.thrown;
  runWhile(world, length, (w, dt) => {
    thinkAll(w, dt, new Set([me.id]));
    orders.stick = null;
    if (me.mount && man.state === 'up') {
      const horse = me.mount;
      const at = point(man.x, P.pelvis);
      const to = [at[0] - horse.at[0], at[2] - horse.at[1]];
      const distance = Math.hypot(to[0], to[1]);
      const forward = yawRotate([1, 0, 0], horse.yaw);
      // (Walked up on his weapon side, and on round him at a walk once he is behind; reined in beside him.)
      const ahead = (forward[0] * to[0] + forward[2] * to[1]) / Math.max(distance, 1e-6);
      if (distance > 2.2 || ahead < -0.3) {
        const left = [-to[1] / distance, to[0] / distance];
        const pass = [at[0] + left[0] * side - horse.at[0], at[2] + left[1] * side - horse.at[1]];
        const way = Math.hypot(pass[0], pass[1]);
        orders.stick = { dir: [pass[0] / way, pass[1] / way], amount: 0.35 };
      }
      const hips = point(me.x, P.pelvis);
      if (w.time >= nextTap && !me.punch && Math.hypot(at[0] - hips[0], at[2] - hips[2]) < 2.5) {
        orders.requests.push({ move: RIDERS[riderKey].move, zone: 'head', strength: 'quick', at: w.time });
        taps += 1;
        nextTap = w.time + 1.2;
      }
    }
    directFighter(w, me, orders, dt);
  });
  const trampled = world.events.filter((event) => event.kind === 'trampled' && event.fighter === man.id).length;
  return { taps, blows: me.stats.thrown - thrown, connects: connects(world, me.id), landed: world.events.filter((event) => event.kind === 'landed' && event.attacker === me.id).length, trampled, down: man.state !== 'up', ...harm(world, man), energies: energies(world, me.id), minutes: world.time / 60 };
}

/** A world of the rider standing his horse and the man set `out` m from his hips at `bearing` rad off the horse's head (+ to the right, his sword side). */
function placedBeside(riderKey, manKey, seed, out, bearing, fromHorse = false) {
  const world = riderAndMan(riderKey, manKey, seed);
  const [me, man] = world.fighters;
  const horse = me.mount;
  const forward = yawRotate([1, 0, 0], horse.yaw);
  const right = yawRotate([0, 0, -1], horse.yaw);
  const from = fromHorse ? [horse.at[0], 0, horse.at[1]] : point(me.x, P.pelvis);
  const way = vec.add(vec.scale(forward, Math.cos(bearing)), vec.scale(right, Math.sin(bearing)));
  placeFighter(man, from[0] + way[0] * out, from[2] + way[2] * out);
  advance(world, 0.3);
  return world;
}

export const CLOSE = { outs: [2.2, 3, 4, 6], bearings: [0.6, 1.4, -0.7, 2.3] };

/** A man close by, one tap, the horse standing (see the head of the file). */
export function closeBout(riderKey, manKey, seed, out, bearing, length = 8) {
  const world = placedBeside(riderKey, manKey, seed, out, bearing);
  const [me, man] = world.fighters;
  const orders = newOrders();
  const start = [...me.mount.at];
  const begun = world.time;
  orders.requests.push({ move: RIDERS[riderKey].move, zone: 'head', strength: 'quick', at: world.time });
  let fastest = 0;
  let farthest = 0;
  let toHit = null;
  let ridden = 0;
  let last = [...me.mount.at];
  while (world.time < begun + length && me.mount && man.state !== 'out') {
    advance(world, 1 / 60, (w, dt) => {
      thinkAll(w, dt, new Set([me.id]));
      directFighter(w, me, orders, dt);
    });
    if (!me.mount) break;
    fastest = Math.max(fastest, Math.abs(me.mount.speed));
    farthest = Math.max(farthest, Math.hypot(me.mount.at[0] - start[0], me.mount.at[1] - start[1]));
    ridden += Math.hypot(me.mount.at[0] - last[0], me.mount.at[1] - last[1]);
    last = [...me.mount.at];
    if (toHit === null && connects(world, me.id, begun) > 0) toHit = world.time - begun;
    if (toHit !== null && !orders.charge) break;
  }
  return { hit: toHit !== null, toHit, fastest, farthest, ridden, end: orders.charge ? 'running' : orders.charged?.end ?? 'none', landed: world.events.filter((event) => event.kind === 'landed' && event.attacker === me.id).length, ...harm(world, man) };
}

/**
 * How far out beside the horse a tap's blow from the standing horse meets a man standing still (nobody thinks): set
 * `out` m to the sword side of the rider's hips and a little ahead, from 1 m out by 0.1 m. Each: whether it was thrown at
 * once (saddleBlowAt: within the blow's reach, leaning out), whether it landed, and with what energy (J).
 */
export function reachBout(riderKey, manKey, seed, out) {
  const world = placedBeside(riderKey, manKey, seed, Math.hypot(out, 0.3), Math.atan2(out, 0.3));
  const [me, man] = world.fighters;
  const orders = newOrders();
  const thrown = me.stats.thrown;
  orders.requests.push({ move: RIDERS[riderKey].move, zone: 'head', strength: 'quick', at: world.time });
  advance(world, 1 / 60, (w, dt) => directFighter(w, me, orders, dt));
  const blow = me.stats.thrown > thrown && !orders.charge?.reins;
  if (blow) advance(world, 1, (w, dt) => directFighter(w, me, orders, dt));
  const landed = energies(world, me.id);
  return { blow, landed: landed.length > 0, energy: landed[0] ?? NaN };
}

export const FLANK = { outs: [0.5, 0.65, 0.8], aheads: [0.35, 0, -0.25] };

/** A man against the horse's flank on the sword side, `out` m from its middle and `ahead` m forward of it: one tap. */
export function flankBout(riderKey, manKey, seed, out, ahead, length = 1.5) {
  const world = placedBeside(riderKey, manKey, seed, Math.hypot(out, ahead), Math.atan2(out, ahead), true);
  const [me, man] = world.fighters;
  const orders = newOrders();
  const begun = world.time;
  orders.requests.push({ move: RIDERS[riderKey].move, zone: 'head', strength: 'quick', at: world.time });
  const thrown = me.stats.thrown;
  while (world.time < begun + length && me.mount && man.state !== 'out') {
    advance(world, 1 / 60, (w, dt) => {
      thinkAll(w, dt, new Set([me.id]));
      directFighter(w, me, orders, dt);
    });
  }
  const met = world.events.filter((event) => event.time >= begun && (event.kind === 'landed' || event.kind === 'blocked') && event.attacker === me.id);
  return { blow: me.stats.thrown > thrown, hit: met.length > 0, landed: met.some((event) => event.kind === 'landed'), ...harm(world, man) };
}

const fmt = (value, digits = 1) => (Number.isFinite(value) ? value.toFixed(digits) : '-');
const median = (values) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : NaN;
};

const modes = modeArgs.length ? modeArgs : ['ai', 'player', 'early', 'assist', 'melee', 'close', 'flank', 'reach'];
const riders = riderArgs.length ? riderArgs : Object.keys(RIDERS);
if (import.meta.url === `file://${process.argv[1]}`) {
  for (const mode of modes) {
    for (const riderKey of riders) {
      for (const manKey of Object.keys(MEN)) {
        const label = `${mode.padEnd(6)} ${RIDERS[riderKey].label} v ${MEN[manKey].label}`;
        if (mode === 'assist') {
          const all = [];
          let blows = 0;
          let minutes = 0;
          let falls = 0;
          let kills = 0;
          for (let seed = 1; seed <= seeds; seed += 1) {
            const bout = assistBout(riderKey, manKey, seed);
            all.push(...bout.taps);
            blows += bout.connects;
            minutes += bout.minutes;
            falls += bout.falls;
            kills += bout.kills;
          }
          const hits = all.filter((tap) => tap.hit);
          const ends = {};
          for (const tap of all) ends[tap.end ?? 'running'] = (ends[tap.end ?? 'running'] ?? 0) + 1;
          console.log(`${label}: ${all.length} taps, ${hits.length} hit (${fmt((100 * hits.length) / Math.max(1, all.length), 0)} %), tap to blow median ${fmt(median(hits.map((tap) => tap.toHit)), 2)} s (from ${fmt(median(all.map((tap) => tap.from)))} m), tap to reins back median ${fmt(median(all.map((tap) => tap.handedBack - tap.at)))} s, connects per minute ${fmt(blows / minutes)}, falls ${fmt(falls / seeds, 2)} and kills ${fmt(kills / seeds, 2)} a bout`);
          console.log(`         ended: ${Object.entries(ends).map(([end, count]) => `${end} ${count}`).join(', ')}; reins back at a median ${fmt(median(all.map((tap) => tap.pace)))} m/s, facing him (within 45°) ${all.filter((tap) => tap.facing > Math.cos(Math.PI / 4)).length} of ${all.length}`);
          continue;
        }
        if (mode === 'close') {
          for (const out of CLOSE.outs) {
            const all = [];
            for (const bearing of CLOSE.bearings) for (let seed = 1; seed <= seeds; seed += 1) all.push(closeBout(riderKey, manKey, seed, out, bearing));
            const hits = all.filter((bout) => bout.hit);
            const ends = {};
            for (const bout of all) ends[bout.end] = (ends[bout.end] ?? 0) + 1;
            console.log(`${label} at ${out} m: ${hits.length} of ${all.length} met him, tap to blow median ${fmt(median(hits.map((bout) => bout.toHit)), 2)} s, horse ridden median ${fmt(median(all.map((bout) => bout.ridden)))} m (top ${fmt(median(all.map((bout) => bout.fastest)))} m/s), falls ${all.reduce((sum, bout) => sum + bout.falls, 0)}, kills ${all.reduce((sum, bout) => sum + bout.kills, 0)}; ended ${Object.entries(ends).map(([end, count]) => `${end} ${count}`).join(', ')}`);
          }
          continue;
        }
        if (mode === 'reach') {
          const rows = [];
          for (let out = 1; out <= 2.3 + 1e-9; out += 0.1) {
            const all = [];
            for (let seed = 1; seed <= seeds; seed += 1) all.push(reachBout(riderKey, manKey, seed, out));
            rows.push(`${out.toFixed(1)} m ${all.filter((bout) => bout.blow).length}/${all.filter((bout) => bout.landed).length}/${fmt(median(all.map((bout) => bout.energy)), 0)} J`);
          }
          console.log(`${label} (out: blows at once/landed/median energy): ${rows.join(', ')}`);
          continue;
        }
        if (mode === 'flank') {
          for (const out of FLANK.outs) {
            const all = [];
            for (const ahead of FLANK.aheads) for (let seed = 1; seed <= seeds; seed += 1) all.push(flankBout(riderKey, manKey, seed, out, ahead));
            console.log(`${label} at ${out} m from the horse's middle: ${all.filter((bout) => bout.blow).length} blows of ${all.length} taps, ${all.filter((bout) => bout.hit).length} met him (${all.filter((bout) => bout.landed).length} landed), falls ${all.reduce((sum, bout) => sum + bout.falls, 0)}, kills ${all.reduce((sum, bout) => sum + bout.kills, 0)}`);
          }
          continue;
        }
        if (mode === 'melee') {
          const tally = { taps: 0, blows: 0, connects: 0, landed: 0, trampled: 0, down: 0, falls: 0, kills: 0, minutes: 0 };
          const joules = [];
          for (let seed = 1; seed <= seeds; seed += 1) {
            const bout = meleeBout(riderKey, manKey, seed);
            for (const key of Object.keys(tally)) tally[key] += Number(bout[key]);
            joules.push(...bout.energies);
          }
          console.log(`${label}: ${tally.taps} taps, ${tally.blows} blows (${fmt((100 * tally.blows) / Math.max(1, tally.taps), 0)} % of taps), ${tally.connects} connect (${tally.landed} landed: ${fmt((100 * tally.connects) / Math.max(1, tally.blows), 0)} % of blows), ${fmt(tally.connects / tally.minutes)} per minute; trampled ${tally.trampled}; the man down in ${tally.down} of ${seeds}; falls ${fmt(tally.falls / seeds, 2)} and kills ${fmt(tally.kills / seeds, 2)} a bout; landed blows' energy median ${fmt(median(joules), 0)} J`);
          continue;
        }
        const tally = { passes: 0, thrown: 0, connects: 0, landed: 0, falls: 0, kills: 0, minutes: 0 };
        const joules = [];
        for (let seed = 1; seed <= seeds; seed += 1) {
          const bout = mode === 'ai' ? aiBout(riderKey, manKey, seed) : playerBout(riderKey, manKey, seed, seconds, { early: mode === 'early' ? 8 : null });
          for (const key of Object.keys(tally)) tally[key] += bout[key];
          joules.push(...bout.energies);
        }
        console.log(`${label}: ${tally.passes} passes, ${tally.thrown} blows, ${tally.connects} connect (${tally.landed} landed): ${fmt(tally.connects / Math.max(1, tally.passes), 2)} per pass, ${fmt(tally.connects / tally.minutes)} per minute, ${fmt((100 * tally.connects) / Math.max(1, tally.thrown), 0)} % of blows; falls ${fmt(tally.falls / seeds, 2)} and kills ${fmt(tally.kills / seeds, 2)} a bout; landed blows' energy median ${fmt(median(joules), 0)} J`);
      }
    }
  }
}
