import test from 'node:test';
import assert from 'node:assert/strict';
import { P, PRESETS, buildBody, normaliseInputs } from '../src/body.js';
import { AI, chaseReach, quarterOf, routFear, stillFighting, thinkAll, trappedShare, yieldTo } from '../src/ai.js';
import { advance, breakJoint, createWorld, crawlStance, inFight } from '../src/physics.js';
import { contextAction, playerCrawl } from '../src/control.js';

const duel = (red, blue, seed = 3) => createWorld([{ inputs: structuredClone(PRESETS[red]), corner: 'red' }, { inputs: structuredClone(PRESETS[blue]), corner: 'blue' }], { seed });
const bodyOf = (preset) => buildBody(normaliseInputs(structuredClone(PRESETS[preset])));

test('on all fours a thin man has his knees close together, a heavy man wide apart', () => {
  const thin = crawlStance(bodyOf('contender'));
  const heavy = crawlStance(bodyOf('heavy'));
  const sumo = crawlStance(bodyOf('sumo'));
  assert.ok(thin.knee * 2 < 0.22, `thin knees ${(thin.knee * 200).toFixed(0)} cm apart`);
  assert.ok(heavy.knee > thin.knee * 1.3, 'heavy wider than thin');
  assert.ok(sumo.knee > heavy.knee, 'the heaviest widest');
  assert.ok(heavy.foot > heavy.knee && heavy.hand > heavy.knee, 'feet and hands outside the knees');
});

test('a side losing men fears it; a lone man or a pair do not', () => {
  const men = (count, corner) => Array.from({ length: count }, () => ({ inputs: structuredClone(PRESETS.contender), corner }));
  const world = createWorld([...men(10, 'red'), ...men(10, 'blue')], { seed: 2 });
  thinkAll(world, 1 / 60);
  const man = world.fighters[0];
  assert.equal(routFear(world, man), 0, 'nobody lost yet');
  for (const fallen of world.fighters.slice(1, 9)) fallen.state = 'out';
  thinkAll(world, 1 / 60);
  assert.ok(routFear(world, man) >= AI.rout.losses * 0.99, `80% of his side lost (over the ${AI.rout.lossesFull * 100}% that is full): the full fear of the rout`);
  const pair = duel('contender', 'contender');
  thinkAll(pair, 1 / 60);
  pair.fighters[0].state = 'out';
  assert.equal(routFear(pair, pair.fighters[1]), 0, 'a duel is no battle');
});

test('the broken of a big losing side run for their rear and leave the field; the battle ends', () => {
  const men = (count, corner, preset) => Array.from({ length: count }, () => ({ inputs: structuredClone(PRESETS[preset]), corner }));
  const world = createWorld([...men(6, 'red', 'heavy'), ...men(6, 'blue', 'light')], { seed: 5, arena: { halfX: 9, halfZ: 6 } });
  thinkAll(world, 1 / 60);
  const rear = world.sides.blue.rear;
  for (const man of world.fighters.filter((fighter) => fighter.corner === 'blue')) man.panicked = true;
  const start = world.fighters.filter((fighter) => fighter.corner === 'blue').map((fighter) => fighter.x[P.pelvis * 3] * rear[0] + fighter.x[P.pelvis * 3 + 2] * rear[1]);
  for (let t = 0; t < 12; t += 0.25) advance(world, 0.25, (current, dt) => thinkAll(current, dt));
  const blue = world.fighters.filter((fighter) => fighter.corner === 'blue');
  const moved = blue.map((fighter, index) => fighter.x[P.pelvis * 3] * rear[0] + fighter.x[P.pelvis * 3 + 2] * rear[1] - start[index]);
  assert.ok(moved.filter((metres) => metres > 1).length >= 3, `most ran back: ${moved.map((m) => m.toFixed(1)).join(', ')}`);
  assert.ok(blue.some((fighter) => fighter.fled || fighter.rallies), 'some reached the edge: fled, or came back');
  for (const fighter of blue.filter((each) => each.fled)) {
    assert.equal(inFight(fighter), false);
    assert.equal(fighter.dormant, true, 'off the field: gone, not standing at its edge');
  }
});

