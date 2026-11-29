// What great cutting weapons cut off: per bout of each weapon against an ordinary man of regular size (unarmoured,
// lightly armoured, in plate), how many heads came off, how many men were cut in two, how many limbs, and how the cuts
// that landed on the head were taken (at the neck or into the skull) and how much they had against what parting it took.
// Usage: node tools/severs.js [bouts] [seconds] [weapon filter] [opponent filter]

import { thinkAll } from '../src/ai.js';
import { MOVES, STYLES } from '../src/moves.js';
import { advance, boutWinner, createWorld, placeFighter, reachOf, throwPunch } from '../src/physics.js';

export const SEVER_WEAPONS = ['odachi', 'naginata', 'zweihander', 'katana', 'longsword', 'halberd', 'guandao', 'saber', 'wakizashi'];
// The man they face: an ordinary man of regular size with a katana, bare, in a samurai's armour, in a knight's plate.
export const SEVER_OPPONENTS = [['bare', null], ['samurai', 'samurai'], ['knight', 'knight']];
// Both of a size: the swordsman a trained soldier, his man an ordinary one.
export const SWORDSMAN = { name: 'Swordsman', sex: 'male', heightCm: 172, frame: 'medium', age: 28, exercise: 0.7, calories: 3600, skill: 0.6 };
export const ORDINARY_MAN = { name: 'Ordinary man', sex: 'male', heightCm: 172, frame: 'medium', age: 30, exercise: 0.45, calories: 2900 };

const LIMBS = new Set(['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle']);

export function severCounts(style, outfit, bouts = 10, seconds = 60) {
  const row = { style, outfit: outfit ?? 'bare', bouts, seconds: 0, heads: 0, halves: 0, limbs: 0, cuts: 0, headCuts: 0, neckCuts: 0, skullCuts: 0, neckJ: [], neckNeeds: [], wins: 0 };
  for (let bout = 0; bout < bouts; bout += 1) {
    const blue = { ...ORDINARY_MAN, style: 'katana', ...(outfit ? { outfit: { kind: outfit, design: 0 } } : {}) };
    const world = createWorld([{ ...SWORDSMAN, style }, blue], { seed: 700 + bout });
    let elapsed = 0;
    while (elapsed < seconds && !boutWinner(world)) {
      advance(world, 1, (current, dt) => thinkAll(current, dt));
      elapsed += 1;
    }
    row.seconds += elapsed;
    if (boutWinner(world) === 'red') row.wins += 1;
    const red = world.fighters[0].id;
    for (const event of world.events) {
      if (event.attacker !== red) continue;
      if (event.kind === 'severed') {
        if (event.joint === 'neck') row.heads += 1;
        else if (event.trunk) row.halves += 1;
        else if (LIMBS.has(event.joint)) row.limbs += 1;
      }
      if (event.kind === 'landed' && event.weapon && event.cut > 20) row.cuts += 1;
      if (event.kind === 'landed' && event.weapon && event.target === 'head' && event.cut > 0.5) {
        row.headCuts += 1;
        if (event.section === 'neck') {
          row.neckCuts += 1;
          row.neckJ.push(event.cut);
          row.neckNeeds.push(event.sectionJ);
        } else row.skullCuts += 1;
      }
    }
  }
  return row;
}

/**
 * Clean blows: each of the weapon's swung cuts thrown at an unarmed man standing in a loose guard (he does not move), at the
 * head and the body, from a spread of distances about the weapon's reach and with him turned a little either way: of the
 * blows that landed with the edge, how many took the head, cut him in two, or took a limb.
 */
