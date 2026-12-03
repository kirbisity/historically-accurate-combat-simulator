import test from 'node:test';
import assert from 'node:assert/strict';
import { P } from '../src/body.js';
import { thinkAll } from '../src/ai.js';
import { advance, createWorld, placeFighter, seededRandom } from '../src/physics.js';
import { placeMounted } from '../src/physics/mounted.js';
import { rankMan } from '../src/randomarmy.js';
import { ARMIES } from '../src/scenarios.js';
import { armGenerals } from '../src/battlegeneral.js';
import { canCommand, giveFinalCharge, giveFireOrder, giveOrder, ordersBarred, standingHold } from '../src/command.js';
import { judgeBattle } from '../src/battleend.js';
import { DOCTRINE, doctrineFocus, doctrineHoldsFire, doctrineMove, keepDoctrine, podOf, sideDoctrine } from '../src/doctrine.js';

const at = (fighter) => [fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2]];
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** A world of Kirbisity (red: `ranks`, rank keys) against the Pavia French (blue: `foes`, [rank, style]). */
function battle(ranks, foes, seed = 1) {
  const random = seededRandom(seed);
  const red = ranks.map((rank) => rankMan('optimal', rank, ARMIES.optimal.ranks[rank].styles[0], random));
  const blue = foes.map(([rank, style]) => rankMan('france1525', rank, style, random));
  return createWorld([...red.map((inputs) => ({ inputs, corner: 'red' })), ...blue.map((inputs) => ({ inputs, corner: 'blue' }))], { seed, arena: { halfX: 80, halfZ: 40 } });
}
const side = (world, corner) => world.fighters.filter((fighter) => fighter.corner === corner);
const place = (fighter, x, z, yaw = 0) => (fighter.mount ? placeMounted(fighter, x, z, yaw) : placeFighter(fighter, x, z));

test('Kirbisity fights by doctrine: its men carry it and their pods; the side reads it, the French side not', () => {
  assert.equal(ARMIES.optimal.doctrine, 'pods');
  const world = battle(['alpha', 'beta', 'gamma', 'pike', 'shot', 'epsilon'], [['swiss', 'pike'], ['swiss', 'pike'], ['swiss', 'pike'], ['swiss', 'pike']]);
  assert.equal(sideDoctrine(world, 'red'), 'pods');
  assert.equal(sideDoctrine(world, 'blue'), null);
  assert.deepEqual(side(world, 'red').map(podOf), ['alpha', 'beta', 'gamma', 'delta', 'deltaShot', 'epsilon']);
});

test('command lock: the doctrine side takes no orders, fire order nor last charge (its bar barred); the other side does', () => {
  const world = battle(['beta', 'beta', 'pike', 'shot', 'shot', 'epsilon'], [['swiss', 'pike'], ['swiss', 'pike'], ['blackBand', 'pike'], ['blackBand', 'pike'], ['swiss', 'pike']]);
  const red = side(world, 'red')[0];
  const blue = side(world, 'blue')[0];
  assert.equal(canCommand(world, red), false);
  assert.equal(ordersBarred(world, red), true, 'its bar shows the note in place of the orders');
  assert.equal(giveOrder(world, red, 'charge', { dir: [1, 0] }), null);
  assert.equal(world.commands?.red, undefined);
  assert.equal(giveFireOrder(world, red, true), false);
  assert.ok(!side(world, 'red').some((fighter) => fighter.holdFire));
  assert.equal(giveFinalCharge(world, 'red', { by: red }), null);
  assert.equal(giveFinalCharge(world, 'red', { auto: true }), null);
  assert.equal(canCommand(world, blue), true);
  assert.ok(giveOrder(world, blue, 'hold'));
});

