// Body crashes and the bones they break, measured: a horse (its rider on it, no blow struck) at the walk, trot, canter
// and gallop into a man standing (bare, in lamellar, in plate), a man running into a man, and a horse walking over a
// man lying in its path. For each: the closing speed, the peak force on the part struck (through his armour), what
// broke (ribs, limbs) and who went down.
// Usage: node tools/bodycrash.js [seeds] [section ...]   sections: horse run tread

import { PRESETS, P } from '../src/body.js';
import { advance, createWorld, placeFighter, point } from '../src/physics.js';

const [seedsArg = '5', ...named] = process.argv.slice(2);
const seeds = Number(seedsArg);
const sections = named.length ? named : ['horse', 'run', 'tread'];
const FIELD = { halfX: 40, halfZ: 20 };
const fmt = (value, digits = 1) => (Number.isFinite(value) ? value.toFixed(digits) : '-');
const median = (values) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : NaN;
};

/** What a crash left on a man: his breaks (ribs, limbs, face) and the crash events on him. */
function toll(world, man) {
  const crashes = world.events.filter((event) => event.kind === 'crash' && event.defender === man.id);
  const breaks = [...man.broken].map((joint) => joint.replace(/^[lr](?=[A-Z])/, ''));
  for (const injury of man.injuries) if (['rib', 'face', 'pelvis'].includes(injury.kind)) breaks.push(injury.kind);
  const force = Math.max(0, ...crashes.map((event) => event.force * (event.harm ?? 1)));
  return { breaks, force, down: man.state !== 'up', parts: [...new Set(crashes.map((event) => event.target.replace(/^[lr](?=[A-Z])/, '')))] };
}

function summary(label, rows) {
  const counts = {};
  for (const row of rows) for (const one of new Set(row.breaks)) counts[one] = (counts[one] ?? 0) + 1;
  const broke = Object.entries(counts).map(([name, count]) => `${name} ${count}`).join(', ') || 'none';
  const parts = [...new Set(rows.flatMap((row) => row.parts))].join('/');
  console.log(`${label.padEnd(40)} closing ${fmt(median(rows.map((row) => row.closing))).padStart(5)}  peak ${fmt(median(rows.map((row) => row.force)) / 1000).padStart(5)} kN  down ${rows.filter((row) => row.down).length}/${rows.length}  parts ${parts.padEnd(24)} broke: ${broke}`);
}

const rider = (key) => ({ ...structuredClone(PRESETS[key]), mounted: true });
const foot = (key) => ({ ...structuredClone(PRESETS[key]), style: 'unskilled' });

/** A horse ridden straight at `pace` into a man standing 30 m off. */
function horseInto(riderKey, footKey, pace, seed) {
  const world = createWorld([{ inputs: rider(riderKey), corner: 'red' }, { inputs: foot(footKey), corner: 'blue' }], { seed, arena: FIELD, formation: {} });
  const [horse] = world.horses;
  const man = world.fighters[1];
  placeFighter(world.fighters[0], -30, 0);
  horse.at = [-30, 0];
  horse.yaw = 0;
  placeFighter(man, 0, 0);
  const speed = horse.paces[pace];
  let closing = NaN;
  let after = 0;
  for (let t = 0; t < 16; t += 1 / 60) {
    horse.goal = { heading: 0, speed };
    horse.goalAt = world.time + 1;
    world.fighters[0].cooldown = 1;
    advance(world, 1 / 60, () => { man.move = 0; });
    if (!Number.isFinite(closing)) {
      const hit = world.events.find((event) => event.kind === 'trampled' && event.fighter === man.id);
      if (hit) closing = hit.speed;
    } else if ((after += 1 / 60) > 2) break;
  }
  return { closing, ...toll(world, man) };
}

