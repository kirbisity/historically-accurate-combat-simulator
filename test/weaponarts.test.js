import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from '../src/body.js';
import { MOVES, STYLES } from '../src/moves.js';
import { advance, createWorld, placeFighter, throwPunch } from '../src/physics.js';
import { contextAction, directFighter, doAction, newOrders } from '../src/control.js';
import { WEAPONS } from '../src/weapons.js';
import { ARTS, artBlocked, artOf, artPrimed, artReady, feelAdrenaline, startArt } from '../src/weaponarts.js';
import { strikeAt } from '../tools/weapon-strikes.js';

/** The player (red, `style`) and a man before him `distance` m off, settled; the orders drive red, nobody thinks for blue. */
function bout(style, distance = 1.5) {
  const world = createWorld([{ ...PRESETS.contender, style }, { ...PRESETS.contender, style: 'boxing' }], { seed: 1 });
  const [me, him] = world.fighters;
  placeFighter(me, -distance / 2, 0);
  placeFighter(him, distance / 2, 0);
  const orders = newOrders();
  const step = (seconds) => advance(world, seconds, (current, dt) => directFighter(current, me, orders, dt));
  step(0.5);
  return { world, me, him, orders, step };
}

test('weapon arts: none below the adrenaline it wants; offered and made above it', () => {
  const { world, me, orders, step } = bout('katana');
  assert.equal(artOf(me), 'artIai');
  me.adrenaline = ARTS.ready - 0.1;
  assert.equal(artReady(me), false);
  assert.equal(artPrimed(me), false, 'its button not shown');
  assert.equal(startArt(world, me), false);
  assert.equal(me.punch, null);

  me.adrenaline = ARTS.ready + 0.15;
  assert.equal(artReady(me), true);
  assert.notEqual(contextAction(world, me), 'art', 'never on the special button: the art has its own');
  const stamina = me.stamina;
  const adrenaline = me.adrenaline;
  // Pressed (its own button, or P): carried out with the orders.
  orders.actions = ['art'];
  step(1 / 60);
  assert.equal(me.punch?.type, 'artIai');
  assert.ok(world.events.some((event) => event.kind === 'art' && event.attacker === me.id));
  // No stamina (the surge pays for it), and the surge spent.
  assert.ok(me.stamina >= stamina - 1e-6, `stamina ${stamina} → ${me.stamina}`);
  assert.ok(me.adrenaline < adrenaline - ARTS.spend + 0.01, `adrenaline ${adrenaline} → ${me.adrenaline}`);
  assert.equal(artReady(me), false, 'not again at once');
  assert.equal(me.artCharged, false, 'the charge spent');
  assert.equal(artPrimed(me), false, 'its button gone once made');
});

test('weapon arts: once charged, the art stays until it is used, however his blood falls and whoever is near', () => {
  const { world, me, him, orders, step } = bout('katana', 1.5);
  me.adrenaline = ARTS.ready + 0.05;
  step(1 / 60);
  assert.equal(me.artCharged, true, 'charged at his blood\'s height');
  // His man gone and his blood cooled far below the mark: still charged, still offered.
  him.state = 'out';
  for (let second = 0; second < 20; second += 1) feelAdrenaline(world, me, 1);
  assert.ok(me.adrenaline < ARTS.ready - 0.1, `cooled: ${me.adrenaline}`);
  assert.equal(artPrimed(me), true, 'its button still shown');
  assert.equal(artReady(me), true, 'and it can be made');
  // Made with nobody near: into the air, the charge spent.
  orders.actions = ['art'];
  step(1 / 60);
  assert.equal(me.punch?.type, 'artIai', 'made into the air');
  const event = world.events.findLast((entry) => entry.kind === 'art');
  assert.equal(event?.attacker, me.id);
  assert.equal(event.defender, undefined, 'at nobody');
  assert.equal(me.artCharged, false);
  assert.equal(artPrimed(me), false);
});

test('weapon arts: a man out of reach does not stop it: it is made toward him', () => {
  const { world, me, orders, step } = bout('naginata', 6);
  me.adrenaline = 0.9;
  step(1 / 60);
  assert.equal(artPrimed(me), true);
  orders.actions = ['art'];
  step(1 / 60);
  assert.equal(me.punch?.type, 'artWheel');
  assert.equal(me.artCharged, false);
});