test('no general on the field: Battle Mode arms none for the doctrine side, no guards, no general\'s dread; the battle comes to a verdict', () => {
  const world = battle(['alpha', 'beta', 'beta', 'beta', 'pike', 'pike', 'pike', 'shot', 'shot', 'epsilon', 'epsilon', 'epsilon'], [['swiss', 'pike'], ['swiss', 'pike'], ['swiss', 'pike'], ['blackBand', 'pike'], ['blackBand', 'pike'], ['blackBand', 'pike'], ['swiss', 'pike'], ['swiss', 'pike'], ['swiss', 'pike'], ['blackBand', 'pike']], 2);
  armGenerals(world, { playerCorner: 'red', playerIndex: 0 });
  assert.equal(world.commanders.red, null);
  assert.ok(world.commanders.blue !== null, 'the French have theirs');
  assert.ok(!side(world, 'red').some((fighter) => fighter.guardOf !== undefined && fighter.guardOf !== null));
  let decided = null;
  for (let time = 0; time < 240 && decided === null; time += 0.5) {
    advance(world, 0.5, (current, dt) => thinkAll(current, dt));
    assert.equal(world.generals?.red, undefined, 'no AI general either');
    if (judgeBattle(world)) decided = time;
  }
  assert.ok(decided !== null, 'a verdict');
  assert.ok(world.verdict, 'judged');
});

test('alpha: waits in reserve, charges a prize stuck in a melee, breaks off within seconds and rides back to re-form', (t) => {
  // (The betas' line not halted on its spots: held, they cut the Swiss down before the alpha is there.)
  const held = DOCTRINE.line.hold;
  DOCTRINE.line.hold = false;
  t.after(() => { DOCTRINE.line.hold = held; });
  const world = battle(['alpha', 'beta', 'beta', 'beta'], [['swiss', 'halberd'], ['swiss', 'halberd'], ['swiss', 'halberd']], 3);
  const [alpha, ...betas] = side(world, 'red');
  const foes = side(world, 'blue');
  // The betas locked with the French foot at x 0; the alpha 30 m back, one Swiss far off on his own.
  betas.forEach((beta, index) => place(beta, -0.8, index * 1.5 - 1.5));
  foes.forEach((foe, index) => place(foe, index === 0 ? 60 : 0.8, index * 1.5 - 1.5, Math.PI));
  place(alpha, -30, 0, 0);
  // Nobody stuck in a fight yet (the French foot 40 m off): he waits.
  foes.forEach((foe, index) => index && place(foe, 40, index * 1.5 - 1.5, Math.PI));
  advance(world, 1, (current, dt) => thinkAll(current, dt));
  assert.equal(alpha.pod?.phase, 'reserve', 'waits in reserve');
  foes.forEach((foe, index) => index && place(foe, 0.8, index * 1.5 - 1.5, Math.PI));
  betas.forEach((beta, index) => place(beta, -0.8, index * 1.5 - 1.5));
  const phases = ['reserve'];
  let chargedAt = null;
  let brokeAt = null;
  let homeAt = null;
  for (let time = 0; time < 60 && homeAt === null; time += 0.1) {
    advance(world, 0.1, (current, dt) => thinkAll(current, dt));
    const phase = alpha.pod?.phase;
    if (phase && phases.at(-1) !== phase) phases.push(phase);
    if (phase === 'charge' && chargedAt === null) chargedAt = world.time;
    if (chargedAt !== null && phase === 'withdraw' && brokeAt === null) brokeAt = world.time;
    if (brokeAt !== null && phase === 'reserve') homeAt = world.time;
    if (alpha.state !== 'up') break;
  }
  assert.ok(chargedAt !== null, `charged (${phases})`);
  assert.ok(brokeAt !== null && brokeAt - chargedAt <= DOCTRINE.pods.alpha.longest + 0.2, `broke off within ${DOCTRINE.pods.alpha.longest} s (${phases})`);
  assert.ok(homeAt !== null, `came back to the reserve (${phases})`);
  assert.deepEqual(phases.slice(0, 4), ['reserve', 'charge', 'withdraw', 'reserve']);
});

