// Large battles (KB spec 2026-11-21-large-battles; the phone's 100-man bar, 2026-11-30): the simulation alone, headless, the
// thinking (sim.js thinkStep) and the physics (physics.js step) timed apart, step by step (mean, p50, p90, p99, the worst),
// with the heap the world takes, how many men are in each tier of detail, and each side's men down over time. Not part of
// the game.
//
// Usage: node --expose-gc tools/crowdbench.js <N> [seconds=20] [flags]
//   --scenario=sarhu|wokou|...   a set battle's own cast scaled to N men (tools/simcases.js scaledBattle; sarhu by default)
//   --scenario=S1|S3             the phone bench's battles (tools/mobilebench.mjs: 51 v 51 on the open field, England and
//                                Japan, twelve horse; the same of Ming and Jurchen on the Sarhu hills), watched as it watches
//                                them, or with --play the red general played (standing, or fighting with --autopilot)
//   --scenario=custom            a custom battle on the open field as the page fights one (sim.js createSim: Battle Mode's
//                                generals and guards, the large-battle tiers past CUSTOM_BATTLE.tableFrom men), each side
//                                N/2 men of its faction in the shares of --mix
//   --mix=foot,missile,horse     the shares of a custom side (default 30,14,6: the bar's "mixed foot, missile and some horse")
//   --factions=england,japanese  the custom battle's sides
//   --seed=1
//   --large                      a scaled set battle fought with the large-battle tiers too (world.largeBattle)
//   --watch                      nobody played: the ground's wide camera looking at the middle of the men standing (a large
//                                battle's tiers go by it; any other is thought for and stepped by the fight's size alone)
//   --perceiver                  (scaled battles) the first man is the one played, rather than red's last
//   --view=follow|field|none     the camera's view handed in with each step's command: `follow` behind the man played, as
//                                the game's own camera in play (default); `field` the battle's wide view from
//                                the custom ground's camera; `none` his own eyes
//   --quality=high|medium|low    the quality tier the simulation's budget is read by (detailload.js SIM_BUDGET)
//   --fit [--fit-pool=FILE]      the cost model's parts fitted to this run's steps (detailload.js SIM_COST), printed; with a
//                                pool, to these and the steps of the runs before it kept in FILE
//   --hz=30                      (experiment) one step of 1/30 s with twice the substeps
//   --share=1                    the circle of men in full pinned at this share (tableduel.js fullCircle)
//   --autopilot                  the man played fights by the AI (he goes into the fight; without it he stands where he is)
//   --no-ai                      the physics alone
//   --curve=5                    s between the casualty samples
//   --json=FILE                  the result written there as well
//   --setup-out=FILE             (custom) the battle's set-up written as the page takes it (boxer.level('custom', setup))
// (Time one configuration a process: the first run pays for the code being compiled. --warm=N steps are left out of the
// percentiles, 30 by default.)

import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const [nArg, ...rest] = process.argv.slice(2);
const secArg = rest.find((arg) => !arg.startsWith('--')) ?? '20';
const flags = rest.filter((arg) => arg.startsWith('--'));
const flag = (name) => flags.includes(`--${name}`);
const option = (name, fallback) => flags.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const N = Number(nArg);
const seed = Number(option('seed', '1'));
const scenario = option('scenario', 'sarhu');
const viewKind = option('view', 'follow');

const imp = (path) => import(new URL(`../src/${path}`, import.meta.url).href);
const { P } = await imp('body.js');
const { STYLES } = await imp('moves.js');
const physics = await imp('physics.js');
const { createSim, newCommand, thinkStep, worldHash, SIM_STEP } = await imp('sim.js');
const { newOrders } = await imp('control.js');
const { CUSTOM_BATTLE, customLevel, customSetup, customUnitsOf, freshSide, settleBattle } = await imp('custombattle.js');
const { drawUp, leadOf, musterLevel } = await imp('muster.js');
const { scaledBattle } = await import(new URL('./simcases.js', import.meta.url).href);

const mem = () => { global.gc?.(); return process.memoryUsage().heapUsed / 1e6; };
const before = mem();

