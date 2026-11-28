import { test } from 'node:test';
import assert from 'node:assert/strict';
import { battleCounts, barLayout } from '../src/battlebar.js';
import { battleTally } from '../src/battletally.js';
import { CUSTOM_BATTLE, customSetup, settleBattle } from '../src/custombattle.js';
import { knockOut } from '../src/physics.js';
import { createSim, simLevel } from '../src/sim.js';

const sideOf = (world, corner) => world.fighters.filter((fighter) => fighter.corner === corner);

/** A custom battle in Battle Mode, `count` a side (knights against ashigaru spears), the first red man played. */
function customWorld(count = 20) {
  const block = (unit, x) => Array.from({ length: count }, (_, index) => ({ unit, at: [x + (index % 2) * (x < 0 ? -1.2 : 1.2), (Math.floor(index / 2) - count / 4) * 1.1] }));
  const battle = settleBattle({ map: 'field', factions: { red: 'knights', blue: 'japanese' }, sides: { red: { men: block('plate', -6) }, blue: { men: block('ashigaruSpear', 6) } } });
  const setup = { mode: 'level', scenario: CUSTOM_BATTLE.key, muster: customSetup(battle), seed: 4, place: 'field', general: { corner: 'red', index: 0 }, battleMode: true };
  const level = simLevel(setup);
  const cast = level.cast();
  setup.entries = ['red', 'blue'].flatMap((corner) => cast[corner].map((inputs) => ({ inputs, corner })));
  return createSim(setup, level);
}

/** `victim` put out by `attacker`, as a blow that kills does (physics.js knockOut: the event and the state). */
const kill = (world, victim, attacker, kind = 'killed') => knockOut(world, victim, { time: world.time, attacker: attacker.id, effects: [] }, 'is struck down', kind);

test('a fresh custom battle: every man fit, nobody lost, the guards counted in each side\'s start', () => {
  const world = customWorld(20);
  const counts = battleCounts(world, 'red');
  // (20 a side and two guards each: one for every ten men, battlegeneral.js guardCount.)
  assert.equal(counts.mine.start, sideOf(world, 'red').length);
  assert.equal(counts.mine.start, 22);
  assert.equal(counts.theirs.start, 22);
  for (const side of [counts.mine, counts.theirs]) assert.deepEqual([side.fit, side.lost, side.dead], [side.start, 0, 0]);
  assert.equal(counts.kills, 0);
});

test('lost is one number: three enemies put out and one fled make four lost, three of them dead', () => {
  const world = customWorld(20);
  const [me] = sideOf(world, 'red');
  const blue = sideOf(world, 'blue');
  for (const man of blue.slice(0, 3)) kill(world, man, me);
  Object.assign(blue[3], { fled: true, dormant: true });
  const counts = battleCounts(world, 'red', new Set([me.id]));
  assert.equal(counts.theirs.lost, 4);
  assert.equal(counts.theirs.dead, 3);
  assert.equal(counts.theirs.fit, counts.theirs.start - 4);
  // The summary's count, the same men: its killed are the bar's dead, its still standing the bar's fit.
  const tally = battleTally(world);
  assert.equal(tally.blue.killed, counts.theirs.dead);
  assert.equal(tally.blue.standing, counts.theirs.fit);
  // Broken and running is lost too, though he is still on the field.
  blue[4].panicked = true;
  assert.equal(battleCounts(world, 'red').theirs.lost, 5);
});

test('the player\'s side is always "mine": playing blue, the bar reads from blue\'s side', () => {
  const world = customWorld(20);
  kill(world, sideOf(world, 'red')[5], sideOf(world, 'blue')[0]);
  const counts = battleCounts(world, 'blue');
  assert.deepEqual([counts.mine.lost, counts.theirs.lost], [0, 1]);
});

test('an enemy side all fled: none fit, and the bar\'s widths stay finite', () => {
  const world = customWorld(20);
  for (const man of sideOf(world, 'blue')) Object.assign(man, { fled: true, dormant: true });
  const counts = battleCounts(world, 'red');
  assert.equal(counts.theirs.fit, 0);
  assert.equal(counts.theirs.lost, counts.theirs.start);
  assert.equal(counts.theirs.dead, 0, 'fled, not dead');
  const layout = barLayout(counts);
  const values = (bar) => [...Object.values(bar.mine), ...Object.values(bar.theirs), bar.front];
  for (const value of values(layout)) assert.ok(Number.isFinite(value), `${value} finite`);
  // The front at the enemy's end: the whole bar the player's side, the enemy's part nothing wide.
  assert.equal(layout.front, 100);
  assert.equal(layout.mine.width, 100);
  assert.equal(layout.mine.fit, 100);
  assert.deepEqual([layout.theirs.width, layout.theirs.fit, layout.theirs.hurt, layout.theirs.dead], [0, 0, 0, 0]);
  // Nobody fit on either side: each side keeps its men's share.
  const nobodyFit = barLayout({ mine: { start: 30, fit: 0, lost: 30, dead: 10 }, theirs: { start: 10, fit: 0, lost: 10, dead: 0 }, kills: 0 });
  for (const value of values(nobodyFit)) assert.ok(Number.isFinite(value));
  assert.equal(nobodyFit.front, 75);
  // An empty field (no men at all): nothing divides by nought.
  const none = barLayout({ mine: { start: 0, fit: 0, lost: 0, dead: 0 }, theirs: { start: 0, fit: 0, lost: 0, dead: 0 }, kills: 0 });
  for (const value of values(none)) assert.ok(Number.isFinite(value));
});