test('gamma: the enemy\'s shot first, though his foot is nearer; then his horse before his foot, but never a knight', () => {
  const world = battle(['gamma', 'beta', 'beta', 'beta'], [['swiss', 'pike'], ['blackBand', 'pike'], ['gendarme', 'lance'], ['swiss', 'pike']], 4);
  const [gamma, ...betas] = side(world, 'red');
  betas.forEach((beta, index) => place(beta, -5, index * 2));
  const [near, far, horse, shotMan] = side(world, 'blue');
  place(gamma, -10, 20);
  place(near, 5, 20);
  place(far, 10, -5);
  place(horse, 25, 0, Math.PI);
  place(shotMan, 30, -20);
  // (The fourth Frenchman given a gun: the shot.)
  shotMan.weapon.spec = { ...shotMan.weapon.spec, ranged: true };
  shotMan.weapon.held = true;
  keepDoctrine(world);
  assert.equal(doctrineFocus(world, gamma, near), shotMan, 'the shot');
  shotMan.state = 'out';
  world.doctrine = null;
  gamma.pod.retargetAt = 0;
  keepDoctrine(world);
  // The gendarme outclasses him (DOCTRINE.pods.gamma outclass): the lancer's, not his.
  const next = doctrineFocus(world, gamma, near);
  assert.ok(next && next !== horse && !next.mount, 'his foot, not the knight');
  // A light rider of the enemy's: his.
  horse.docWorth = 0.1;
  world.doctrine = null;
  gamma.pod.retargetAt = 0;
  keepDoctrine(world);
  assert.equal(doctrineFocus(world, gamma, near), horse, 'then a horse not a knight before his foot');
});

test('epsilon: fires once, then holds his spot, fighting only a man come to him', () => {
  const world = battle(['epsilon', 'beta', 'beta', 'beta'], [['swiss', 'pike'], ['swiss', 'pike']], 5);
  const [epsilon] = side(world, 'red');
  const [foe] = side(world, 'blue');
  epsilon.slot = null;
  place(epsilon, 0, 0);
  place(foe, 12, 0, Math.PI);
  assert.equal(epsilon.weapon.spec.firesOnce, true);
  assert.equal(doctrineMove(world, epsilon, foe), null, 'loaded: he shoots as his style does');
  epsilon.weapon.spent = true;
  assert.equal(doctrineMove(world, epsilon, foe), 'obeyed', 'spent: he holds');
  assert.equal(epsilon.move, 0, 'and does not go after a man 12 m off');
  assert.deepEqual(epsilon.pod.spot, at(epsilon));
  place(foe, 1.6, 0, Math.PI);
  assert.equal(doctrineMove(world, epsilon, foe), 'fight', 'a man come to him he fights');
  // Carried off his spot, he steps back to it.
  place(foe, 12, 0, Math.PI);
  place(epsilon, 2, 0);
  doctrineMove(world, epsilon, foe);
  assert.ok(epsilon.move < 0, 'back to his spot');
});

test('delta shot: a man pinned on the epsilons\' points before a nearer free one; none whose lane is fouled', () => {
  const world = battle(['shot', 'epsilon', 'beta', 'beta'], [['swiss', 'pike'], ['swiss', 'pike']], 6);
  const [shot, epsilon] = side(world, 'red');
  const [pinned, free] = side(world, 'blue');
  place(shot, 0, 0);
  place(epsilon, 19, 0);
  place(pinned, 20.2, 0, Math.PI);
  place(free, 10, 8, Math.PI);
  keepDoctrine(world);
  assert.deepEqual(world.doctrine.red.pinned, [pinned.id]);
  assert.equal(doctrineFocus(world, shot, free, { fouled: () => false }), pinned);
  assert.equal(doctrineFocus(world, shot, free, { fouled: () => true }), free, 'the friendly-fire rule: no shot through his own');
  // A man on him comes first.
  place(free, 2, 0, Math.PI);
  assert.equal(doctrineFocus(world, shot, free, { fouled: () => false }), free);
});

