// The Deadliest Warrior screen's Random fight (spec goal 15): two roster fighters of about the same cost and the same
// period, drawn by weight, not evenly (never two of one unit: the knight in England's look against the knight in France's).
// Half the draws are two medieval-era fighters of different factions (factions.js; the match the
// game is best loved for), a fifth two ring fighters, a tenth two gladiators, the rest any two that pass the rules.
// A pair is only ever matched on cost and period: strength is left to the bout, so a Random fight can still be a mismatch
// of skill, as the real ones were.

import { manCost } from './armycost.js';
import { fightingEraOf } from './eras.js';
import { WARRIORS } from './roster.js';

/** How often each kind of pair is drawn (they add up to one). */
export const FIGHT_WEIGHTS = { medievalCross: 0.5, ring: 0.2, gladiators: 0.1, any: 0.2 };

/** How far apart two fighters' costs may be: the dearer is at most this much more than the cheaper (a 30% band). */
export const COST_BAND = 0.3;

// The eras the "medieval" draw covers: the 14th-16th centuries and the edges of them (eras.js).
const MEDIEVAL_ERAS = ['medieval', 'earlyModern'];

// Which pairs each kind of draw may take, beyond the cost and period rules every pair must pass.
const KINDS = {
  medievalCross: (a, b) => MEDIEVAL_ERAS.includes(a.era) && a.warrior.faction !== b.warrior.faction,
  ring: (a, b) => a.warrior.faction === 'ring' && b.warrior.faction === 'ring',
  gladiators: (a, b) => a.warrior.faction === 'gladiators' && b.warrior.faction === 'gladiators',
  any: () => true,
};

/** Whether two fighters are of about the same cost and in the same period (any pair a Random fight gives passes this). */
export function fairPair(a, b, costOf = (warrior) => manCost(warrior.inputs).total) {
  const [low, high] = [costOf(a), costOf(b)].sort((x, y) => x - y);
  return fightingEraOf(a.inputs) === fightingEraOf(b.inputs) && high <= low * (1 + COST_BAND);
}

// Every valid pair of each kind for a roster, worked out once (the roster is fixed once the page has loaded).
const pairTables = new WeakMap();
function pairsOf(roster) {
  if (pairTables.has(roster)) return pairTables.get(roster);
  const men = roster.map((warrior) => ({ warrior, era: fightingEraOf(warrior.inputs), cost: manCost(warrior.inputs).total }));
  const table = Object.fromEntries(Object.keys(KINDS).map((kind) => [kind, []]));
  for (let i = 0; i < men.length; i += 1) {
    for (let j = i + 1; j < men.length; j += 1) {
      const [a, b] = [men[i], men[j]];
      const [low, high] = a.cost <= b.cost ? [a.cost, b.cost] : [b.cost, a.cost];
      if (a.era !== b.era || high > low * (1 + COST_BAND) || (a.warrior.unit ?? a.warrior.key) === (b.warrior.unit ?? b.warrior.key)) continue;
      for (const [kind, allows] of Object.entries(KINDS)) if (allows(a, b)) table[kind].push([a.warrior, b.warrior]);
    }
  }
  pairTables.set(roster, table);
  return table;
}

/**
 * One draw: the kind of pair the weights gave (`kind`) or `any` where that kind has no pair to give, and the two fighters
 * (`pair`, in a random order; null for a roster with no fair pair at all). `random`: a function giving a number in [0, 1), so a seed gives the same draw.
 */
export function randomDraw(random = Math.random, roster = WARRIORS) {
  const table = pairsOf(roster);
  let roll = random();
  let kind = 'any';
  for (const [name, weight] of Object.entries(FIGHT_WEIGHTS)) {
    kind = name;
    roll -= weight;
    if (roll < 0) break;
  }
  // (A kind with no valid pair falls through to any two that pass the rules.)
  if (!table[kind].length) kind = 'any';
  const pairs = table[kind];
  if (!pairs.length) return { kind, pair: null };
  const pair = pairs[Math.min(pairs.length - 1, Math.floor(random() * pairs.length))];
  return { kind, pair: random() < 0.5 ? [pair[0], pair[1]] : [pair[1], pair[0]] };
}

/** Two roster fighters for a Random fight: [warriorA, warriorB]. */
export const randomPair = (random = Math.random, roster = WARRIORS) => randomDraw(random, roster).pair;
