// Set for horse, measured (physics/setpoint.js): a knight's destrier ridden straight at the gallop (no blow struck by its rider)
// at pikemen who hold their ground and fight as the AI fights them, with setting for horse allowed (AI.brace) or not. For each case over seeds: did
// the horse come on (its slowest pace in the last 12 m before them, its pace at contact), how often it met a point and a set
// point, the horse's harm (share of what kills it), horses down, riders thrown, shafts snapped, men knocked down, out, dead.
// Usage: node tools/setpoint.js [seeds=6] [case ...]   cases: one oneLoose front frontLoose, and each with Steppe after it (an unbarded steppe horse)

import { BODY, P, PRESETS } from '../src/body.js';
import { AI, thinkAll } from '../src/ai.js';
import { advance, createWorld, placeFighter, WORLD } from '../src/physics.js';
import { placeMounted } from '../src/physics/mounted.js';

const [seedsArg = '6', ...named] = process.argv.slice(2);
const seeds = Number(seedsArg);
const files = (count, ranks, across = 1.0, deep = 1.1) => Array.from({ length: count * ranks }, (_, index) => [Math.floor(index / count) * deep, ((index % count) - (count - 1) / 2) * across]);
const CASES = {
  one: { label: 'destrier v one pikeman, set for horse', at: [[0, 0]], brace: true },
  oneLoose: { label: 'destrier v one pikeman, not set (stands to it, thrusts)', at: [[0, 0]], brace: false },
  front: { label: 'destrier v 8 pikemen, 4 abreast 2 deep (1 m files), set for horse', at: files(4, 2), brace: true },
  frontLoose: { label: 'destrier v 8 pikemen, 4 abreast 2 deep (1 m files), not set', at: files(4, 2), brace: false },
};
// (The same four at an unbarded horse: a steppe rider's, its breast bare to the point.)
for (const key of Object.keys(CASES)) CASES[`${key}Steppe`] = { ...CASES[key], label: CASES[key].label.replace('destrier', 'steppe horse (unbarded)'), rider: 'cuman' };
const wanted = named.length ? named : Object.keys(CASES);
const braceSpeed = AI.brace.speed;

function run(spec, seed) {
  AI.brace.speed = spec.brace ? braceSpeed : Infinity;
  const world = createWorld([{ inputs: { ...structuredClone(PRESETS[spec.rider ?? 'knight']), mounted: true, rideWith: 'own' }, corner: 'red' }, ...spec.at.map(() => ({ inputs: structuredClone(PRESETS.pike), corner: 'blue' }))], { seed, arena: { halfX: 40, halfZ: 20 }, formation: {} });
  const rider = world.fighters[0];
  placeMounted(rider, -32, 0, 0);
  const men = world.fighters.slice(1);
  spec.at.forEach(([x, z], index) => {
    placeFighter(men[index], x, z);
    men[index].yaw = Math.PI;
  });
  const horse = rider.mount;
  let slowest = Infinity;
  let atContact = null;
  let setAtContact = 0;
  let closest = Infinity;
  for (let t = 0; t < 10; t += 1 / 60) {
    advance(world, 1 / 60, (current, dt) => {
      thinkAll(current, dt);
      // (The men hold their ground in their files, as a block standing to a charge: they strike, they do not walk out to it.)
      for (const man of men) {
        man.move = 0;
        man.strafe = 0;
        man.running = false;
      }
      if (horse.state === 'up') {
        horse.goal = { heading: 0, speed: horse.paces.gallop };
        horse.goalAt = current.time + 1;
      }
      rider.cooldown = 1;
      rider.punch = null;
    });
    const front = Math.min(...men.map((man) => man.root[0]));
    const off = front - horse.at[0];
    if (off <= 12 && off >= 2.5) slowest = Math.min(slowest, horse.speed);
    // (How near the horse's middle came to the front of them: a horse's nose is ~1.3 m ahead of it.)
    closest = Math.min(closest, off);
    if (atContact === null && world.events.some((event) => event.kind === 'horseHit' || event.kind === 'trampled' || event.kind === 'horseCrash' || event.kind === 'crash')) {
      atContact = horse.speed;
      setAtContact = men.filter((man) => man.brace?.set).length;
    }
  }
  const hits = world.events.filter((event) => event.kind === 'horseHit');
  const knockedDown = (event) => event.kind === 'fell' || (event.kind === 'trampled' && event.effects.some((effect) => /knocked down/.test(effect)));
  const fell = new Set(world.events.filter((event) => knockedDown(event) && men.some((man) => man.id === event.fighter)).map((event) => event.fighter));
  return {
    slowest, atContact, setAtContact, closest,
    hits: hits.length,
    setHits: hits.filter((event) => event.effects.includes('onto the set point')).length,
    pierce: hits.reduce((sum, event) => sum + (event.pierce ?? 0), 0),
    snapped: hits.filter((event) => event.effects.some((effect) => /snapped/.test(effect))).length,
    horseHurt: horse.trauma / (WORLD.mount.horse.trunkFatal * BODY.toughness),
    horseDown: horse.state !== 'up' ? 1 : 0,
    thrown: rider.mount ? 0 : 1,
    fell: fell.size,
    out: men.filter((man) => man.state === 'out').length,
    men: men.length,
  };
}

const median = (values) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : NaN;
};
const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);
const fmt = (value, digits = 1) => (Number.isFinite(value) ? value.toFixed(digits) : '-');
for (const key of wanted) {
  const spec = CASES[key];
  const rows = Array.from({ length: seeds }, (_, seed) => run(spec, 7000 + seed));
  console.log(`\n${spec.label} (${seeds} seeds)`);
  console.log(`  horse slowest 12-2.5 m off ${fmt(median(rows.map((r) => r.slowest)))} m/s, at contact ${fmt(median(rows.map((r) => r.atContact)))} m/s (contact ${rows.filter((r) => r.atContact !== null).length}/${seeds}; men set at contact ${fmt(median(rows.map((r) => r.setAtContact)), 0)}); nearest its middle came to their front ${fmt(median(rows.map((r) => r.closest)))} m`);
  console.log(`  blows on the horse ${sum(rows, 'hits')} (onto a set point ${sum(rows, 'setHits')}), pierce ${fmt(sum(rows, 'pierce') / seeds, 0)} J a run, shafts snapped ${sum(rows, 'snapped')}; horse harm median ${fmt(median(rows.map((r) => r.horseHurt)), 2)}, down ${sum(rows, 'horseDown')}/${seeds}, riders thrown ${sum(rows, 'thrown')}`);
  console.log(`  men fell ${sum(rows, 'fell')}/${sum(rows, 'men')}, out ${sum(rows, 'out')}`);
}
