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
import { DOCTRINE, doctrineFocus, doctrineHoldsFire, doctrineMove, doctrineRide, keepDoctrine, podOf, sideDoctrine } from '../src/doctrine.js';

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

test('the line: with no general to form on it goes forward as one (not back to the alpha in reserve), never halts, and goes in to contact', () => {
  const world = battle(['alpha', 'pike', 'pike', 'pike', 'beta', 'beta'], [['swiss', 'pike'], ['swiss', 'pike'], ['swiss', 'pike'], ['swiss', 'pike']], 2);
  const red = side(world, 'red');
  const foes = side(world, 'blue');
  red.forEach((man, index) => place(man, man.mount ? -40 : -20, index * 1.5 - 6));
  foes.forEach((foe, index) => place(foe, 40, index * 1.5 - 3, Math.PI));
  // (No epsilons, who hold the spot they fired from; no shot, who hold their fire out of range.) The Swiss stand where they are (a standing Hold): the doctrine side must come on to them.
  standingHold(world, 'blue');
  const footX = () => {
    const foot = red.filter((man) => !man.mount && man.state === 'up');
    return foot.reduce((sum, man) => sum + at(man)[0], 0) / foot.length;
  };
  const from = footX();
  let charged = null;
  let held = false;
  let closest = Infinity;
  for (let time = 0; time < 90; time += 0.5) {
    advance(world, 0.5, (current, dt) => thinkAll(current, dt));
    const picture = world.doctrine?.red;
    held ||= Boolean(picture?.hold);
    if (picture?.charge && charged === null) charged = { time, gap: picture.gap, x: footX() };
    if (charged) closest = Math.min(closest, picture.gap);
  }
  assert.equal(held, false, 'never halted');
  assert.ok(charged, 'went in');
  assert.ok(charged.x - from > 20, `went forward: ${from.toFixed(1)} -> ${charged.x.toFixed(1)}`);
  assert.ok(closest < DOCTRINE.engaged, `into contact: closest ${closest.toFixed(1)} m`);
});

test('the push: within `halt` m the line goes in; the pikes stay set while an enemy rider is loose near; a beta swarmed falls back on the pikes', () => {
  const world = battle(['beta', 'pike', 'pike', 'shot', 'shot'], [['swiss', 'pike'], ['swiss', 'pike'], ['gendarme', 'lance'], ['swiss', 'pike'], ['swiss', 'pike']], 3);
  const red = side(world, 'red');
  const [s1, s2, horse, s3, s4] = side(world, 'blue');
  red.forEach((man, index) => place(man, 0, index * 1.5 - 3));
  place(s1, 18, 0, Math.PI);
  place(s2, 18, 2, Math.PI);
  place(s3, 60, -30, Math.PI);
  place(s4, 60, -32, Math.PI);
  place(horse, 70, 30, Math.PI);
  world.time = 10;
  keepDoctrine(world);
  assert.equal(world.doctrine.red.hold, false, 'no halt');
  assert.equal(world.doctrine.red.charge, true, 'in');
  assert.equal(world.doctrine.red.horseLoose, false);
  const [beta, pike] = red;
  assert.equal(doctrineMove(world, beta, s1), null, 'the beta fights as he would: forward to his man');
  assert.equal(doctrineMove(world, pike, s1), null, 'the pike too');
  // A gendarme loose within a run-up of the foot: the pikes hold their spot, the beta goes on.
  place(horse, 20, 20, Math.PI);
  world.time += DOCTRINE.every;
  keepDoctrine(world);
  assert.equal(world.doctrine.red.horseLoose, true);
  assert.equal(doctrineMove(world, pike, s1), 'obeyed', 'the pike stays set');
  assert.equal(doctrineMove(world, beta, s1), null);
  // The beta alone among three Swiss: he falls back behind the pikes.
  place(beta, 10, 10);
  place(s1, 11, 10, Math.PI);
  place(s3, 10, 11.5, Math.PI);
  place(s4, 11, 9, Math.PI);
  world.time += DOCTRINE.every;
  keepDoctrine(world);
  assert.equal(doctrineMove(world, beta, s1), 'obeyed', 'swarmed: back on the pikes');
  assert.ok(beta.goTo[0] < 1, `behind the pikes: ${beta.goTo[0].toFixed(1)}`);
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

test('delta shot: an enemy rider within a run-up (not only his own man close) and he files back behind the nearest pikeman', () => {
  const world = battle(['shot', 'pike', 'pike'], [['swiss', 'pike'], ['gendarme', 'lance']], 3);
  const [shot, pikeA, pikeB] = side(world, 'red');
  const [foot, rider] = side(world, 'blue');
  place(shot, 1, 0);
  place(pikeA, 0, -1);
  place(pikeB, 0, 1);
  shot.weapon.loaded = true;
  place(foot, 18, 0, Math.PI);
  place(rider, 60, 20, Math.PI);
  keepDoctrine(world);
  doctrineMove(world, shot, foot);
  assert.ok(!shot.pod?.spot || shot.pod.spot[0] > 0.5, 'no rider near, his man not close: he stays before the pikes');
  place(rider, DOCTRINE.pods.deltaShot.retireHorse - 6, 6, Math.PI);
  world.time += 1;
  keepDoctrine(world);
  assert.equal(doctrineMove(world, shot, foot), 'obeyed');
  assert.ok(shot.pod.spot[0] < 0, 'behind the pikes');
});

test('gamma: never into a body of foot; in among enemy foot past `stuck` s, he rides out to the reserve, then to his next prey', () => {
  const world = battle(['gamma', 'beta', 'beta'], [['swiss', 'pike'], ['swiss', 'pike'], ['swiss', 'pike'], ['swiss', 'pike'], ['swiss', 'pike']], 6);
  const [gamma, ...betas] = side(world, 'red');
  betas.forEach((beta, index) => place(beta, -20, index * 2));
  const [lone, ...body] = side(world, 'blue');
  place(gamma, 0, 0);
  place(lone, 30, -25, Math.PI);
  body.forEach((man, index) => place(man, 10 + (index % 2), (index >> 1) * 1.5, Math.PI));
  keepDoctrine(world);
  // The packed Swiss are the line's; the straggler is his.
  assert.equal(doctrineFocus(world, gamma, body[0]), lone, 'the straggler, not the packed body');
  // In among the body (his prey elsewhere): out after `stuck` s.
  place(gamma, 11, 1);
  const spec = DOCTRINE.pods.gamma;
  gamma.pod.phase = 'strike';
  const rode = [];
  const ride = () => rode.push(world.time);
  let out = null;
  for (let step = 0; step < 20; step += 1) {
    world.time += 0.5;
    doctrineRide(world, gamma, body[0], {}, 0.5, { ride, gunfight: null });
    if (gamma.pod.phase === 'withdraw') {
      out = world.time;
      break;
    }
  }
  assert.ok(out !== null, 'rode out');
  assert.ok(out - rode[0] >= spec.stuck && out - rode[0] <= spec.stuck + 1.5, `after about ${spec.stuck} s: ${out - rode[0]}`);
  // Home at the reserve: re-formed, and on for his next prey.
  const home = world.doctrine.red.reserve;
  place(gamma, home[0], home[1]);
  for (let step = 0; step < 3; step += 1) {
    world.time += 0.5;
    doctrineRide(world, gamma, lone, {}, 0.5, { ride, gunfight: null });
  }
  assert.notEqual(gamma.pod.phase, 'withdraw', 're-formed and on again');
});
