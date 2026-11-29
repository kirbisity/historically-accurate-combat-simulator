// The Deadliest Warrior screen's Random fight (spec goal 15): weighted kinds of pair, every pair of about the same cost and
// the same period, a medieval pair always of two factions, and the same seed always the same draw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { manCost } from '../src/armycost.js';
import { fightingEraOf } from '../src/eras.js';
import { ERAS, tierOf } from '../tools/ratings.js';
import { COST_BAND, FIGHT_WEIGHTS, fairPair, randomDraw, randomPair } from '../src/randomfight.js';
import { WARRIORS } from '../src/roster.js';
import { seededRandom } from '../src/physics.js';

const DRAWS = 2000;
const draws = (seed, count = DRAWS) => {
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => randomDraw(random));
};

test('the kinds of pair come by weight, to within five points over 2000 seeded draws', () => {
  const made = draws(2026);
  for (const [kind, weight] of Object.entries(FIGHT_WEIGHTS)) {
    const share = made.filter((draw) => draw.kind === kind).length / DRAWS;
    assert.ok(Math.abs(share - weight) <= 0.05, `${kind}: ${share} against ${weight}`);
  }
});

test('every pair is of about the same cost and the same period', () => {
  for (const { pair: [a, b] } of draws(7)) {
    assert.notEqual(a.key, b.key, 'two different men');
    const [low, high] = [manCost(a.inputs).total, manCost(b.inputs).total].sort((x, y) => x - y);
    assert.ok(high <= low * (1 + COST_BAND) + 1e-9, `${a.key} ${b.key}: ${low} to ${high}`);
    assert.equal(fightingEraOf(a.inputs), fightingEraOf(b.inputs), `${a.key} ${b.key} in one era`);
    assert.equal(tierOf(a).era, tierOf(b).era, 'the rating tool agrees on the era');
    assert.ok(fairPair(a, b));
  }
  assert.equal(ERAS.byFaction.knights, 'medieval', 'the tool still carries the era table');
});

test('each kind is what it says: medieval pairs of two factions, ring pairs of the ring, gladiators of the arena', () => {
  const made = draws(11);
  const medieval = made.filter((draw) => draw.kind === 'medievalCross');
  assert.ok(medieval.length > 800);
  for (const { pair: [a, b] } of medieval) {
    assert.notEqual(a.faction, b.faction, `${a.key} and ${b.key} are of one faction`);
    for (const man of [a, b]) assert.ok(['medieval', 'earlyModern'].includes(fightingEraOf(man.inputs)), `${man.key} is not medieval-era`);
  }
  for (const { pair } of made.filter((draw) => draw.kind === 'ring')) assert.ok(pair.every((man) => man.faction === 'ring'));
  for (const { pair } of made.filter((draw) => draw.kind === 'gladiators')) assert.ok(pair.every((man) => man.faction === 'gladiators'));
});

test('the same seed gives the same pairs, and the two corners both take their turn at either end', () => {
  const keys = (seed) => Array.from({ length: 50 }, ((random) => () => randomPair(random).map((man) => man.key).join('/'))(seededRandom(seed)));
  assert.deepEqual(keys(5), keys(5));
  assert.notDeepEqual(keys(5), keys(6));
  const firsts = new Set(draws(3, 300).filter((draw) => draw.kind === 'ring').map((draw) => draw.pair[0].key));
  assert.ok(firsts.size > 4, 'a ring fighter is not always the same corner');
});

test('a kind with no pair to give falls through to any two that pass the rules', () => {
  // A roster of two men of one faction, fair to each other: no medieval cross pair, no ring, no gladiators, so every draw is `any`.
  const knights = WARRIORS.filter((warrior) => warrior.faction === 'knights');
  const [first, second] = knights.flatMap((a) => knights.filter((b) => b !== a && fairPair(a, b)).map((b) => [a, b]))[0];
  const random = seededRandom(1);
  for (let round = 0; round < 40; round += 1) {
    const draw = randomDraw(random, [first, second]);
    assert.equal(draw.kind, 'any');
    assert.deepEqual(draw.pair.map((man) => man.key).sort(), [first.key, second.key].sort());
  }
  // (And a roster with no fair pair at all gives no pair, not a throw.)
  assert.equal(randomDraw(random, [first]).pair, null);
});