/** A man running from 5 m into another standing (or, `both`, running at each other from 10 m). */
function runInto(runnerKey, targetKey, seed, both = false) {
  const world = createWorld([PRESETS[runnerKey], foot(targetKey)], { seed });
  const [runner, target] = world.fighters;
  placeFighter(runner, -5);
  placeFighter(target, both ? 5 : 0);
  advance(world, 0.3);
  for (let frame = 0; frame < 180; frame += 1) {
    runner.move = 1;
    runner.running = true;
    target.move = both ? 1 : 0;
    target.running = both;
    advance(world, 1 / 60);
  }
  const [onTarget, onRunner] = [toll(world, target), toll(world, runner)];
  const closing = Math.max(0, ...world.events.filter((event) => event.kind === 'crash').map((event) => event.speed));
  return { closing, ...onTarget, down: onTarget.down || onRunner.down, breaks: [...onTarget.breaks.map((b) => `target ${b}`), ...onRunner.breaks.map((b) => `runner ${b}`)] };
}

/** A horse at `speed` m/s over a man lying in its path (along it, or `across` it at `offset` m along his body). */
function treadOver(riderKey, footKey, speed, seed, across = false, offset = 0) {
  const world = createWorld([{ inputs: rider(riderKey), corner: 'red' }, { inputs: foot(footKey), corner: 'blue' }], { seed, arena: FIELD, formation: {} });
  const [horse] = world.horses;
  const man = world.fighters[1];
  world.fighters[0].cooldown = 1;
  man.state = 'down';
  man.downTimer = 30;
  placeFighter(man, -6, 0);
  advance(world, 0.1);
  if (across) {
    // (Lying along x after his fall: the horse comes down z over him, `offset` m along him from his hips.)
    const hips = point(man.x, P.pelvis);
    const head = point(man.x, P.head);
    const along = Math.sign(head[0] - hips[0]) || 1;
    horse.at = [hips[0] + along * offset, 9];
    horse.yaw = Math.PI / 2;
    placeFighter(world.fighters[0], horse.at[0], horse.at[1]);
    world.fighters[0].yaw = horse.yaw;
  }
  for (let t = 0; t < 7; t += 1 / 60) {
    horse.goal = { heading: across ? Math.PI / 2 : 0, speed };
    horse.goalAt = world.time + 1;
    advance(world, 1 / 60);
  }
  const trodden = world.events.filter((event) => event.kind === 'trodden' && event.defender === man.id);
  return { closing: median(trodden.map((event) => event.speed)), ...toll(world, man) };
}

const many = (run) => Array.from({ length: seeds }, (_, seed) => run(seed));

if (sections.includes('horse')) {
  console.log(`\nhorse (destrier, knight up) into a man standing, ${seeds} seeds`);
  for (const man of ['street', 'kheshig', 'knight']) for (const pace of ['walk', 'trot', 'canter', 'gallop']) summary(`destrier ${pace} -> ${man}`, many((seed) => horseInto('knight', man, pace, 4000 + seed)));
  for (const pace of ['canter', 'gallop']) summary(`steppe horse ${pace} -> street`, many((seed) => horseInto('kheshig', 'street', pace, 4000 + seed)));
  summary('destrier gallop -> starved', many((seed) => horseInto('knight', 'starved', 'gallop', 4000 + seed)));
  summary('destrier gallop -> sumo', many((seed) => horseInto('knight', 'sumo', 'gallop', 4000 + seed)));
}
if (sections.includes('run')) {
  console.log(`\nman running into a man, ${seeds} seeds`);
  for (const [a, b, both] of [['amateur', 'amateur'], ['heavy', 'amateur'], ['heavy', 'light'], ['sumo', 'starved'], ['knight', 'street'], ['heavy', 'heavy', true], ['knight', 'knight', true]]) {
    summary(`${a} runs into ${b}${both ? ' (both running)' : ''}`, many((seed) => runInto(a, b, 700 + seed, both)));
  }
}
if (sections.includes('tread')) {
  console.log(`\nhorse over a man lying in its path, ${seeds} seeds`);
  for (const [man, speed] of [['street', 1.6], ['street', 3.6], ['street', 6], ['knight', 3.6]]) summary(`destrier ${speed} m/s over ${man}`, many((seed) => treadOver('knight', man, speed, 4000 + seed)));
  for (const [man, speed, offset] of [['street', 1.6, -0.5], ['street', 3.6, -0.5], ['street', 3.6, -0.8], ['street', 3.6, 0.3], ['knight', 3.6, -0.5]]) summary(`destrier ${speed} m/s across ${man} at ${offset} m`, many((seed) => treadOver('knight', man, speed, 4000 + seed, true, offset)));
}
