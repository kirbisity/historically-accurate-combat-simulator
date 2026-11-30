// How many men get at one man at once: one man ringed by many in the open, and the men of a battle (Sekigahara) as they
// fall to fighting. Per tick, the enemies on foot within striking reach of a man (reachOf + `REACH_SLACK`) who have struck
// at him within the last `STRUCK_WITHIN` s (or are striking now): their max and mean, the men waiting on him (going for
// him, not striking) and whether they stand out of reach and still, and how long the ringed man lasts.
// And (`--spacing`) the loose order's spread: over a battle's first 30 s, each second, every man out of the ranks on foot
// and his distance to his nearest comrade; the median (AI.elbowRoom).
// Usage: node tools/surround.js [ring=24] [seconds=30] [seeds=3] [--battle | --spacing]
import { thinkAll } from '../src/ai.js';
import { sengokuWarrior } from '../src/cast.js';
import { P } from '../src/body.js';
import { advance, createWorld, placeFighter, reachOf, seededRandom } from '../src/physics.js';
import { battleOf } from '../src/scenarios.js';
import { STYLES } from '../src/moves.js';

const REACH_SLACK = 0.5;
const STRUCK_WITHIN = 1;
// s: the loose order measured again from here on, once the men are out of the drill's spacing they start in.
const SETTLED = 12;
// The ring's men come in from 5 m: their waiting is measured from `SETTLE_IN` s; a man under `STILL` m/s over a second stands.
const SETTLE_IN = 4;
const STILL = 0.25;
const STEP = 1 / 30;
const EAST = { tint: 0x8a2a22, banner: 'east' };
const WEST = { tint: 0x22304a, banner: 'west' };

const hips = (fighter) => [fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2]];
const apart = (a, b) => Math.hypot(hips(a)[0] - hips(b)[0], hips(a)[1] - hips(b)[1]);

/** A watcher of who strikes whom: call `tick(world)` after each step; `on(man)` the enemies at him now. */
function strikeWatch(world) {
  const struckAt = new Map();
  return {
    tick() {
      for (const fighter of world.fighters) {
        if (fighter.punch?.target !== null && fighter.punch?.target !== undefined) struckAt.set(fighter.id, { target: fighter.punch.target, time: world.time });
      }
    },
    on(man) {
      return world.fighters.filter((other) => {
        if (other.corner === man.corner || other.state !== 'up' || other.mount || STYLES[other.style]?.ranged && other.weapon?.held && !other.weapon.spent) return false;
        const struck = struckAt.get(other.id);
        return struck?.target === man.id && world.time - struck.time <= STRUCK_WITHIN && apart(other, man) <= reachOf(other) + REACH_SLACK;
      });
    },
  };
}

/** One man (red) ringed at `radius` m by `ring` men (blue) of Sekigahara's foot, swords and spears. */
export function ringFight({ ring = 24, seed = 1, seconds = 30, radius = 5 } = {}) {
  const random = seededRandom(seed);
  const styles = ['katana', 'spear', 'katana', 'naginata'];
  const world = createWorld([
    { inputs: sengokuWarrior(random, EAST, 'katana', 'samurai'), corner: 'red' },
    ...Array.from({ length: ring }, (_, index) => ({ inputs: sengokuWarrior(random, WEST, styles[index % styles.length], 'ashigaru'), corner: 'blue' })),
  ], { seed, arena: { halfX: 20, halfZ: 20 } });
  world.fighters.forEach((fighter, index) => {
    if (index === 0) return placeFighter(fighter, 0, 0);
    const angle = (2 * Math.PI * (index - 1)) / ring;
    placeFighter(fighter, radius * Math.cos(angle), radius * Math.sin(angle));
  });
  const man = world.fighters[0];
  const watch = strikeWatch(world);
  const counts = [];
  let waiterSteps = 0;
  let waitersInReach = 0;
  let waiterSpeed = 0;
  let waitersStill = 0;
  // Each man's hips a second ago (a ring of 1/STEP), for his pace over that second: a standing man's sway is not a step.
  const back = Math.round(1 / STEP);
  const trail = world.fighters.map(() => []);
  let lasted = seconds;
  for (let time = 0; time < seconds; time += STEP) {
    advance(world, STEP, (current, dt) => thinkAll(current, dt));
    watch.tick();
    for (const other of world.fighters) {
      trail[other.id].push(hips(other));
      if (trail[other.id].length > back + 1) trail[other.id].shift();
    }
    if (man.state === 'out' || man.state === 'down') {
      lasted = Math.min(lasted, world.time);
      if (man.state === 'out') break;
      continue;
    }
    const on = watch.on(man);
    counts.push(on.length);
    if (world.time < SETTLE_IN) continue;
    const striking = new Set(on.map((other) => other.id));
    for (const other of world.fighters) {
      if (other === man || other.state !== 'up' || other.focus !== man.id || striking.has(other.id)) continue;
      const path = trail[other.id];
      const pace = Math.hypot(path.at(-1)[0] - path[0][0], path.at(-1)[1] - path[0][1]) / ((path.length - 1) * STEP);
      waiterSteps += 1;
      if (apart(other, man) <= reachOf(other)) waitersInReach += 1;
      waiterSpeed += pace;
      if (pace < STILL) waitersStill += 1;
    }
  }
  return summary(counts, { lasted, waiterSteps, waitersInReach, waiterSpeed, waitersStill });
}

