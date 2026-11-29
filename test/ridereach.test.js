import test from 'node:test';
import assert from 'node:assert/strict';
import { P, PRESETS } from '../src/body.js';
import { thinkAll } from '../src/ai.js';
import { attackMark, chargeTarget, CONTROL, directFighter, newOrders, swingAt } from '../src/control.js';
import { advance, createWorld, placeFighter, point, throwPunch } from '../src/physics.js';
import { WORLD } from '../src/physics/config.js';
import { dismount } from '../src/physics/mounted.js';
import { closeIn } from '../src/riding.js';
import { vec, yawRotate } from '../src/pose.js';
import { riderAndMan } from '../tools/mounted-reach.js';

const FIELD = { halfX: 30, halfZ: 20 };

/** A rider standing his horse, and a man on foot (`manInputs`) standing still `out` m to his right (`ahead` m forward); nobody thinks. */
function besideHim(riderInputs, out, ahead = 0.3, manInputs = PRESETS.street) {
  const w = createWorld([{ inputs: { ...structuredClone(riderInputs), mounted: true }, corner: 'red' }, { inputs: structuredClone(manInputs), corner: 'blue' }], { seed: 3, arena: FIELD });
  const [rider, man] = w.fighters;
  const horse = rider.mount;
  const right = yawRotate([0, 0, -1], horse.yaw);
  const forward = yawRotate([1, 0, 0], horse.yaw);
  const hips = point(rider.x, P.pelvis);
  placeFighter(man, hips[0] + right[0] * out + forward[0] * ahead, hips[2] + right[2] * out + forward[2] * ahead);
  advance(w, 0.5);
  return { w, rider, man, right };
}

/** How far over the rider leans (rad) and how far his neck goes towards the man (m) through a blow at him. */
function leanThrough(w, rider, man, move, right) {
  const before = point(rider.x, P.neck);
  assert.ok(throwPunch(w, rider, move, 'head'), `${move} is thrown`);
  let tilt = 0;
  let toward = 0;
  for (let t = 0; t < 0.4; t += 1 / 60) {
    advance(w, 1 / 60);
    tilt = Math.max(tilt, rider.seated?.reach?.tilt ?? 0);
    toward = Math.max(toward, vec.dot(vec.sub(point(rider.x, P.neck), before), right));
  }
  return { tilt, toward };
}

test('from the saddle a sabre leans the rider out and down to a man on foot beyond its reach sitting up; the body itself goes there, and he comes back up after', () => {
  const { w, rider, man, right } = besideHim(PRESETS.saber, 1.7);
  const { tilt, toward } = leanThrough(w, rider, man, 'gladiusCut', right);
  // Tens of degrees, no more than the most he leans.
  assert.ok(tilt > 0.3 && tilt <= WORLD.mount.reach.most + 1e-9, `leaned ${(tilt * 57.3).toFixed(0)}°`);
  // The muscles took his trunk there: his neck went out towards the man (a pose, not a longer arm).
  assert.ok(toward > 0.12, `neck out ${toward.toFixed(2)} m`);
  assert.ok(rider.mount, 'still in the saddle');
  // The blow over, he sits up again (slower than he went over).
  advance(w, 2.5);
  assert.ok((rider.seated.reach.tilt ?? 0) < 0.05, `back up: ${rider.seated.reach.tilt.toFixed(2)}`);
});

test('a long weapon needs no lean: a lance at the same man leaves the rider upright; a man close beside the horse needs none either', () => {
  const lance = besideHim({ ...PRESETS.maximilian, style: 'lance' }, 1.7);
  assert.ok(leanThrough(lance.w, lance.rider, lance.man, 'lanceJab', lance.right).tilt < 0.1);
  const close = besideHim(PRESETS.saber, 0.8);
  assert.ok(leanThrough(close.w, close.rider, close.man, 'gladiusCut', close.right).tilt < 0.15);
});

