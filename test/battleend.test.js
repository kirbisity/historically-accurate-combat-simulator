import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normaliseInputs } from '../src/body.js';
import { AI, exchangeFear, numbersNerve, thinkAll } from '../src/ai.js';
import { BATTLE_END, battleTimeLimit, concludeBattle, judgeBattle, momentumOf } from '../src/battleend.js';
import { createWorld, placeFighter } from '../src/physics.js';
import { applyAction } from '../src/sim.js';

const man = (corner) => ({ inputs: normaliseInputs({ name: 'x', sex: 'male', heightCm: 170, weightKg: 65, age: 28, style: 'spear', outfit: { kind: 'mingGarrison', design: 0 } }), corner });

/** `red` men against `blue`, in two lines facing each other. */
function battle(red, blue, rules = {}) {
  const world = createWorld([...Array(red).fill('red'), ...Array(blue).fill('blue')].map(man), { seed: 3, arena: { halfX: 20, halfZ: 12 }, rules });
  for (const corner of ['red', 'blue']) {
    world.fighters.filter((fighter) => fighter.corner === corner).forEach((fighter, index) => placeFighter(fighter, corner === 'red' ? -3 : 3, index - 3));
  }
  return world;
}
const side = (world, corner) => world.fighters.filter((fighter) => fighter.corner === corner);

/** Judged as the battle goes: `seconds` more of world time, a judgment each half second; the last judgment. */
function judgeFor(world, seconds) {
  let verdict = null;
  for (let t = 0; t < seconds; t += 0.5) {
    world.time += 0.5;
    verdict = judgeBattle(world);
  }
  return verdict;
}

test('a side with nobody still fighting is defeated after the hold, and the verdict comes only after the defeat stands', () => {
  const world = battle(6, 6);
  assert.equal(judgeBattle(world), null, 'both sides fighting: undecided');
  // Every blue broken and running (on their feet, in the battle still).
  for (const fighter of side(world, 'blue')) fighter.panicked = true;
  assert.equal(judgeBattle(world), null, 'just broken: not yet');
  judgeFor(world, BATTLE_END.holdFor + 0.5);
  assert.equal(world.verdict ?? null, null, 'the defeat is not the verdict');
  assert.deepEqual([world.verdictPending?.winner, world.verdictPending?.how], ['red', 'collapsed']);
  assert.equal(judgeFor(world, BATTLE_END.confirmFor - 1), null, 'inside the confirmation: still pending');
  const verdict = judgeFor(world, 1.5);
  assert.deepEqual([verdict?.winner, verdict?.how], ['red', 'collapsed']);
  assert.equal(world.verdictPending, null);
  // Decided is kept: a runner who rallies now does not undo it.
  for (const fighter of side(world, 'blue')) fighter.panicked = false;
  assert.equal(judgeFor(world, 5).winner, 'red');
});

test('an early break with nobody down is undone when the runners rally; the defeat may come again for the other side', () => {
  const world = battle(6, 6);
  for (const fighter of side(world, 'blue')) fighter.panicked = true;
  judgeFor(world, BATTLE_END.holdFor + 0.5);
  assert.equal(world.verdictPending?.winner, 'red');
  // They rally: back in the fight, the exchange even (nobody down).
  for (const fighter of side(world, 'blue')) fighter.panicked = false;
  assert.equal(judgeFor(world, BATTLE_END.confirmFor + 5), null, 'rallied: no verdict');
  assert.equal(world.verdictPending, null, 'the defeat cleared');
  assert.equal(world.verdictLog.cleared, 1);
  // Now red breaks: a reversal.
  for (const fighter of side(world, 'red')) fighter.panicked = true;
  judgeFor(world, BATTLE_END.holdFor + 0.5);
  assert.equal(world.verdictPending?.winner, 'blue');
  assert.equal(world.verdictLog.reversed, 1);
  assert.equal(judgeFor(world, BATTLE_END.confirmFor + 1)?.winner, 'blue');
});