/**
 * The custom battle of the phone bar (S1): each side `per` men of its faction, foot, missile and horse in the shares given,
 * each share dealt round the faction's first units of that arm, drawn up as the level; the world made as the page makes it.
 */
function customWorld() {
  const map = CUSTOM_BATTLE.first.map;
  const [red, blue] = option('factions', 'england,japanese').split(',');
  const factions = { red, blue };
  const shares = option('mix', '30,14,6').split(',').map(Number);
  const per = Math.floor(N / 2);
  const empty = customLevel({ map, factions, sides: { red: { men: [] }, blue: { men: [] } } });
  const sides = {};
  for (const corner of ['red', 'blue']) {
    // (The period armies' ranks only: the named warriors after them in the list are one man each.)
    const units = customUnitsOf(factions[corner]).filter((unit) => unit.army);
    const arms = [units.filter((unit) => !unit.mounted && !unit.shoots), units.filter((unit) => !unit.mounted && unit.shoots), units.filter((unit) => unit.mounted)].map((arm) => arm.slice(0, 3));
    const total = shares.reduce((sum, share) => sum + share, 0);
    const counts = shares.map((share) => Math.round((per * share) / total));
    counts[0] += per - counts.reduce((sum, count) => sum + count, 0);
    const picked = arms.flatMap((arm, index) => (arm.length ? Array.from({ length: counts[index] }, (_, at) => arm[at % arm.length]) : []));
    const places = drawUp(empty, corner, picked.map((unit, index) => unit.make(index)), 'level');
    sides[corner] = { men: picked.map((unit, index) => ({ unit: unit.id, at: places[index] })), formation: 'level' };
  }
  const battle = settleBattle({ map, factions, sides, lead: { corner: 'red', index: 0 } });
  const muster = customSetup(battle);
  // (--setup-out=FILE: the battle's set-up as the page takes it, boxer.level('custom', setup), for the same battle in a browser.)
  if (option('setup-out', null)) writeFileSync(option('setup-out', null), JSON.stringify(muster));
  const level = musterLevel(customLevel(battle), muster);
  const cast = level.cast();
  const entries = [...cast.red.map((inputs) => ({ inputs, corner: 'red' })), ...cast.blue.map((inputs) => ({ inputs, corner: 'blue' }))];
  const world = createSim({ entries, seed, place: level.scene, general: { corner: 'red', index: 0 }, battleMode: true, scenario: CUSTOM_BATTLE.key, muster, simQuality: option('quality', 'high') }, level);
  return { world, played: leadOf(world.fighters, 'red', 0).id, camera: level.camera };
}

// The phone bench's own battles (tools/mobilebench.mjs SCENARIOS, made as main.js boxer.customBattle makes them): 47 a side
// rolled as random armies from the seed, the six farthest out on each flank changed for the faction's first mounted units,
// each general's guards added on top (51 a side); watched, as that bench watches them, unless --play.
const MOBILE = {
  S1: { map: 'field', factions: { red: 'england', blue: 'japanese' }, men: 47, horse: 6 },
  S3: { map: 'sarhu', factions: { red: 'ming', blue: 'jurchen' }, men: 47, horse: 6 },
};
function mobileWorld(spec) {
  const { map, factions, men, horse } = spec;
  const sides = Object.fromEntries(['red', 'blue'].map((corner, index) => {
    const made = freshSide(map, factions[corner], corner, { men, tier: CUSTOM_BATTLE.first.tier, seed: seed * 2 + index });
    const riders = customUnitsOf(factions[corner]).filter((unit) => unit.mounted);
    const flanks = made.men.map((man, at) => at).filter((at) => !made.men[at].leads).sort((a, b) => Math.abs(made.men[b].at[1]) - Math.abs(made.men[a].at[1]));
    if (riders.length) flanks.slice(0, horse).forEach((at, nth) => { made.men[at] = { ...made.men[at], unit: riders[nth % Math.min(3, riders.length)].id }; });
    return [corner, made];
  }));
  const battle = settleBattle({ map, factions, sides, lead: null, tier: CUSTOM_BATTLE.first.tier });
  const muster = customSetup(battle);
  if (option('setup-out', null)) writeFileSync(option('setup-out', null), JSON.stringify(muster));
  const level = musterLevel(customLevel(battle), muster);
  const cast = level.cast();
  const entries = [...cast.red.map((inputs) => ({ inputs, corner: 'red' })), ...cast.blue.map((inputs) => ({ inputs, corner: 'blue' }))];
  const world = createSim({ entries, seed, place: level.scene, general: { corner: 'red', index: 0 }, battleMode: true, scenario: CUSTOM_BATTLE.key, muster, simQuality: option('quality', 'high') }, level);
  return { world, played: leadOf(world.fighters, 'red', 0).id, camera: level.camera };
}