test('leaning out costs the seat: a knock he sits upright throws him leaning all the way out', () => {
  const knocked = (tilt) => {
    const { w, rider } = besideHim(PRESETS.saber, 1.7);
    w.fighters[1].state = 'out';
    rider.seated.reach.tilt = tilt;
    // Short of what the saddle holds sitting up, past what it holds leaning all the way out.
    const seat = WORLD.mount.seat.speed * rider.body.gear.balance;
    rider.knock = [seat * (1 - WORLD.mount.reach.seat / 2), 0, 0];
    advance(w, 1 / 60);
    return rider.mount === null;
  };
  assert.equal(knocked(0), false);
  assert.equal(knocked(WORLD.mount.reach.most), true);
});

test('a man on foot never leans out of a saddle: foot fighting is as it was', () => {
  const w = createWorld([{ inputs: structuredClone(PRESETS.saber), corner: 'red' }, { inputs: structuredClone(PRESETS.street), corner: 'blue' }], { seed: 2 });
  let leaned = false;
  advance(w, 6, (world, dt) => {
    thinkAll(world, dt);
    leaned ||= world.fighters.some((fighter) => fighter.intent?.reachOut || fighter.seated);
  });
  assert.equal(leaned, false);
});

/** A tap of the attack (the fight pad's, orders.requests) by a mounted player at his man, the stick left alone, and the charge it orders run through. */
function tapCharge(riderKey, seed, seconds = 12) {
  const w = riderAndMan(riderKey, 'knight', seed);
  const [me, man] = w.fighters;
  const orders = newOrders();
  orders.requests.push({ move: 'gladiusCut', zone: 'head', strength: 'quick', at: 0 });
  let charge = null;
  let fastest = 0;
  const step = (world, dt) => {
    thinkAll(world, dt, new Set([me.id]));
    directFighter(world, me, orders, dt);
    charge ??= orders.charge;
    fastest = Math.max(fastest, Math.abs(me.mount?.speed ?? 0));
  };
  while (w.time < seconds && !orders.charged) advance(w, 1 / 60, step);
  // (Ridden straight at him, the player's charge, 2026-11-13: the horse itself may get there first and ride him down.)
  const hit = w.events.find((event) => ((event.kind === 'landed' || event.kind === 'blocked') && event.attacker === me.id) || (event.kind === 'trampled' && event.fighter === man.id));
  return { w, me, man, orders, charge, fastest, hit };
}

test('on horseback a tap of the attack at a man far off charges him: the horse gallops straight at him, the blow (or the horse) meets him, he rides through, wheels round to face him and hands the reins back', () => {
  let hits = 0;
  for (const seed of [1, 2, 3, 4]) {
    const { me, man, orders, charge, fastest, hit } = tapCharge('sabre', seed);
    assert.ok(charge, 'the tap ordered a charge');
    assert.equal(charge.reins, true, 'the stick idle: the charge has the reins');
    assert.ok(fastest > me.mount.paces.canter, `the horse went at the gallop (${fastest.toFixed(1)} m/s)`);
    assert.equal(orders.charge, null, 'over');
    if (man.state === 'up') {
      assert.equal(orders.charged.end, 'wheeled', `seed ${seed}: ${orders.charged.end}`);
      // Facing him, and reined in: the horse's goal is to stand.
      const horse = me.mount;
      const at = point(man.x, P.pelvis);
      const to = vec.normalize([at[0] - horse.at[0], 0, at[2] - horse.at[1]]);
      assert.ok(vec.dot(yawRotate([1, 0, 0], horse.yaw), to) > Math.cos(0.6), `seed ${seed}: facing him`);
      assert.equal(horse.goal.speed, 0);
    }
    if (hit) hits += 1;
  }
  assert.ok(hits >= 3, `the blow met him in ${hits} of 4 charges`);
});

