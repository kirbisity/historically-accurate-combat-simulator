// Suppression (physics/suppression.js), measured three ways.
//   passes — one missile past a man at a range of miss distances, and a volley's several at once: the flinch (s) for a levy,
//            an ordinary soldier and an armoured veteran; a matchlock's ball (at the muzzle and at 60 m), a musket's, a
//            pistol's, an arrow's, a crossbow bolt's.
//   volley — a line of shot (held, then fire at will as the enemy comes within `range` m) against a body of foot coming on,
//            three ways: the volley then a charge at once, a charge with no volley, the volley then holding. Each with the
//            volley shock (VOLLEY_SHOCK) on and off, the near miss on in both: men flinched in the volley's first 2 s and
//            their mean flinch, the foot's mean shaken share (volleyShockShare) when the lines meet, then after 45 s the enemy
//            down or broken (and how many broke), the shot's own down, and who held the field. (`nm`: the near miss itself
//            on and off instead.)
//   cost   — the time a big fight's volleys spend on the near misses (firstHit's notes and the feeling of them).
// Usage: node tools/suppression.js [passes|volley|nm|cost|all] [seeds=4] [matchup index|all] [ranges, e.g. 5,14,25]

import { thinkAll } from '../src/ai.js';
import { P } from '../src/body.js';
import { giveFireOrder, giveOrder } from '../src/command.js';
import { customUnitsOf } from '../src/custombattle.js';
import { advance, createWorld, placeFighter } from '../src/physics.js';
import { NEAR_MISS, passFalloff, passWeight, steadyUnderFire, suppressedShare, VOLLEY_SHOCK, volleyShockLevel, volleyShockShare } from '../src/physics/suppression.js';
import { FLINTLOCK, GUN, MATCHLOCK } from '../src/weapons.js';
import { atRange } from '../src/physics/ballistics.js';

const MEN = {
  levy: { skill: 0.2, courage: 0, discipline: 0 },
  soldier: { skill: 0.5, courage: 0.2, discipline: 0.3 },
  veteran: { skill: 0.85, courage: 0.5, discipline: 0.6 },
};

const at60 = atRange(MATCHLOCK.projectile, 60)?.speed ?? 0;
const MISSILES = {
  'matchlock ball, muzzle': [MATCHLOCK.projectile.velocity, MATCHLOCK.energy],
  'matchlock ball, 60 m': [at60, MATCHLOCK.energy * (at60 / MATCHLOCK.projectile.velocity) ** 2],
  'musket ball (Brown Bess)': [FLINTLOCK.projectile.velocity, FLINTLOCK.energy],
  'pistol (9 mm)': [GUN.projectile.velocity, GUN.energy],
  'war arrow': [55, 100],
  'crossbow bolt': [50, 200],
};

/** The flinch (s) a man of `kind` feels from `passes` ([speed, joules, miss] each, at once). */
function flinchOf(kind, passes) {
  const man = MEN[kind];
  const fighter = { corner: 'red', body: { skill: man.skill, gear: { courage: man.courage } }, adrenaline: 0, fear: 0 };
  const world = { time: 0, discipline: { red: man.discipline } };
  fighter.suppressed = passes.reduce((sum, [speed, joules, miss]) => sum + passWeight(speed, joules) * passFalloff(miss), 0);
  fighter.suppressedAt = 0;
  const seconds = NEAR_MISS.most * suppressedShare(world, fighter);
  return { seconds: seconds >= NEAR_MISS.least ? seconds : 0, steady: steadyUnderFire(world, fighter) };
}