test('weapon arts: winded, it is made all the same; pressed while busy, it is made when he is free', () => {
  const near = bout('naginata', 2);
  near.me.adrenaline = 0.9;
  near.step(1 / 60);
  near.me.stamina = 0.01;
  assert.equal(artReady(near.me), true, 'no stamina asked');
  near.orders.actions = ['art'];
  near.step(1 / 60);
  assert.equal(near.me.punch?.type, 'artWheel');

  // A plain cut in flight near its end, then the art pressed: kept asked a moment (ARTS.askedFor) and made once he is free.
  // (Out of reach: a cut that lands may stop in him and hold the blade, physics/lodge.js, and then he is busy with that.)
  const busy = bout('katana', 3);
  busy.me.adrenaline = 0.9;
  busy.step(1 / 60);
  const plain = Object.keys(STYLES.katana.attacks).find((name) => MOVES[name].path === 'blade' && MOVES[name].mode === 'swing');
  assert.ok(throwPunch(busy.world, busy.me, plain, MOVES[plain].zones[0]), 'a plain cut thrown');
  while (busy.me.punch && busy.me.punch.t < MOVES[plain].duration - ARTS.askedFor * 0.5) busy.step(1 / 60);
  assert.equal(artBlocked(busy.me), 'busy');
  busy.orders.actions = ['art'];
  let made = false;
  for (let frame = 0; frame < 40 && !made; frame += 1) {
    busy.step(1 / 60);
    made = busy.me.punch?.type === 'artIai';
  }
  assert.ok(made, 'made the moment the cut was done');
});

test('no gun and no bow has an art', () => {
  for (const [kind, spec] of Object.entries(WEAPONS)) if (spec.shot || spec.bow || spec.ranged) assert.equal(spec.art, undefined, kind);
  for (const style of ['handgun', 'matchlock', 'rifle', 'shotgun', 'crossbow', 'yumi', 'bow']) {
    const { me } = bout(style, 4);
    me.adrenaline = 1;
    assert.equal(artOf(me), null, style);
    assert.equal(artReady(me), false, style);
  }
  // Every art a weapon names is a move marked as one.
  for (const spec of Object.values(WEAPONS)) if (spec.art) assert.equal(MOVES[spec.art]?.art, true, spec.art);
});

test("the player's adrenaline: up with blows landed and taken and with danger near, fading after", () => {
  const { world, me, him } = bout('katana', 1.5);
  me.adrenaline = 0;
  feelAdrenaline(world, me, 1);
  const keyed = me.adrenaline;
  assert.ok(keyed > 0, 'a man before him keys him up');
  assert.ok(keyed < ARTS.ready, 'danger alone never makes an art');
  for (let blow = 0; blow < 3; blow += 1) {
    world.events.push({ time: world.time, kind: 'landed', attacker: me.id, defender: him.id, energy: 150, effects: [] });
    world.events.push({ time: world.time, kind: 'landed', attacker: him.id, defender: me.id, energy: 60, effects: [] });
  }
  feelAdrenaline(world, me, 1 / 60);
  assert.ok(me.adrenaline > keyed + 0.2, `three exchanges: ${keyed} → ${me.adrenaline}`);
  world.events.push({ time: world.time, kind: 'killed', fighter: him.id, attacker: me.id, effects: [] });
  feelAdrenaline(world, me, 1 / 60);
  assert.ok(me.adrenaline >= ARTS.ready, `and a kill: ${me.adrenaline}`);
  // With nobody near it fades.
  him.state = 'out';
  const high = me.adrenaline;
  for (let second = 0; second < 30; second += 1) feelAdrenaline(world, me, 1);
  assert.ok(me.adrenaline < high * 0.7, `faded: ${high} → ${me.adrenaline}`);
});