test('the charge ends at once with any movement asked for; a new tap takes the man tapped', () => {
  const w = createWorld([
    { inputs: { ...structuredClone(PRESETS.saber), mounted: true }, corner: 'red' },
    { inputs: structuredClone(PRESETS.knight), corner: 'blue' },
    { inputs: structuredClone(PRESETS.yari), corner: 'blue' },
  ], { seed: 5, arena: FIELD });
  const [me, first, second] = w.fighters;
  const orders = newOrders();
  const step = (seconds) => advance(w, seconds, (world, dt) => {
    thinkAll(world, dt, new Set([me.id]));
    directFighter(world, me, orders, dt);
  });
  orders.lock = first.id;
  orders.requests.push({ move: 'gladiusCut', zone: 'head', strength: 'quick', at: w.time });
  step(0.5);
  assert.equal(orders.charge?.target, first.id);
  // Another man tapped (the lock moved to him): the charge is at him now.
  orders.lock = second.id;
  orders.requests.push({ move: 'gladiusCut', zone: 'head', strength: 'quick', at: w.time });
  step(0.3);
  assert.equal(orders.charge?.target, second.id);
  // The stick: the reins are his again, and the horse goes the way it points.
  const away = yawRotate([-1, 0, 0], me.mount.yaw);
  orders.stick = { dir: [away[0], away[2]], amount: 1 };
  step(0.1);
  assert.equal(orders.charge, null);
  assert.equal(orders.charged.end, 'cancelled');
  assert.ok(Math.abs(Math.atan2(Math.sin(me.mount.goal.heading - Math.atan2(-away[2], away[0])), Math.cos(me.mount.goal.heading - Math.atan2(-away[2], away[0])))) < 0.3, 'the horse is turned the stick\'s way');
});

test('a key pressed on horseback at a man far off charges him as the tap does; a key or tap with nobody to charge (or on foot) strikes as before', () => {
  const w = riderAndMan('sabre', 'knight', 2);
  const [me] = w.fighters;
  const orders = newOrders();
  assert.ok(swingAt(w, me, orders, 'gladiusCut', 'head'));
  assert.ok(orders.charge && !me.punch, 'a charge, not a blow into the air');
  const foot = createWorld([{ inputs: structuredClone(PRESETS.saber), corner: 'red' }, { inputs: structuredClone(PRESETS.knight), corner: 'blue' }], { seed: 2 });
  const footOrders = newOrders();
  assert.ok(swingAt(foot, foot.fighters[0], footOrders, 'gladiusCut', 'head'));
  assert.ok(foot.fighters[0].punch && !footOrders.charge, 'on foot: the blow, at once');
});

test('steering himself, a tap readies the blow for the pass: the reins stay his and the blade meets the man as he rides by', () => {
  let landed = 0;
  let passes = 0;
  for (const seed of [1, 2, 3]) {
    const w = riderAndMan('sabre', 'knight', seed);
    const [me, man] = w.fighters;
    const orders = newOrders();
    let tapped = false;
    let readied = null;
    while (w.time < 8 && man.state === 'up' && me.mount) {
      advance(w, 1 / 60, (world, dt) => {
        thinkAll(world, dt, new Set([me.id]));
        // Ridden on a line that passes him 1.2 m off, on the weapon side; tapped 8 m out.
        const horse = me.mount;
        const at = point(man.x, P.pelvis);
        const to = [at[0] - horse.at[0], at[2] - horse.at[1]];
        const distance = Math.hypot(to[0], to[1]);
        // (1.2 m at the reference reach, at his own: body.js REACH_REFERENCE.)
        const off = 1.2 * me.body.reachScale;
        const pass = [at[0] - (to[1] / distance) * off - horse.at[0], at[2] + (to[0] / distance) * off - horse.at[1]];
        orders.stick = { dir: vec.normalize([pass[0], 0, pass[1]]).filter((_, index) => index !== 1), amount: 1 };
        if (!tapped && distance < 8) {
          orders.requests.push({ move: 'gladiusCut', zone: 'head', strength: 'quick', at: world.time });
          tapped = true;
        }
        directFighter(world, me, orders, dt);
        readied ??= orders.charge;
        if (tapped && yawRotate([1, 0, 0], horse.yaw)[0] * to[0] + yawRotate([1, 0, 0], horse.yaw)[2] * to[1] < 0) world.passed = true;
      });
      if (w.passed) break;
    }
    assert.ok(readied && readied.reins === false, 'readied, the reins his');
    passes += 1;
    if (w.events.some((event) => (event.kind === 'landed' || event.kind === 'blocked') && event.attacker === me.id)) landed += 1;
  }
  assert.ok(landed >= 2, `met him on ${landed} of ${passes} passes`);
});