test('the line: with no general to form on it goes forward as one (not back to the alpha in reserve), then halts short and holds', () => {
  const world = battle(['alpha', 'pike', 'pike', 'pike', 'shot', 'shot', 'epsilon', 'epsilon'], [['swiss', 'pike'], ['swiss', 'pike'], ['swiss', 'pike'], ['swiss', 'pike']], 2);
  const red = side(world, 'red');
  const foes = side(world, 'blue');
  red.forEach((man, index) => place(man, man.mount ? -40 : -20, index * 1.5 - 6));
  foes.forEach((foe, index) => place(foe, 40, index * 1.5 - 3, Math.PI));
  // The Swiss stand where they are (a standing Hold): the doctrine side must come on to them.
  standingHold(world, 'blue');
  const footX = () => {
    const foot = red.filter((man) => !man.mount && man.state === 'up');
    return foot.reduce((sum, man) => sum + at(man)[0], 0) / foot.length;
  };
  const from = footX();
  for (let time = 0; time < 60; time += 0.5) advance(world, 0.5, (current, dt) => thinkAll(current, dt));
  assert.ok(footX() - from > 20, `went forward: ${from.toFixed(1)} -> ${footX().toFixed(1)}`);
  assert.equal(world.doctrine.red.hold, true, `halted (gap ${world.doctrine.red.gap.toFixed(1)} m)`);
  assert.ok(world.doctrine.red.gap > DOCTRINE.line.halt - 8, `short of the Swiss: ${world.doctrine.red.gap.toFixed(1)} m`);
  assert.ok(red.some((man) => podOf(man) === 'epsilon' && man.weapon?.spent), 'an epsilon fired');
});

test('epsilon lancer: the enemy\'s dearest-kitted rider first, though his foot is nearer; with no rider left, his dearest man on foot. The alpha leaves knights to him', () => {
  const world = battle(['lancer', 'alpha', 'pike', 'pike'], [['swiss', 'pike'], ['blackBand', 'pike'], ['gendarme', 'lance']], 4);
  const [lancer, alpha] = side(world, 'red');
  const [swiss, black, gendarme] = side(world, 'blue');
  place(lancer, -20, 0);
  place(alpha, -40, 0);
  side(world, 'red').slice(2).forEach((man, index) => place(man, -18, index * 2 + 4));
  place(swiss, 0, 0, Math.PI);
  place(black, 2, 2, Math.PI);
  place(gendarme, 40, 10, Math.PI);
  keepDoctrine(world);
  doctrineFocus(world, lancer, swiss);
  assert.equal(lancer.pod.target, null, 'never head-on at a knight riding free, nor the pike not in a fight');
  // The knight riding at our pikes (mid-charge at the line): his, from the side.
  gendarme.focus = side(world, 'red')[2].id;
  lancer.pod.retargetAt = 0;
  assert.equal(doctrineFocus(world, lancer, swiss)?.id, gendarme.id, 'the knight, not the nearer pike');
  // The alpha's prize is never a knight (DOCTRINE.pods.alpha knightShare), even stuck in a fight.
  place(gendarme, -17, 4.5, Math.PI);
  world.doctrine = null;
  keepDoctrine(world);
  assert.ok(world.doctrine.red.prizes.includes(gendarme.id), 'the knight is stuck on the pikes');
  alpha.pod = { phase: 'reserve', since: 0, target: null };
  advance(world, 0.1, (current, dt) => thinkAll(current, dt));
  assert.notEqual(alpha.pod.target, gendarme.id, 'the alpha does not charge the knight');
  gendarme.state = 'out';
  lancer.pod.retargetAt = 0;
  lancer.pod.target = null;
  world.doctrine = null;
  keepDoctrine(world);
  assert.equal(doctrineFocus(world, lancer, null), null, 'a man on foot not stuck in a fight is not his: he waits');
  place(swiss, -16.5, 4, Math.PI);
  world.doctrine = null;
  keepDoctrine(world);
  lancer.pod.retargetAt = 0;
  assert.equal(doctrineFocus(world, lancer, null)?.id, swiss.id, 'then the dearest man on foot stuck on the line');
});