function setWorld() {
  const world = scaledBattle(scenario, N, seed);
  if (flag('large')) world.largeBattle = true;
  world.simQuality = option('quality', 'high');
  return { world, played: flag('perceiver') ? world.fighters[0].id : world.perceiver, camera: CUSTOM_BATTLE.maps.field.camera };
}

const t0 = performance.now();
const { world, played, camera } = MOBILE[scenario] ? mobileWorld(MOBILE[scenario]) : scenario === 'custom' ? customWorld() : setWorld();
const buildMs = performance.now() - t0;
const after = mem();

/**
 * The camera's view on the floor for the step's command (sim.js newCommand `view`), as main.js cameraView gives it: `follow`
 * some metres behind the man played, looking the way he faces (the game's camera in play); `field` the ground's wide camera
 * (its yaw, pitch and distance about the man played). `half`: a 40 degree lens on a landscape phone (844 x 390).
 */
const VIEW = { followBack: 5, half: Math.atan(Math.tan((20 * Math.PI) / 180) * (844 / 390)) };
function viewOf(man) {
  if (viewKind === 'none') return null;
  if (!man || viewKind === 'field') {
    // (Looking at the man played, or, watching, at the middle of the men still standing.)
    const up = world.fighters.filter((fighter) => fighter.state === 'up');
    const mid = (axis) => up.reduce((sum, fighter) => sum + fighter.x[P.pelvis * 3 + axis], 0) / Math.max(1, up.length);
    const at = man ? [man.x[P.pelvis * 3], man.x[P.pelvis * 3 + 2]] : [mid(0), mid(2)];
    const reach = camera.distance * Math.cos(camera.pitch);
    const ahead = [Math.cos(camera.yaw), Math.sin(camera.yaw)];
    return { eye: [at[0] - ahead[0] * reach, at[1] - ahead[1] * reach], ahead, half: VIEW.half, at };
  }
  const x = man.x[P.pelvis * 3];
  const z = man.x[P.pelvis * 3 + 2];
  const ahead = [Math.cos(man.yaw), -Math.sin(man.yaw)];
  return { eye: [x - ahead[0] * VIEW.followBack, z - ahead[1] * VIEW.followBack], ahead, half: VIEW.half, at: [x, z] };
}

const watch = flag('watch') || (Boolean(MOBILE[scenario]) && !flag('play'));
const noAi = flag('no-ai');
const command = newCommand();
const orders = newOrders();
command.mode = 'level';
// (The man played stands where he is, as a player with no hands on the keys; --autopilot leaves him to the AI. Either way he is
// the one the tiers are worked out from.)
command.autopilot = flag('autopilot');
command.stick = { keys: [], axes: { ahead: [1, 0], right: [0, 1] }, running: false, throttle: 0 };
command.walk = { keys: [], look: [1, 0], running: false };
if (watch) world.perceiver = undefined;
// (--share=0.6: the large battle's circle of men in full pinned at that share, as boxer.detailShare does on the page.)
if (option('share', null) !== null) command.detailShare = Number(option('share', '1'));