/** A rider standing his horse (or a man on foot) with a man of his own beside him, an enemy 10 m off and another `far` m off. */
function riderAmongMen(far, mounted = true) {
  const w = createWorld([
    { inputs: { ...structuredClone(PRESETS.saber), mounted }, corner: 'red' },
    { inputs: structuredClone(PRESETS.saber), corner: 'red' },
    { inputs: structuredClone(PRESETS.street), corner: 'blue' },
    { inputs: structuredClone(PRESETS.street), corner: 'blue' },
  ], { seed: 4, arena: { halfX: 60, halfZ: 20 } });
  const [me, mate, near, distant] = w.fighters;
  const hips = point(me.x, P.pelvis);
  placeFighter(mate, hips[0], hips[2] + 1.5);
  placeFighter(near, hips[0] + 10, hips[2] - 6);
  placeFighter(distant, hips[0] + far, hips[2] + 4);
  advance(w, 0.3);
  return { w, me, mate, near, distant };
}

test('on horseback a tap on an enemy far off (not the nearest, a comrade at his stirrup) charges him: the horse rides to him', () => {
  const { w, me, distant } = riderAmongMen(34);
  assert.ok(CONTROL.chargeWithin >= 30, `${CONTROL.chargeWithin} m: a charge's run-up`);
  const orders = newOrders();
  orders.requests.push({ move: 'gladiusCut', zone: 'head', strength: 'quick', at: w.time, target: distant.id });
  const apart = () => Math.hypot(distant.x[P.pelvis * 3] - me.mount.at[0], distant.x[P.pelvis * 3 + 2] - me.mount.at[1]);
  const before = apart();
  let target = null;
  advance(w, 3, (world, dt) => {
    directFighter(world, me, orders, dt);
    target ??= orders.charge?.target ?? null;
  });
  assert.equal(target, distant.id, 'the charge is at the man tapped');
  assert.ok(apart() < before - 10, `ridden at him: ${before.toFixed(1)} m to ${apart().toFixed(1)} m`);
  // Out past a charge's run, a tap on him picks nobody (the attack goes as any other).
  const beyond = riderAmongMen(CONTROL.chargeWithin + 3);
  assert.equal(chargeTarget(beyond.w, beyond.me, beyond.distant.id), null);
});

test('on horseback the enemy owns the blow out to a charge\'s run, before a comrade at hand; on foot as before', () => {
  const { w, me, near } = riderAmongMen(34);
  assert.equal(attackMark(w, me, newOrders(), near), near, 'the enemy 10 m off, not the man beside him');
  const foot = riderAmongMen(34, false);
  assert.equal(attackMark(foot.w, foot.me, newOrders(), foot.near), foot.mate, 'on foot: the man at hand, as before');
  assert.equal(chargeTarget(foot.w, foot.me, foot.distant.id), null, 'and no tap far off');
});