function passes() {
  const misses = [0.3, 0.6, 1.0, 1.3, 1.6];
  console.log(`One missile past him (flinch s, levy / soldier / veteran) at ${misses.join(', ')} m from his head or trunk:`);
  for (const [label, [speed, joules]] of Object.entries(MISSILES)) {
    const cells = misses.map((miss) => Object.keys(MEN).map((kind) => flinchOf(kind, [[speed, joules, miss]]).seconds.toFixed(2)).join('/'));
    console.log(`  ${label.padEnd(26)} ${Math.round(speed)} m/s ${Math.round(joules)} J  weight ${passWeight(speed, joules).toFixed(3)}  ${cells.join('  ')}`);
  }
  console.log('Several at once, each 0.6 m off (flinch s, levy / soldier / veteran):');
  for (const count of [1, 2, 3, 5, 8]) {
    for (const label of ['matchlock ball, muzzle', 'war arrow']) {
      const [speed, joules] = MISSILES[label];
      const row = Object.keys(MEN).map((kind) => flinchOf(kind, Array.from({ length: count }, () => [speed, joules, 0.6])).seconds.toFixed(2)).join('/');
      console.log(`  ${count} × ${label.padEnd(24)} ${row}`);
    }
  }
  // The volley shock (VOLLEY_SHOCK): how shaken (volleyShockShare) by `count` passes at 0.6 m and `hit` comrades hit at his side.
  const shakenOf = (kind, weight) => {
    const man = MEN[kind];
    const fighter = { corner: 'red', body: { skill: man.skill, gear: { courage: man.courage } }, adrenaline: 0, fear: 0, volleyShock: weight, volleyShockAt: 0 };
    return volleyShockShare({ time: 0, discipline: { red: man.discipline } }, fighter);
  };
  console.log('Shaken (volley shock share, levy / soldier / veteran), passes at 0.6 m + comrades hit beside him:');
  for (const [count, hit] of [[1, 0], [2, 0], [3, 0], [5, 0], [0, 1], [2, 1], [3, 2], [5, 3]]) {
    for (const label of ['matchlock ball, muzzle', 'war arrow']) {
      const [speed, joules] = MISSILES[label];
      const weight = count * passWeight(speed, joules) * passFalloff(0.6) + hit * VOLLEY_SHOCK.hit;
      const row = Object.keys(MEN).map((kind) => shakenOf(kind, weight).toFixed(2)).join('/');
      console.log(`  ${count} × ${label.padEnd(24)} + ${hit} hit  ${row}`);
    }
  }
  console.log(`(steadiness: levy ${flinchOf('levy', []).steady.toFixed(2)}, soldier ${flinchOf('soldier', []).steady.toFixed(2)}, veteran ${flinchOf('veteran', []).steady.toFixed(2)})`);
}

const unitOf = (faction, id) => customUnitsOf(faction).find((unit) => unit.id === id);

// The matchups: the shot's unit, the foot's, and the shot's faction for its units.
export const MATCHUPS = [
  { label: 'matchlock ashigaru v ashigaru yari', shot: ['japanese', 'east.ashigaru.matchlock'], foot: ['japanese', 'west.ashigaru.yari'] },
  { label: 'matchlock ashigaru v samurai katana', shot: ['japanese', 'east.ashigaru.matchlock'], foot: ['japanese', 'west.samurai.katana'] },
  { label: 'musket line (1841) v Qing braves, sword rush', shot: ['napoleonic', 'british1841.line.flintlock'], foot: ['manchu', 'qing1841.brave.dao'] },
  { label: 'musket line (1841) v Ming garrison spear', shot: ['napoleonic', 'british1841.line.flintlock'], foot: ['chinese', 'ming.garrison.spear'] },
  { label: 'ashigaru archers v ashigaru yari', shot: ['japanese', 'east.ashigaru.archerYumi'], foot: ['japanese', 'west.ashigaru.yari'] },
];

const DOWN = (fighter) => fighter.state === 'out' || fighter.panicked || fighter.fled || fighter.crawling;

/**
 * One fight: `count` shot in a rank (1 m apart, the middle one their commander) at x 0 facing +x, held, and `count` foot in two
 * ranks starting `range` + 14 m off, coming on. Fire is opened when the nearest of them is within `range` m; then `plan`:
 * 'charge' (the volley, and the charge 1.2 s after it), 'bare' (the charge at that moment, no volley), 'hold' (the volley,
 * then they stand). Returns the tally.
 */