// (--hz=30: an experiment, not a mode of the game: the world's step 1/30 s with twice the substeps, so the physics keeps its
// 480 Hz and everything done once a step (the think, each man's intent, feet and timers, the tiers) is done half as often.
// The times printed are still per step: one such step is a 30 Hz frame's whole simulation.)
const hz = Number(option('hz', '60'));
const { WORLD } = await imp('physics/config.js');
if (hz !== 60) WORLD.substeps = Math.round((WORLD.substeps * 60) / hz);
const dt = hz === 60 ? SIM_STEP : 1 / hz;
const seconds = Number(secArg);
const warm = Number(option('warm', '30'));
const curveEvery = Math.round(Number(option('curve', '5')) / dt);
const thinks = [];
const stepsMs = [];
const curve = [];
// (The world's hash at each casualty sample: two builds that agree in them fought the same fight to the bit.)
const hashes = [];
// (Each step's counts, as the cost model reads them, and what it cost: for --fit.)
const fitRows = [];
const tiers = { full: 0, unseen: 0, coarse: 0, proxy: 0, ghost: 0, table: 0, out: 0 };
// Who the physics steps and why (the men not poses), by tier, what he is doing and how far he is from the man played
// (near under 8 m, mid under 15, far under 25): the mean count a step, the commonest first.
const stepped = new Map();
function tallyStepped() {
  const me = world.fighters[played];
  for (const fighter of world.fighters) {
    if (fighter.detail === 'proxy' || fighter.dormant || fighter.state === 'out') continue;
    const apart = Math.hypot(fighter.x[P.pelvis * 3] - me.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2] - me.x[P.pelvis * 3 + 2]);
    const band = apart < 8 ? 'near' : apart < 15 ? 'mid' : apart < 25 ? 'far' : 'beyond';
    const ranged = STYLES[fighter.style]?.ranged;
    const doing = fighter.state !== 'up' ? fighter.state : fighter.mount ? 'riding' : ranged ? (fighter.punch ? 'shooting' : 'shooter') : fighter.punch ? 'striking' : fighter.clinch || fighter.pin ? 'holding' : 'on guard';
    const key = `${fighter.detail}/${doing}/${band}`;
    stepped.set(key, (stepped.get(key) ?? 0) + 1);
  }
}
const down = (corner) => world.fighters.filter((fighter) => fighter.corner === corner && fighter.state !== 'up').length;
let steps = 0;
let shares = 0;
const run0 = performance.now();
while (steps * dt < seconds) {
  const a = performance.now();
  if (!noAi) {
    if (watch) {
      command.player = null;
      command.view = viewOf(null);
    } else {
      command.player = played;
      command.view = viewOf(world.fighters[played]);
    }
    thinkStep(world, command, orders, dt);
  }
  const b = performance.now();
  physics.step(world, dt);
  const c = performance.now();
  steps += 1;
  if (steps > warm) {
    thinks.push(b - a);
    stepsMs.push(c - b);
    const load = world.stepLoad;
    if (load) fitRows.push([1, load.full, load.unseen, load.coarse, load.pose, load.horseFull, load.horseCoarse, c - a]);
  }
  shares += world.detailShare ?? 1;
  for (const fighter of world.fighters) {
    if (fighter.state === 'out') tiers.out += 1;
    else if (fighter.tableDuel) tiers.table += 1;
    else if (fighter.ghost) tiers.ghost += 1;
    else tiers[fighter.detail ?? 'full'] += 1;
  }
  tallyStepped();
  if (steps % curveEvery === 0) {
    curve.push([+(steps * dt).toFixed(0), down('red'), down('blue')]);
    hashes.push(worldHash(world));
  }
}
const wall = performance.now() - run0;
const peak = process.memoryUsage().heapUsed / 1e6;