test('the bar: at the start each side as wide as its men, the front where their fit meet', () => {
  const layout = barLayout({ mine: { start: 120, fit: 120, lost: 0, dead: 0 }, theirs: { start: 160, fit: 160, lost: 0, dead: 0 }, kills: 0 });
  const share = (n) => (n / 280) * 100;
  assert.ok(Math.abs(layout.front - share(120)) < 1e-9);
  assert.ok(Math.abs(layout.mine.tick - share(10)) < 1e-9, 'a tick every ten men');
  assert.ok(Math.abs(layout.theirs.tick - share(10)) < 1e-9);
});

test('the bar as the fight turns: the front pushed by the fit, the dead outermost, each part its side\'s share', () => {
  // The mock-up's moment (E): 84 of 120 fit, 22 dead; 96 of 160 fit, 43 dead.
  const layout = barLayout({ mine: { start: 120, fit: 84, lost: 36, dead: 22 }, theirs: { start: 160, fit: 96, lost: 64, dead: 43 }, kills: 7 });
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  assert.ok(near(layout.front, (84 / 180) * 100), 'the fit men\'s share');
  assert.ok(near(layout.mine.width, layout.front) && near(layout.theirs.width, 100 - layout.front));
  for (const [side, counts] of [[layout.mine, [84, 14, 22, 120]], [layout.theirs, [96, 21, 43, 160]]]) {
    const [fit, hurt, dead, start] = counts;
    assert.ok(near(side.fit, (fit / start) * side.width) && near(side.hurt, (hurt / start) * side.width) && near(side.dead, (dead / start) * side.width));
    assert.ok(near(side.fit + side.hurt + side.dead, side.width), 'the parts fill the side');
  }
  // The enemy losing more: the front moves on towards them.
  const later = barLayout({ mine: { start: 120, fit: 84, lost: 36, dead: 22 }, theirs: { start: 160, fit: 50, lost: 110, dead: 80 }, kills: 9 });
  assert.ok(later.front > layout.front);
});

test('by your hand: only the men played this battle, only enemies, each man counted once to the first blow that finished him', () => {
  const world = customWorld(20);
  const [general, soldier, other] = sideOf(world, 'red');
  const blue = sideOf(world, 'blue');
  kill(world, blue[0], general);
  kill(world, blue[1], general, 'knockout');
  kill(world, blue[2], soldier);
  kill(world, blue[3], other);
  // Finished again where he lay (a second blow on a man already out): still the first man's.
  kill(world, blue[0], other);
  // One of his own: no kill of an enemy.
  kill(world, sideOf(world, 'red')[6], general);
  assert.equal(battleCounts(world, 'red', new Set([general.id])).kills, 2, 'the general\'s: one killed, one knocked cold');
  assert.equal(battleCounts(world, 'red', new Set([general.id, soldier.id])).kills, 3, 'and the man he woke as after the hand-off');
  assert.equal(battleCounts(world, 'red').kills, 0, 'nobody played (watched): no kills');
});

test('the counts follow the events as they come: a later death is counted on the next read', () => {
  const world = customWorld(20);
  const [me] = sideOf(world, 'red');
  const blue = sideOf(world, 'blue');
  kill(world, blue[0], me);
  assert.equal(battleCounts(world, 'red', new Set([me.id])).kills, 1);
  kill(world, blue[1], me);
  assert.equal(battleCounts(world, 'red', new Set([me.id])).kills, 2);
  assert.equal(battleCounts(world, 'red', new Set([me.id])).theirs.dead, 2);
});

test('the same list of events emptied and grown again past where it was read: read again from the start, nothing skipped', () => {
  const world = customWorld(20);
  const [me] = sideOf(world, 'red');
  const blue = sideOf(world, 'blue');
  kill(world, blue[0], me);
  kill(world, blue[1], me);
  assert.equal(battleCounts(world, 'red', new Set([me.id])).kills, 2);
  // (Emptied in place, then as many blows and three kills by another man: longer than before, the player's two gone with the old list.)
  const other = sideOf(world, 'red')[1];
  const before = world.events.length;
  world.events.length = 0;
  for (let index = 0; index < before; index += 1) world.events.push({ kind: 'landed', fighter: blue[9].id, attacker: other.id, time: world.time });
  for (const man of blue.slice(2, 5)) world.events.push({ kind: 'killed', fighter: man.id, attacker: other.id, time: world.time });
  assert.equal(battleCounts(world, 'red', new Set([me.id])).kills, 0);
  assert.equal(battleCounts(world, 'red', new Set([other.id])).kills, 3);
});