export function volleyFight(matchup, { range = 14, plan = 'charge', seed = 1, count = 12, seconds = 45 } = {}) {
  const shotUnit = unitOf(...matchup.shot);
  const footUnit = unitOf(...matchup.foot);
  const entries = [];
  for (let index = 0; index < count; index += 1) entries.push({ inputs: shotUnit.make(index), corner: 'red' });
  for (let index = 0; index < count; index += 1) entries.push({ inputs: footUnit.make(index), corner: 'blue' });
  const half = Math.floor(count / 2);
  const world = createWorld(entries, { seed, arena: { halfX: 40, halfZ: 20 }, place: 'plain', general: { corner: 'red', index: half } });
  const shot = world.fighters.filter((fighter) => fighter.corner === 'red');
  const foot = world.fighters.filter((fighter) => fighter.corner === 'blue');
  shot.forEach((fighter, index) => placeFighter(fighter, -1, (index - (count - 1) / 2) * 1.0));
  const perRank = Math.ceil(count / 2);
  foot.forEach((fighter, index) => placeFighter(fighter, range + 14 + Math.floor(index / perRank) * 1.4, ((index % perRank) - (perRank - 1) / 2) * 1.2));
  for (const fighter of world.fighters) fighter.yaw = fighter.corner === 'red' ? 0 : Math.PI;
  const general = shot[half];
  giveOrder(world, general, 'hold');
  giveFireOrder(world, general, true);
  let opened = null;
  let charged = null;
  const tally = { opened: null, shots: 0, hits: 0, flinched: 0, flinchSeconds: 0, footDown: 0, shotDown: 0, footDead: 0, held: null, contact: null, shaken: 0, footBroke: 0 };
  const flinched = new Map();
  const step = 0.1;
  for (let time = 0; time < seconds; time += step) {
    advance(world, step, (current, dt) => thinkAll(current, dt));
    const nearest = Math.min(...foot.filter((fighter) => !DOWN(fighter)).map((fighter) => fighter.x[P.pelvis * 3]));
    if (opened === null && nearest - (-1) <= range) {
      opened = world.time;
      tally.opened = Number(nearest.toFixed(1)) + 1;
      if (plan === 'bare') {
        giveOrder(world, general, 'charge', { dir: [1, 0] });
        charged = world.time;
      } else giveFireOrder(world, general, false);
    }
    // (The foot's volley shock 1.5 s after fire was opened: the level, and how shaken, mean of those on their feet.)
    if (opened !== null && tally.level === undefined && world.time >= opened + 1.5) {
      const standing = foot.filter((other) => !DOWN(other));
      tally.level = standing.reduce((total, other) => total + volleyShockLevel(world, other), 0) / Math.max(1, standing.length);
      tally.shakenAfter = standing.reduce((total, other) => total + volleyShockShare(world, other), 0) / Math.max(1, standing.length);
    }
    if (plan === 'charge' && opened !== null && charged === null && world.time >= opened + 1.2) {
      giveOrder(world, general, 'charge', { dir: [1, 0] });
      charged = world.time;
    }
    if (tally.contact === null && opened !== null && shot.some((man) => foot.some((other) => !DOWN(other) && Math.hypot(man.x[P.pelvis * 3] - other.x[P.pelvis * 3], man.x[P.pelvis * 3 + 2] - other.x[P.pelvis * 3 + 2]) < 2.2))) {
      tally.contact = Number((world.time - opened).toFixed(1));
      // (How shaken the foot still on their feet are as the lines meet.)
      const standing = foot.filter((other) => !DOWN(other));
      tally.shaken = standing.length ? standing.reduce((total, other) => total + volleyShockShare(world, other), 0) / standing.length : 0;
    }
  }
  for (const event of world.events) {
    if (opened !== null && event.time >= opened && event.time <= opened + 2.5) {
      if (event.kind === 'shot' && event.attacker !== undefined && world.fighters[event.attacker].corner === 'red') {
        tally.shots += 1;
        if (event.defender !== undefined) tally.hits += 1;
      }
      if (event.kind === 'arrow' && world.fighters[event.attacker]?.corner === 'red') tally.hits += 1;
      if (event.kind === 'loosed' && world.fighters[event.attacker]?.corner === 'red') tally.shots += 1;
      if (event.kind === 'nearMiss' && world.fighters[event.fighter].corner === 'blue') flinched.set(event.fighter, Math.max(flinched.get(event.fighter) ?? 0, event.seconds));
    }
  }
  tally.flinched = flinched.size;
  tally.flinchSeconds = flinched.size ? [...flinched.values()].reduce((a, b) => a + b, 0) / flinched.size : 0;
  tally.footDown = foot.filter(DOWN).length;
  tally.footBroke = new Set(world.events.filter((event) => event.kind === 'panic' && world.fighters[event.fighter].corner === 'blue').map((event) => event.fighter)).size;
  tally.footDead = foot.filter((fighter) => fighter.state === 'out' && !fighter.fled).length;
  tally.shotDown = shot.filter(DOWN).length;
  tally.held = tally.footDown > tally.shotDown ? 'shot' : tally.footDown < tally.shotDown ? 'foot' : 'even';
  return tally;
}