const sorted = (list) => [...list].sort((x, y) => x - y);
const at = (list, share) => list[Math.min(list.length - 1, Math.floor(list.length * share))] ?? 0;
const stats = (list) => {
  const order = sorted(list);
  const mean = list.reduce((sum, value) => sum + value, 0) / Math.max(1, list.length);
  return { mean: +mean.toFixed(2), p50: +at(order, 0.5).toFixed(2), p90: +at(order, 0.9).toFixed(2), p99: +at(order, 0.99).toFixed(2), max: +(order.at(-1) ?? 0).toFixed(2) };
};
const both = thinks.map((value, index) => value + stepsMs[index]);
const result = {
  scenario, hz, N: world.fighters.length, horses: world.horses.length, seed, seconds, view: watch ? 'watch' : viewKind, largeBattle: Boolean(world.largeBattle), noAi,
  buildMs: Math.round(buildMs),
  think: stats(thinks), step: stats(stepsMs), total: stats(both),
  realtimeFactor: +((seconds * 1000) / wall).toFixed(2),
  share: +(shares / steps).toFixed(2), shareAtEnd: world.detailShare ?? 1, modelled: world.detailLoad?.smoothed === undefined || world.detailLoad?.smoothed === null ? null : +world.detailLoad.smoothed.toFixed(2),
  tiers: Object.fromEntries(Object.entries(tiers).map(([key, count]) => [key, +(count / steps).toFixed(1)])),
  stepped: Object.fromEntries([...stepped].sort((x, y) => y[1] - x[1]).slice(0, 24).map(([key, count]) => [key, +(count / steps).toFixed(2)])),
  heapWorldMB: +(after - before).toFixed(1), perManKB: +(((after - before) * 1000) / world.fighters.length).toFixed(0), heapPeakMB: +peak.toFixed(0),
  curve, hashes, winner: physics.boutWinner(world) ?? null, tableDowned: world.tableDowned ?? {},
};
console.log(JSON.stringify(result));
// The cost model's parts by least squares over the steps (the normal equations, solved by elimination), with the steps over
// three times the median left out (a garbage collection is not the men's cost), none allowed under zero.
if (flag('fit') && fitRows.length) {
  const names = ['base', 'full', 'unseen', 'coarse', 'pose', 'horseFull', 'horseCoarse'];
  const median = sorted(fitRows.map((row) => row[7]))[Math.floor(fitRows.length / 2)];
  const rows = fitRows.filter((row) => row[7] < median * 3);
  // (--fit-pool=FILE: this run's steps added to the ones kept there, and the fit made over them all: one battle's counts
  // move together, so the parts are told apart only over several, played, watched and at different shares.)
  const pool = option('fit-pool', null);
  if (pool) {
    if (existsSync(pool)) rows.push(...JSON.parse(readFileSync(pool, 'utf8')));
    writeFileSync(pool, JSON.stringify(rows.map((row) => row.map((value) => +value.toFixed(3)))));
  }
  const size = names.length;
  const solve = (active) => {
    const matrix = active.map((i) => [...active.map((j) => rows.reduce((sum, row) => sum + row[i] * row[j], 0)), rows.reduce((sum, row) => sum + row[i] * row[7], 0)]);
    const n = active.length;
    for (let col = 0; col < n; col += 1) {
      let pivot = col;
      for (let row = col + 1; row < n; row += 1) if (Math.abs(matrix[row][col]) > Math.abs(matrix[pivot][col])) pivot = row;
      [matrix[col], matrix[pivot]] = [matrix[pivot], matrix[col]];
      if (Math.abs(matrix[col][col]) < 1e-9) continue;
      for (let row = 0; row < n; row += 1) {
        if (row === col) continue;
        const factor = matrix[row][col] / matrix[col][col];
        for (let k = col; k <= n; k += 1) matrix[row][k] -= factor * matrix[col][k];
      }
    }
    return active.map((_, at) => (Math.abs(matrix[at][at]) < 1e-9 ? 0 : matrix[at][n] / matrix[at][at]));
  };
  let active = Array.from({ length: size }, (_, index) => index);
  let weights = solve(active);
  while (weights.some((weight) => weight < 0)) {
    active = active.filter((_, at) => weights[at] >= 0);
    weights = solve(active);
  }
  const fitted = Object.fromEntries(names.map((name, index) => [name, active.includes(index) ? +weights[active.indexOf(index)].toFixed(3) : 0]));
  const error = Math.sqrt(rows.reduce((sum, row) => sum + (row[7] - names.reduce((total, name, index) => total + fitted[name] * row[index], 0)) ** 2, 0) / rows.length);
  console.log(JSON.stringify({ fit: fitted, steps: rows.length, rmsMs: +error.toFixed(2), meanMs: +(rows.reduce((sum, row) => sum + row[7], 0) / rows.length).toFixed(2) }));
}
const out = option('json', null);
if (out) writeFileSync(out, `${JSON.stringify(result, null, 1)}\n`);