test('a broken man runs at a broken man\'s jog, not a charge; at the edge he comes back or leaves, never stands there', () => {
  const men = (count, corner, preset) => Array.from({ length: count }, () => ({ inputs: structuredClone(PRESETS[preset]), corner }));
  let rallied = 0;
  let left = 0;
  for (const seed of [5, 6]) {
    const world = createWorld([...men(6, 'red', 'heavy'), ...men(6, 'blue', 'light')], { seed, arena: { halfX: 9, halfZ: 6 } });
    thinkAll(world, 1 / 60);
    const blue = world.fighters.filter((fighter) => fighter.corner === 'blue');
    for (const man of blue) man.panicked = true;
    thinkAll(world, 1 / 60);
    const running = blue.filter((fighter) => fighter.panicked && fighter.goTo);
    assert.ok(running.length && running.every((fighter) => fighter.move <= AI.rout.pace + 1e-9), 'a jog, at most rout.pace of a run');
    for (let t = 0; t < 20; t += 0.25) advance(world, 0.25, (current, dt) => thinkAll(current, dt));
    rallied += world.events.filter((event) => event.kind === 'rally' && event.effects[0] === 'comes back to the fight').length;
    left += blue.filter((fighter) => fighter.fled).length;
    for (const fighter of blue) assert.ok((fighter.rallies ?? 0) <= AI.rout.rally.most, 'comes back at most rally.most times');
  }
  assert.ok(rallied > 0, `some came back (${rallied})`);
  assert.ok(left > 0, `some left the field (${left})`);
});

test('who crawls and who comes back: the hurt and spent go down; each return the less likely, none past the most', async () => {
  const { crawlShare, rallyChance } = await import('../src/ai.js');
  const world = duel('contender', 'contender');
  const man = world.fighters[0];
  man.fear = AI.panic.breakAt;
  const fresh = crawlShare(man);
  man.stamina = 0.1;
  man.legDamage.l = 1e4;
  assert.ok(crawlShare(man) > fresh + 0.3, `fresh ${fresh.toFixed(2)}, spent and lamed ${crawlShare(man).toFixed(2)}`);
  assert.ok(crawlShare(man) <= AI.rout.crawl.most);
  const other = world.fighters[1];
  const first = rallyChance(other);
  other.rallies = 1;
  assert.ok(rallyChance(other) < first && rallyChance(other) > 0);
  other.rallies = AI.rout.rally.most;
  assert.equal(rallyChance(other), 0);
});

test('a broken arm can put a man on his knees, panicked or not', () => {
  let crawled = 0;
  for (let seed = 1; seed <= 12; seed += 1) {
    const world = duel('heavy', 'light', seed);
    const man = world.fighters[1];
    breakJoint(world, man, 'lElbow');
    breakJoint(world, man, 'rElbow');
    for (let t = 0; t < 8 && !man.crawling; t += 0.25) advance(world, 0.25, (current, dt) => thinkAll(current, dt));
    if (man.crawling) crawled += 1;
  }
  assert.ok(crawled >= 4, `${crawled} of 12 with both arms broken went down to crawl`);
});

test('the player can go down to crawl and is still in the fight; up again if his legs bear him', () => {
  const world = duel('contender', 'contender');
  advance(world, 0.5, () => {});
  const me = world.fighters[0];
  assert.equal(playerCrawl(world, me, true), true);
  assert.ok(me.crawling);
  assert.equal(inFight(me), true, 'his own choice: still in it');
  assert.equal(contextAction(world, me), null, 'the special button offers no Stand: the Crawl button (reading Stand) is the one way up');
  assert.equal(playerCrawl(world, me, false), true);
  assert.ok(!me.crawling);
  playerCrawl(world, me, true);
  breakJoint(world, me, 'lKnee');
  assert.equal(playerCrawl(world, me, false), false, 'a broken knee will not stand him up');
});