/** `spec` (NEAR_MISS, VOLLEY_SHOCK) switched off (nothing noted, nothing felt: the fight as before it) for `run`, then back. */
function without(run, spec = NEAR_MISS) {
  spec.on = false;
  try {
    return run();
  } finally {
    spec.on = true;
  }
}

function sum(rows, field) {
  return rows.reduce((total, row) => total + (row[field] ?? 0), 0);
}

function volley(seeds, only = null, ranges = [5, 14, 25], spec = VOLLEY_SHOCK) {
  const tag = spec === VOLLEY_SHOCK ? 'shock' : 'nm';
  for (const matchup of only === null ? MATCHUPS : [MATCHUPS[only]]) {
    console.log(`\n${matchup.label} (12 v 12, ${seeds} seeds; foot down / shot down, summed; foot broke; won by the shot; contact s; shaken 1.5 s after the volley (its level) and when the lines meet; flinched per volley, mean s):`);
    for (const range of ranges) {
      const cells = [];
      for (const plan of ['charge', 'bare', 'hold']) {
        for (const on of [false, true]) {
          const runs = Array.from({ length: seeds }, (_, index) => (on ? volleyFight(matchup, { range, plan, seed: index + 1 }) : without(() => volleyFight(matchup, { range, plan, seed: index + 1 }), spec)));
          const flinched = sum(runs, 'flinched') / seeds;
          const mean = runs.filter((row) => row.flinched).reduce((total, row) => total + row.flinchSeconds, 0) / Math.max(1, runs.filter((row) => row.flinched).length);
          const won = runs.filter((row) => row.held === 'shot').length;
          cells.push(`${plan.padEnd(6)}${on ? ` +${tag}` : ' '.repeat(tag.length + 2)}: ${sum(runs, 'footDown')}/${sum(runs, 'shotDown')} broke ${sum(runs, 'footBroke')} won ${won}/${seeds} contact ${(sum(runs, 'contact') / seeds).toFixed(1)} s shaken ${(sum(runs, 'shakenAfter') / seeds).toFixed(2)} (level ${(sum(runs, 'level') / seeds).toFixed(1)}) -> ${(sum(runs, 'shaken') / seeds).toFixed(2)}${plan === 'bare' ? '' : ` hits ${(sum(runs, 'hits') / seeds).toFixed(1)}/${(sum(runs, 'shots') / seeds).toFixed(1)} flinched ${flinched.toFixed(1)} (${mean.toFixed(2)} s)`}`);
        }
      }
      console.log(`  ${String(range).padStart(2)} m  ${cells.join('\n        ')}`);
    }
  }
}

function cost() {
  // A big field: 60 shot a side firing at 60 foot, the near misses on and off; the wall time of the fight's first 20 s.
  const matchup = MATCHUPS[0];
  // (Each twice, alternately, the first pair a warm-up: what the near misses add is the second pair's difference.)
  for (const on of [false, true, false, true]) {
    const started = performance.now();
    const run = () => volleyFight(matchup, { range: 20, plan: 'hold', seed: 1, count: 60, seconds: 20 });
    const tally = on ? run() : without(run);
    console.log(`60 v 60, 20 s: near miss ${on ? 'on ' : 'off'} ${((performance.now() - started) / 1000).toFixed(1)} s wall, ${tally.shots} shots in the volley's 2.5 s, ${tally.flinched} flinched`);
  }
}

if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const [what = 'all', seeds = '4', only = null, ranges = '5,14,25'] = process.argv.slice(2);
  const which = only === null || only === 'all' ? null : Number(only);
  if (what === 'passes' || what === 'all') passes();
  if (what === 'volley' || what === 'all') volley(Number(seeds), which, ranges.split(',').map(Number));
  if (what === 'nm') volley(Number(seeds), which, ranges.split(',').map(Number), NEAR_MISS);
  if (what === 'cost' || what === 'all') cost();
}