test('delta shot volleys: fire held beyond the gun\'s effective range, then given by ranks (one rank in its window, the next a reload over the ranks later)', () => {
  const world = battle(['shot', 'shot', 'shot', 'pike', 'pike'], [['swiss', 'pike']], 3);
  const [front, middle, rear] = side(world, 'red');
  const [foe] = side(world, 'blue');
  place(front, 0, 0);
  place(middle, -1.5, 0);
  place(rear, -3, 0);
  side(world, 'red').slice(3).forEach((man, index) => place(man, -2, index * 2 - 1));
  for (const man of [front, middle, rear]) man.weapon.loaded = true;
  place(foe, 40, 0, Math.PI);
  keepDoctrine(world);
  assert.deepEqual([front, middle, rear].map((man) => world.doctrine.red.shotRank.get(man.id)), [0, 1, 2]);
  assert.equal(doctrineHoldsFire(world, front, foe), true, 'held at 40 m');
  place(foe, 12, 0, Math.PI);
  assert.equal(doctrineHoldsFire(world, middle, foe), false, 'in range: the first ready opens his rank\'s volley');
  assert.equal(doctrineHoldsFire(world, rear, foe), true, 'another rank waits in the window');
  world.time += DOCTRINE.pods.deltaShot.window + 0.1;
  assert.equal(doctrineHoldsFire(world, front, foe), true, 'not due yet: a reload over the ranks');
  world.time += front.weapon.spec.shot.reloadSeconds / 3;
  assert.equal(doctrineHoldsFire(world, front, foe), false, 'the next volley due');
});

test('no room to ride: on a ground too small for a reserve behind the line, the riders get down and stand behind the pikes; on open ground they stay mounted', () => {
  const make = (halfX, halfZ) => {
    const random = seededRandom(5);
    const red = ['lancer', 'pike', 'pike', 'pike'].map((rank) => rankMan('optimal', rank, ARMIES.optimal.ranks[rank].styles[0], random));
    const blue = [['swiss', 'pike'], ['swiss', 'pike'], ['swiss', 'pike']].map(([rank, style]) => rankMan('france1525', rank, style, random));
    const world = createWorld([...red.map((inputs) => ({ inputs, corner: 'red' })), ...blue.map((inputs) => ({ inputs, corner: 'blue' }))], { seed: 5, arena: { halfX, halfZ } });
    const [lancer, ...pikes] = side(world, 'red');
    pikes.forEach((pike, index) => place(pike, -4, index * 1.2 - 1.2));
    side(world, 'blue').forEach((foe, index) => place(foe, 6, index * 1.2 - 1.2, Math.PI));
    place(lancer, -9, 0);
    return { world, lancer, pikes };
  };
  const meadow = make(12, 8);
  keepDoctrine(meadow.world);
  assert.equal(meadow.world.doctrine.red.cramped, true, 'the reserve drawn in from the ground\'s edge, the enemy close: no room');
  for (let time = 0; time < 6 && meadow.lancer.mount; time += 0.1) advance(meadow.world, 0.1, (current, dt) => thinkAll(current, dt));
  assert.ok(!meadow.lancer.mount, 'he got down');
  for (let time = 0; time < 4; time += 0.1) advance(meadow.world, 0.1, (current, dt) => thinkAll(current, dt));
  const pikeX = Math.min(...meadow.pikes.map((pike) => at(pike)[0]));
  assert.ok(at(meadow.lancer)[0] < pikeX, `behind the pikes (${at(meadow.lancer)[0].toFixed(1)} < ${pikeX.toFixed(1)})`);
  const field = make(45, 30);
  keepDoctrine(field.world);
  assert.equal(field.world.doctrine.red.cramped, false, 'room behind the line on open ground');
  for (let time = 0; time < 3; time += 0.1) advance(field.world, 0.1, (current, dt) => thinkAll(current, dt));
  assert.ok(field.lancer.mount, 'still mounted');
});