test('a man getting up past the strict remnant does not clear a defeat: the loosened lines are the hysteresis', () => {
  const world = battle(10, 10);
  const blues = side(world, 'blue');
  // One blue of ten still fighting (<= 15%), against ten: the defeat after the hold.
  for (const fighter of blues.slice(1)) fighter.state = 'out';
  judgeFor(world, BATTLE_END.holdFor + 0.5);
  assert.equal(world.verdictPending?.winner, 'red');
  // A second man gets up (two of ten: past the remnant, inside the loosened 22%): the defeat stands.
  blues[1].state = 'up';
  judgeFor(world, 2);
  assert.equal(world.verdictPending?.winner, 'red');
  // Five stand again: rallied, cleared.
  for (const fighter of blues.slice(2, 5)) fighter.state = 'up';
  judgeFor(world, 1);
  assert.equal(world.verdictPending, null);
});

test('the player concludes a standing defeat at once; with none, there is nothing to conclude', () => {
  const world = battle(6, 6);
  assert.equal(concludeBattle(world), null);
  for (const fighter of side(world, 'blue')) fighter.panicked = true;
  judgeFor(world, BATTLE_END.holdFor + 0.5);
  // (As the page sends it, in the worker or not: sim.js's 'conclude' action.)
  const verdict = applyAction(world, { kind: 'conclude' }, null);
  assert.deepEqual([verdict?.winner, verdict?.concluded], ['red', true]);
  assert.equal(judgeBattle(world), verdict);
  assert.equal(concludeBattle(world), verdict, 'concluded once');
});

test('at the time limit the side with more momentum holds the field; near even, a draw', () => {
  // (The lines met at the start: the limit counts from first contact.)
  const even = battle(5, 5);
  even.contactAt = 0;
  even.time = BATTLE_END.timeLimit;
  assert.deepEqual([judgeBattle(even).winner, judgeBattle(even).how], [null, 'time']);
  const uneven = battle(5, 5);
  side(uneven, 'red')[0].state = 'out';
  side(uneven, 'red')[1].panicked = true;
  uneven.contactAt = 0;
  uneven.time = BATTLE_END.timeLimit;
  assert.equal(judgeBattle(uneven).winner, 'blue');
  // Near even in strength left, but red has been cut down lately three for one: blue's momentum.
  const killing = battle(10, 10, { noStandards: true });
  thinkAll(killing, 0.01);
  for (const fighter of side(killing, 'red').slice(7)) fighter.state = 'out';
  for (const fighter of side(killing, 'blue').slice(9)) fighter.state = 'out';
  thinkAll(killing, 0.01);
  assert.ok(momentumOf(killing, 'blue') > 0 && momentumOf(killing, 'red') < 0);
  // (The limit now: the exchange is of the last half-minute, forgotten by five minutes on.)
  killing.contactAt = killing.time - BATTLE_END.timeLimit;
  killing.timeLimit = killing.time;
  assert.equal(judgeBattle(killing).winner, 'blue');
});

test('the time limit counts from first contact, so a long approach never eats the fight', () => {
  const world = battle(5, 5);
  // Six metres apart: not in contact; at the old limit, nothing yet.
  world.time = BATTLE_END.timeLimit;
  assert.equal(judgeBattle(world), null, 'no contact: not judged at the limit');
  assert.equal(battleTimeLimit(world), BATTLE_END.timeLimit + BATTLE_END.approachMost);
  // The lines meet: the limit is a full timeLimit from now.
  for (const fighter of side(world, 'blue')) placeFighter(fighter, -1.5, fighter.id - 8);
  const met = (world.time += BATTLE_END.contactEvery);
  assert.equal(judgeBattle(world), null);
  assert.equal(world.contactAt, met);
  assert.equal(battleTimeLimit(world), met + BATTLE_END.timeLimit);
  world.time = met + BATTLE_END.timeLimit;
  assert.equal(judgeBattle(world)?.how, 'time');
  // A world's own limit (a march written in) is never cut short.
  const marched = battle(5, 5);
  marched.timeLimit = 500;
  marched.contactAt = 10;
  assert.equal(battleTimeLimit(marched), 500);
});

test('a duel and a small fight end only with their last man, as before', () => {
  const duel = createWorld([man('red'), man('blue')], { seed: 1 });
  duel.fighters[1].panicked = true;
  duel.time = BATTLE_END.timeLimit + 10;
  assert.equal(judgeBattle(duel), null, 'a man broken in a duel is still in it; no time limit');
  duel.fighters[1].state = 'out';
  assert.equal(judgeBattle(duel).winner, 'red');
});