export function cleanHits(style, outfit = null, { distances = [0.8, 0.9, 1, 1.1], turns = [-0.5, -0.25, 0, 0.25, 0.5] } = {}) {
  const row = { style, outfit: outfit ?? 'bare', blows: 0, landed: 0, heads: 0, halves: 0, limbs: 0, headCuts: 0, neckCuts: 0, best: { head: 0, trunk: 0 } };
  const moves = Object.keys(STYLES[style].attacks).filter((name) => MOVES[name].path === 'blade' && MOVES[name].mode === 'swing');
  let seed = 1;
  for (const move of moves) {
    for (const zone of MOVES[move].zones.filter((each) => each === 'head' || each === 'body')) {
      for (const share of distances) {
        for (const turn of turns) {
          const world = createWorld([{ ...SWORDSMAN, style }, { ...ORDINARY_MAN, style: 'street', ...(outfit ? { outfit: { kind: outfit, design: 0 } } : {}) }], { seed: seed++ });
          const [attacker, target] = world.fighters;
          const distance = reachOf(attacker) * share;
          placeFighter(attacker, -distance / 2, 0);
          placeFighter(target, distance / 2, 0);
          target.yaw += turn;
          advance(world, 0.8);
          world.events.length = 0;
          throwPunch(world, attacker, move, zone);
          advance(world, MOVES[move].duration + 0.3);
          row.blows += 1;
          const hit = world.events.find((event) => event.attacker === attacker.id && event.kind === 'landed' && event.weapon && event.cut > 0.5);
          if (!hit) continue;
          row.landed += 1;
          if (hit.target === 'head') {
            row.headCuts += 1;
            if (hit.section === 'neck') row.neckCuts += 1;
          }
          if (hit.target === 'head' || hit.target === 'trunk') row.best[hit.target] = Math.max(row.best[hit.target], hit.cut);
          for (const event of world.events) {
            if (event.kind !== 'severed' || event.fighter !== target.id) continue;
            if (event.joint === 'neck') row.heads += 1;
            else if (event.trunk) row.halves += 1;
            else row.limbs += 1;
          }
        }
      }
    }
  }
  return row;
}

const mean = (list) => (list.length ? list.reduce((sum, value) => sum + value, 0) / list.length : 0);

if (import.meta.url === `file://${process.argv[1]}`) {
  const bouts = Number(process.argv[2] ?? 10);
  const seconds = Number(process.argv[3] ?? 60);
  const weapons = process.argv[4] ? SEVER_WEAPONS.filter((style) => process.argv[4].split(',').includes(style)) : SEVER_WEAPONS;
  const opponents = process.argv[5] ? SEVER_OPPONENTS.filter(([name]) => process.argv[5].split(',').includes(name)) : SEVER_OPPONENTS;
  // (`clean` for the bouts' count: the clean blows only.)
  if (process.argv[2] === 'clean') {
    for (const [name, outfit] of opponents) {
      for (const style of weapons) {
        const row = cleanHits(style, outfit);
        console.log(`${`${style} v ${name}`.padEnd(22)} ${String(row.landed).padStart(3)}/${row.blows} cut | heads ${row.heads} halves ${row.halves} limbs ${row.limbs} | head cuts ${row.headCuts} (neck ${row.neckCuts}) | best cut head ${row.best.head.toFixed(0)} J trunk ${row.best.trunk.toFixed(0)} J`);
      }
    }
    process.exit(0);
  }
  for (const [name, outfit] of opponents) {
    for (const style of weapons) {
      const row = severCounts(style, outfit, bouts, seconds);
      const per = (count) => (count / row.bouts).toFixed(2);
      console.log(`${`${style} v ${name}`.padEnd(22)} ${(row.seconds / row.bouts).toFixed(0).padStart(3)} s won ${row.wins}/${row.bouts} | heads ${per(row.heads)} halves ${per(row.halves)} limbs ${per(row.limbs)} cuts ${per(row.cuts)} /bout | head cuts ${row.headCuts} (neck ${row.neckCuts}, skull ${row.skullCuts}) neck cut ${mean(row.neckJ).toFixed(0)} J vs ${mean(row.neckNeeds).toFixed(0)} J`);
    }
  }
}