test('fear: the deadlier his weapon than mine, the more I fear; equal arms little; the ring damps it; adrenaline most in an even fight', async () => {
  const { fearTarget, weaponDread } = await import('../src/ai.js');
  const { WEAPONS } = await import('../src/weapons.js');
  const world = createWorld([{ inputs: structuredClone(PRESETS.contender), corner: 'red' }, { inputs: structuredClone(PRESETS.contender), corner: 'blue' }], { seed: 1, arena: { halfX: 6.5, halfZ: 4.4 } });
  const [me, him] = world.fighters;
  const arm = (fighter, kind) => { fighter.weapon = kind ? { held: true, kind, spec: WEAPONS[kind] } : null; };
  const dread = (mine, his) => { arm(me, mine); arm(him, his); return weaponDread(me, him); };
  assert.equal(dread(null, null), 0);
  assert.ok(dread(null, 'knife') < dread(null, 'katana') && dread(null, 'katana') < dread(null, 'rifle'), 'knife < sword < gun');
  assert.ok(dread('katana', 'katana') < 0.15, 'sword against sword: little');
  assert.ok(dread('knife', 'katana') > dread('katana', 'katana'), 'a knife against a sword: more');
  // Far off, a sword is no fear yet; a gun still is, a little.
  const away = (metres) => { for (let index = 0; index < him.x.length; index += 3) him.x[index] += metres; };
  away(20);
  assert.equal(dread(null, 'katana'), 0, 'a sword 20 m off');
  assert.ok(dread(null, 'rifle') > 0 && dread(null, 'rifle') < 0.5, 'a rifle 20 m off: some');
  away(-20);
  arm(me, null); arm(him, null);
  const even = fearTarget(world, me, 0, him);
  arm(him, 'katana');
  const armed = fearTarget(world, me, -0.6, him);
  assert.ok(armed > even * 3 && armed > 0.5, `unarmed and outmatched against a sword: ${armed.toFixed(2)}`);
  // The ring: the same bout, unarmed, fears less.
  arm(him, null);
  me.legDamage.l = 1e3;
  const open = fearTarget(world, me, -0.5, him);
  world.arena = { ...world.arena, ring: true };
  assert.ok(fearTarget(world, me, -0.5, him) < open * 0.6, 'the ring damps fear');
  world.arena = { halfX: 6.5, halfZ: 4.4 };
  // Adrenaline: takes away more of the fear of an even fight than of a hopeless one.
  me.broken.add('lElbow');
  const share = (nerve, weapon) => {
    arm(him, weapon);
    me.adrenaline = 0;
    const calm = fearTarget(world, me, nerve, him);
    me.adrenaline = 1;
    const rushed = fearTarget(world, me, nerve, him);
    return rushed / calm;
  };
  assert.ok(share(0, null) < share(-0.9, 'rifle') - 0.3, `kept with adrenaline: even ${share(0, null).toFixed(2)}, hopeless ${share(-0.9, 'rifle').toFixed(2)}`);
});

test('a Victorian lady\'s hair decoration is hers to wear or leave off', async () => {
  // dressFor is the wardrobe's; it only needs THREE to be defined when the module loads.
  const stub = new Proxy(function () {}, { get: () => stub, construct: () => ({}), apply: () => stub });
  globalThis.THREE = stub;
  try {
    const { dressFor } = await import('../src/wardrobe.js');
    const { headgearOptions, defaultHeadgear } = await import('../src/outfits.js');
    const lady = (design, accessories) => ({ ...structuredClone(PRESETS.victorianLady), outfit: { kind: 'victorianLady', design }, accessories });
    assert.ok(headgearOptions('victorianLady').includes('hairDecor'), 'offered');
    assert.deepEqual(defaultHeadgear('victorianLady'), ['hairDecor'], 'on to begin with');
    for (const design of [1, 2, 4]) {
      assert.ok(dressFor(lady(design, ['hairDecor']), 0).head, `design ${design}: the decoration on`);
      assert.equal(dressFor(lady(design, []), 0).head, null, `design ${design}: and left off`);
    }
    assert.ok(dressFor({ ...structuredClone(PRESETS.knight) }, 0).head, 'a knight\'s helmet is not optional');
  } finally {
    delete globalThis.THREE;
  }
});