test('outnumbered on the field, a man is a little less sure of himself, the less with each doubling; heads alone never break him', () => {
  const world = battle(6, 6, { noStandards: true });
  thinkAll(world, 0.01);
  assert.equal(numbersNerve(world, 'red', 'blue'), 0, 'even: nothing');
  for (const fighter of side(world, 'red').slice(3)) fighter.state = 'out';
  thinkAll(world, 0.01);
  const two = numbersNerve(world, 'red', 'blue');
  assert.ok(two < 0 && two > -AI.numbers.most * 0.6, `two to one: ${two.toFixed(2)}`);
  assert.ok(Math.abs(numbersNerve(world, 'blue', 'red') + two) < 1e-9, 'the side that outnumbers as much the bolder');
  for (const fighter of side(world, 'red').slice(1)) fighter.state = 'out';
  thinkAll(world, 0.01);
  const six = numbersNerve(world, 'red', 'blue');
  assert.ok(six < two && six > -AI.numbers.most, `six to one: ${six.toFixed(2)}, worse, never past the most`);
  assert.ok(six - two > two, 'each doubling counts less than the one before');
});

test('the exchange: a side losing men faster than it kills them fears it, the other is steadied; trading even, nobody', () => {
  const world = battle(10, 10, { noStandards: true });
  thinkAll(world, 0.01);
  const [red] = side(world, 'red');
  const [blue] = side(world, 'blue');
  assert.equal(exchangeFear(world, red), 0, 'nobody down: nothing');
  // Three for three: even.
  for (const fighter of [...side(world, 'red').slice(7), ...side(world, 'blue').slice(7)]) fighter.state = 'out';
  thinkAll(world, 0.01);
  assert.equal(exchangeFear(world, red), 0, 'three for three: nothing');
  // Six of red for those three of blue, and on: red fears, blue is steadied.
  for (const fighter of side(world, 'red').slice(1, 7)) fighter.state = 'out';
  thinkAll(world, 0.01);
  assert.ok(exchangeFear(world, red) > AI.exchange.fear * 0.4, `nine for three: ${exchangeFear(world, red).toFixed(2)}`);
  assert.ok(exchangeFear(world, blue) < 0, `the winners steadied: ${exchangeFear(world, blue).toFixed(2)}`);
  // Long after, with nobody else going down, it is forgotten.
  world.time += AI.exchange.halfLife * 6;
  thinkAll(world, 0.01);
  assert.ok(exchangeFear(world, red) < AI.exchange.fear * 0.1, `long after: ${exchangeFear(world, red).toFixed(2)}`);
});

test('a side whose assault is spent is defeated, though more than a remnant still stands', () => {
  const world = battle(10, 10);
  const blues = side(world, 'blue');
  // Sized up as they came to the field (what each side came with).
  thinkAll(world, 0.01);
  // Two of ten standing: past the remnant (15%), but a fifth of its strength against all of red's.
  for (const fighter of blues.slice(2)) fighter.state = 'out';
  judgeFor(world, BATTLE_END.holdFor + 0.5);
  assert.equal(world.verdictPending?.winner, 'red');
  assert.deepEqual([judgeFor(world, BATTLE_END.confirmFor + 0.5)?.winner, world.verdict?.how], ['red', 'collapsed']);
  // Three of ten standing is still a fight.
  const fighting = battle(10, 10);
  thinkAll(fighting, 0.01);
  for (const fighter of side(fighting, 'blue').slice(3)) fighter.state = 'out';
  judgeFor(fighting, BATTLE_END.holdFor + 0.5);
  assert.equal(fighting.verdictPending ?? null, null);
});

test('one broken man running is chased by the few near him, not by the whole army', () => {
  const world = battle(8, 6);
  const blues = side(world, 'blue');
  for (const fighter of blues.slice(1)) fighter.state = 'out';
  blues[0].panicked = true;
  for (let step = 0; step < 5; step += 1) thinkAll(world, 0.01);
  const after = side(world, 'red').filter((fighter) => fighter.focus === blues[0].id).length;
  assert.ok(after >= 1 && after <= AI.pursuit.chasers, `${after} chase him`);
  // Rallied, he is a man to fight again: anyone near may go for him.
  blues[0].panicked = false;
  for (let step = 0; step < 5; step += 1) thinkAll(world, 0.01);
  assert.ok(side(world, 'red').filter((fighter) => fighter.focus === blues[0].id).length > AI.pursuit.chasers);
});