function summary(counts, extra = {}) {
  const max = counts.reduce((most, value) => Math.max(most, value), 0);
  const mean = counts.length ? counts.reduce((sum, value) => sum + value, 0) / counts.length : 0;
  const over = counts.filter((value) => value > 5).length;
  return { max, mean, over, ticks: counts.length, ...extra };
}

/** A battle (scenarios.js key) fought `seconds`: per man per tick, the enemies at him (only ticks with any). */
export function battleCrowding(key = 'sekigahara', { seed = 1, seconds = 90 } = {}) {
  const scenario = battleOf(key);
  const cast = scenario.cast(seededRandom(seed));
  const fighters = Object.entries(cast).flatMap(([corner, side]) => side.map((inputs) => ({ inputs, corner })));
  const world = createWorld(fighters, { seed, arena: scenario.arena, rules: scenario.rules, formation: scenario.formation, place: scenario.scene });
  const watch = strikeWatch(world);
  const counts = [];
  let thinking = 0;
  for (let time = 0; time < seconds; time += STEP) {
    advance(world, STEP, (current, dt) => {
      const started = performance.now();
      thinkAll(current, dt);
      thinking += performance.now() - started;
    });
    watch.tick();
    for (const man of world.fighters) {
      if (man.state !== 'up') continue;
      const on = watch.on(man).length;
      if (on) counts.push(on);
    }
  }
  const standing = (corner) => world.fighters.filter((fighter) => fighter.corner === corner && fighter.state === 'up' && !fighter.fled).length;
  return { ...summary(counts), thinkMs: thinking, red: standing('red'), blue: standing('blue') };
}

/** The median distance (m) from a man out of the ranks to his nearest comrade, sampled each second over a battle's first `seconds`. */
export function looseSpacing(key, { seed = 1, seconds = 30 } = {}) {
  const scenario = battleOf(key);
  const cast = scenario.cast(seededRandom(seed));
  const fighters = Object.entries(cast).flatMap(([corner, side]) => side.map((inputs) => ({ inputs, corner })));
  const world = createWorld(fighters, { seed, arena: scenario.arena, rules: scenario.rules, formation: scenario.formation, place: scenario.scene });
  const samples = [];
  const settled = [];
  for (let second = 1; second <= seconds; second += 1) {
    advance(world, 1, (current, dt) => thinkAll(current, dt));
    const up = world.fighters.filter((fighter) => fighter.state === 'up' && !fighter.mount && !fighter.fled);
    for (const man of up) {
      if (man.slot) continue;
      let nearest = Infinity;
      for (const mate of up) if (mate !== man && mate.corner === man.corner) nearest = Math.min(nearest, apart(man, mate));
      if (!Number.isFinite(nearest)) continue;
      samples.push(nearest);
      if (second > SETTLED) settled.push(nearest);
    }
  }
  const median = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? NaN;
  return { median: median(samples), settled: median(settled), samples: samples.length };
}

if (process.argv[1]?.endsWith('surround.js')) {
  const args = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
  const [ring = 24, seconds = 30, seeds = 3] = args.map(Number);
  if (process.argv.includes('--spacing')) {
    for (const key of ['sekigahara', 'rhodes', 'agincourt']) {
      const result = looseSpacing(key);
      console.log(`${key}: loose men's median nearest comrade ${result.median.toFixed(2)} m over 30 s, ${result.settled.toFixed(2)} m after the first ${SETTLED} s (${result.samples} samples)`);
    }
  } else if (process.argv.includes('--battle')) {
    for (let seed = 1; seed <= seeds; seed += 1) {
      const result = battleCrowding('sekigahara', { seed, seconds: seconds * 3 });
      console.log(`sekigahara seed ${seed}: attackers on a man max ${result.max}, mean ${result.mean.toFixed(2)} (of man-ticks with any), ticks over 5 ${result.over}/${result.ticks}; standing red ${result.red} blue ${result.blue}; AI ${(result.thinkMs / 1000).toFixed(1)} s`);
    }
  } else {
    for (let seed = 1; seed <= seeds; seed += 1) {
      const result = ringFight({ ring, seed, seconds });
      const steps = Math.max(1, result.waiterSteps);
      console.log(`ring of ${ring}, seed ${seed}: attackers max ${result.max}, mean ${result.mean.toFixed(2)}, ticks over 5 ${result.over}/${result.ticks}; lasted ${result.lasted.toFixed(1)} s; men going for him not striking: in their reach ${(100 * result.waitersInReach / steps).toFixed(0)}%, standing ${(100 * result.waitersStill / steps).toFixed(0)}%, mean pace ${(result.waiterSpeed / steps).toFixed(2)} m/s`);
    }
  }
}