test('a beaten side fears it, and its runners come back the less (AI.rout beaten)', () => {
  const men = (count, corner) => Array.from({ length: count }, () => ({ inputs: structuredClone(PRESETS.contender), corner }));
  const world = createWorld([...men(6, 'red'), ...men(6, 'blue')], { seed: 2 });
  thinkAll(world, 1 / 60);
  const before = routFear(world, world.fighters[0]);
  const winners = routFear(world, world.fighters[6]);
  world.verdictPending = { winner: 'blue', loser: 'red', how: 'collapsed', time: 0 };
  assert.ok(Math.abs(routFear(world, world.fighters[0]) - before - AI.rout.beaten) < 1e-9, 'the beaten side fears its defeat');
  assert.equal(routFear(world, world.fighters[6]), winners, 'the winners do not');
  world.verdictPending = { winner: null, how: 'time', time: 0 };
  assert.ok(Math.abs(routFear(world, world.fighters[0]) - before) < 1e-9, 'a draw beats nobody');
});

test('the chase is the pursuer\'s wind and legs: a fresh man far, a blown one not at all, a rider furthest', () => {
  const world = duel('contender', 'contender');
  const [chaser, runner] = world.fighters;
  chaser.stamina = 1;
  const fresh = chaseReach(chaser, runner);
  assert.equal(fresh, AI.pursuit.within);
  chaser.stamina = AI.pursuit.spent;
  assert.equal(chaseReach(chaser, runner), 0, 'blown: he lets them go');
  chaser.stamina = 1;
  chaser.mount = {};
  assert.equal(chaseReach(chaser, runner), fresh * AI.pursuit.mounted, 'a rider rides them down');
  chaser.mount = null;
  runner.mount = {};
  assert.ok(chaseReach(chaser, runner) < fresh, 'on foot after a rider: soon outrun');
});

test('a broken man caught yields: out of the fight, hands empty; spared by most armies, not by one that gives no quarter', () => {
  const men = (count, corner) => Array.from({ length: count }, () => ({ inputs: structuredClone(PRESETS.contender), corner }));
  const world = createWorld([...men(5, 'red'), ...men(5, 'blue')], { seed: 7 });
  thinkAll(world, 1 / 60);
  const [runner] = world.fighters;
  const captor = world.fighters[5];
  assert.equal(quarterOf(world, 'blue'), AI.quarter.spare, 'unset: most men spared');
  // Nobody near: not trapped; an enemy at his back: trapped.
  captor.x[P.pelvis * 3] = runner.x[P.pelvis * 3] + 30;
  assert.equal(trappedShare(world, runner).share, 0);
  for (let j = 0; j < captor.x.length / 3; j += 1) {
    captor.x[j * 3] = runner.x[j * 3] + 1.2;
    captor.x[j * 3 + 2] = runner.x[j * 3 + 2];
  }
  runner.panicked = true;
  runner.stamina = 0;
  const trapped = trappedShare(world, runner);
  assert.equal(trapped.captor, captor);
  assert.equal(trapped.share, 1, 'his wind gone: no running on');
  world.quarter = { red: undefined, blue: 1 };
  yieldTo(world, runner, captor);
  assert.ok(runner.yielded && runner.spared, 'spared');
  assert.ok(!stillFighting(runner), 'out of the fight');
  assert.ok(!runner.weapon?.held, 'hands empty');
  assert.ok(world.events.some((event) => event.kind === 'yield' && event.fighter === runner.id));
  const other = world.fighters[1];
  world.quarter.blue = 0;
  yieldTo(world, other, captor);
  assert.equal(other.spared, false, 'an army that gives no quarter');
});