// Each art against the plain blows of the same weapon (its style's own swings, or thrusts for a thrust), thrown at an
// unresisting man from a few distances: the art's best contact against every plain blow's best, by the measure its family
// is about — the cut it opens, the blunt blow (impulse × its blunt share), the point's wound — and it lands: most of its
// strikes meet him with the weapon's head (not short, not the haft).
// What an art can gain is bounded by the physics, not set: a weapon turns no faster than its moment of inertia lets it
// (physics.js turnLimit, WORLD.weaponTurn: swing speed ∝ I^-0.27, Cross & Bower 2006), so an art cannot outrun its plain
// blows by speed once both are at that ceiling; it gains by the body it puts behind the blow (its step, its turn, its
// arm's weight), and a light blade whose plain cut is short of the ceiling by its speed as well. Each family's `margin`
// is what that comes to, as measured (2026-11-11; the art's best over the plain blows' best, a tenth or so under it):
// - the swords' arts (iai, the draw cut, the pommel) still ~1.9-2.2× (the katana's, the dao's: margin 1.6, as before);
// - the ōdachi's iai 1.43× and the spear's lunge 1.43× (1.25: the body behind them, the long blade at its ceiling);
// - the war hammer's crush 1.23×, the wolf-tooth mace's 1.21× (1.1: their heads at the ceiling in both);
// - the flanged mace's 1.93× (1.55, as before, now its balance is a mace's: weapons.js);
// - the naginata's and the guandao's wheel ~0.78× and the kanabo's crush 0.82× (0.7): all of the wheel's speed is the
//   weapon turning, which the ceiling holds, where the plain cut adds the arms' own; the art's worth is its reach round
//   and its sweep, no longer a harder blow than the best plain one (the user's call, 2026-11-11: the trade accepted).
// `lands`: the share of its strikes that must meet him with the head (0.75; slowed to their ceiling, the guandao's wheel
// meets him with it half the time, the war hammer's crush two in three).
const ART_MARGIN = 1.6;
const FAMILIES = [
  { style: 'katana', art: 'artIai', measure: 'cut', distances: [1.2, 1.5, 1.8] },
  { style: 'odachi', art: 'artIai', measure: 'cut', distances: [1.5, 1.8, 2.1], margin: 1.25 },
  { style: 'longsword', art: 'artPommel', measure: 'blunt', distances: [0.9, 1.1, 1.3] },
  { style: 'wuxia', art: 'artDrawCut', measure: 'cut', distances: [1.2, 1.5, 1.8] },
  { style: 'dao', art: 'artDrawCut', measure: 'cut', distances: [1.2, 1.5, 1.8] },
  { style: 'naginata', art: 'artWheel', measure: 'cut', distances: [1.5, 2.1, 2.4], margin: 0.7 },
  // (1.4, was 1.45: a plain blow may now break the arm's bone in one (body.js fractureN), and the edge has less to go through.)
  // (0.6, was 0.7: a plain diagonal cut now brings its motion along the part it slants across, physics.js edgeAlongPart,
  // where the wheel's level sweep has none to add; the wheel's best 89 J against the plain blows' 145.)
  { style: 'guandao', art: 'artWheel', measure: 'cut', distances: [1.8, 2.1, 2.4], margin: 0.6, lands: 0.5 },
  { style: 'warhammer', art: 'artCrush', measure: 'blunt', distances: [1.2, 1.5, 1.8], margin: 1.1, lands: 0.6 },
  { style: 'kanabo', art: 'artCrushClub', measure: 'blunt', distances: [1.2, 1.5, 1.8], margin: 0.7 },
  { style: 'maceShield', art: 'artCrushOne', measure: 'blunt', distances: [0.9, 1.1, 1.2, 1.3, 1.5], margin: 1.55 },
  { style: 'langyaShield', art: 'artCrushOne', measure: 'blunt', distances: [0.9, 1.1, 1.2, 1.3, 1.5], margin: 1.1 },
  { style: 'spear', art: 'artSpear', measure: 'pierce', distances: [2.3, 2.6, 2.9], margin: 1.25 },
];
const measured = (hit, measure) => (measure === 'blunt' ? hit.impulse * hit.bluntMix : hit[measure] ?? 0);
/** A move's best contact by `measure` over its zones and `distances`, and how many of its strikes met him with the head first. */
function best(style, move, measure, distances) {
  let top = 0;
  let headFirst = 0;
  let tries = 0;
  for (const zone of MOVES[move].zones.filter((name) => name !== 'legs')) for (const distance of distances) {
    // The weapon's head is what an art is about: a haft met first (physics.js WORLD.haft) is not its blow.
    const { hit, events } = strikeAt(style, move, zone, distance);
    tries += 1;
    if (!hit) continue;
    if (!hit.haft) headFirst += 1;
    for (const event of events) if (event.attacker === hit.attacker && (event.kind === 'landed' || event.kind === 'blocked') && !event.haft) top = Math.max(top, measured(event, measure));
  }
  return { top, headFirst, tries };
}

for (const { style, art, measure, distances, margin = ART_MARGIN, lands = 0.75 } of FAMILIES) {
  test(`weapon art ${art} with the ${STYLES[style].label}: as hard as the speed ceiling lets it against its plain blows (${measure}), and it lands`, () => {
    assert.equal(WEAPONS[STYLES[style].weapon].art, art);
    const mode = measure === 'pierce' ? 'thrust' : 'swing';
    const plain = Object.keys(STYLES[style].attacks).filter((move) => MOVES[move].path === 'blade' && MOVES[move].mode === mode);
    const strongest = Math.max(...plain.map((move) => best(style, move, measure, distances).top));
    const own = best(style, art, measure, distances);
    assert.ok(own.top > strongest * margin, `${art} ${own.top.toFixed(1)} against the best plain blow's ${strongest.toFixed(1)}`);
    assert.ok(own.headFirst >= own.tries * lands, `${art} met him with the head in ${own.headFirst} of ${own.tries}`);
  });
}