test('a tap from the saddle on an enemy far off picks the one it lands on; none on foot', async () => {
  const { fightUiChargePick } = await import('../src/fightui/target.js');
  const { w, me, near, distant } = riderAmongMen(34);
  // A side view across the field: x along the screen, height up it.
  const project = ([x, y]) => [100 + x * 10, 400 - y * 100, 1];
  const at = (man) => [100 + man.x[P.pelvis * 3] * 10, 400 - man.x[P.pelvis * 3 + 1] * 100];
  assert.equal(fightUiChargePick(w, me, at(distant), project)?.man, distant);
  assert.equal(fightUiChargePick(w, me, at(near), project)?.man, near);
  assert.equal(fightUiChargePick(w, me, [5, 5], project), null, 'on nobody');
  const foot = riderAmongMen(34, false);
  assert.equal(fightUiChargePick(foot.w, foot.me, at(foot.distant), project), null);
});

test('from a halted horse a tap at a man within the lean\'s reach beside him is a blow at once, not a charge: the horse stays, the blade meets him, and each tap again is another', () => {
  for (const [inputs, move] of [[PRESETS.saber, 'gladiusCut'], [PRESETS.samurai, 'kesagiri']]) {
    // On his sword side, a little ahead: a pace out from the horse's barrel, where sitting up the blade falls short; a man in
    // plate, who stays on his feet through the cuts.
    const { w, rider, man } = besideHim(inputs, 1.4, 0.3, PRESETS.knight);
    const orders = newOrders();
    const start = [...rider.mount.at];
    for (let tap = 0; tap < 3; tap += 1) {
      orders.requests.push({ move, zone: 'head', strength: 'quick', at: w.time });
      const thrown = rider.stats.thrown;
      advance(w, 1 / 60, (world, dt) => directFighter(world, rider, orders, dt));
      // (The first at once; a man the last blow staggered back out of the blade's reach is stepped in to first, not charged:
      // riding.js closeIn.)
      if (tap === 0) assert.ok(rider.stats.thrown > thrown, `${inputs.style}: tap ${tap + 1} is a blow at once`);
      assert.ok(!orders.charge || orders.charge.reins === false || orders.charge.phase === 'close', 'no charge has the reins');
      advance(w, 1.2, (world, dt) => directFighter(world, rider, orders, dt));
      assert.ok(rider.stats.thrown > thrown, `${inputs.style}: tap ${tap + 1} is a blow`);
    }
    const met = w.events.filter((event) => (event.kind === 'landed' || event.kind === 'blocked') && event.attacker === rider.id && event.defender === man.id).length;
    assert.ok(met >= 2, `${inputs.style}: met him ${met} of 3`);
    assert.ok(rider.mount, 'still in the saddle');
    assert.ok(Math.hypot(rider.mount.at[0] - start[0], rider.mount.at[1] - start[1]) < 0.6, 'the horse stood');
    assert.equal(w.events.filter((event) => event.kind === 'trampled').length, 0, 'nobody ridden down');
  }
});

test('a tap at a man near but out of reach from a standing horse brings the horse round and steps it in, not a charge: it never gallops, goes a few metres at most, and the blow meets him; a man far off is charged as before', () => {
  let met = 0;
  for (const bearing of [0.6, 1.4, -0.7, 2.3]) {
    // (2.4 m from his hips: past the lean's reach, nearer than a run in which the horse would come up past a mêlée's pace.)
    const { w, rider } = besideHim(PRESETS.saber, 2.4 * Math.sin(bearing), 2.4 * Math.cos(bearing), PRESETS.knight);
    const orders = newOrders();
    orders.requests.push({ move: 'gladiusCut', zone: 'head', strength: 'quick', at: w.time });
    const start = [...rider.mount.at];
    let fastest = 0;
    let phase = null;
    while (w.time < 6 && !orders.charged) {
      advance(w, 1 / 60, (world, dt) => directFighter(world, rider, orders, dt));
      phase ??= orders.charge?.phase ?? null;
      fastest = Math.max(fastest, Math.abs(rider.mount.speed));
    }
    assert.equal(phase, 'close', `bearing ${bearing}: come at as in a mêlée`);
    assert.ok(fastest < 3, `bearing ${bearing}: at a walk (${fastest.toFixed(1)} m/s)`);
    assert.ok(Math.hypot(rider.mount.at[0] - start[0], rider.mount.at[1] - start[1]) < 3, `bearing ${bearing}: a step or two`);
    assert.equal(orders.charged?.end, 'beside', `bearing ${bearing}: ${orders.charged?.end}`);
    if (w.events.some((event) => (event.kind === 'landed' || event.kind === 'blocked') && event.attacker === rider.id)) met += 1;
  }
  assert.ok(met >= 3, `met him from ${met} of 4 bearings`);
  // Far off: the charge.
  const far = besideHim(PRESETS.saber, 2, 12, PRESETS.knight);
  const farOrders = newOrders();
  farOrders.requests.push({ move: 'gladiusCut', zone: 'head', strength: 'quick', at: far.w.time });
  advance(far.w, 1 / 60, (world, dt) => directFighter(world, far.rider, farOrders, dt));
  assert.equal(farOrders.charge?.phase, 'charge');
});

test('the mêlée rule: near and slow is a mêlée; galloping past the same man, or far off, is a charge', () => {
  const { rider, man } = besideHim(PRESETS.saber, 2.4, 0.3, PRESETS.knight);
  assert.equal(closeIn(rider, man, 'gladiusCut'), true);
  rider.mount.speed = 9;
  rider.mount.velocity = yawRotate([9, 0, 0], rider.mount.yaw);
  assert.equal(closeIn(rider, man, 'gladiusCut'), false, 'at the gallop he is inside the horse\'s turn: ridden past and wheeled');
  const far = besideHim(PRESETS.saber, 0, 9, PRESETS.knight);
  assert.equal(closeIn(far.rider, far.man, 'gladiusCut'), false);
});

test('a man pressed against the horse\'s flank is cut at with a short cut drawn in toward him: the sabre meets him where the wide cut went over him', () => {
  let landed = 0;
  for (const out of [0.5, 0.65]) {
    for (const ahead of [0.35, 0]) {
      for (const seed of [1, 2, 3]) {
        const w = riderAndMan('sabre', 'yari', seed);
        const [rider, man] = w.fighters;
        const horse = rider.mount;
        const right = yawRotate([0, 0, -1], horse.yaw);
        const forward = yawRotate([1, 0, 0], horse.yaw);
        placeFighter(man, horse.at[0] + right[0] * out + forward[0] * ahead, horse.at[1] + right[2] * out + forward[2] * ahead);
        advance(w, 0.3);
        const orders = newOrders();
        orders.requests.push({ move: 'gladiusCut', zone: 'head', strength: 'quick', at: w.time });
        advance(w, 1.2, (world, dt) => directFighter(world, rider, orders, dt));
        if (w.events.some((event) => event.kind === 'landed' && event.attacker === rider.id)) landed += 1;
      }
    }
  }
  // (Drawn in, 2026-11-29: 6 of 12; the wide cut, 1.)
  assert.ok(landed >= 4, `landed ${landed} of 12`);
});

test('from the saddle a katana is held in one hand, the other free for the reins, and in both again on foot; an ōdachi stays in both', () => {
  const { w, rider } = besideHim(PRESETS.samurai, 3);
  assert.equal(rider.weapon.kind, 'katana');
  assert.equal(rider.weapon.spec.hands, 'one');
  assert.equal(rider.weapon.twoHanded, false);
  assert.deepEqual(rider.intent.weaponArms, [rider.weapon.main]);
  assert.ok(dismount(w, rider));
  advance(w, 0.2);
  assert.equal(rider.weapon.spec.hands, 'two', 'on foot, both hands');
  assert.equal(rider.weapon.twoHanded, true);
  const odachi = besideHim({ ...PRESETS.samurai, style: 'odachi' }, 3);
  assert.equal(odachi.rider.weapon.kind, 'odachi');
  assert.equal(odachi.rider.weapon.spec.hands, 'two', 'the ōdachi in both from the saddle');
});
