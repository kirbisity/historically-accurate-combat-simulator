import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliseInputs, PRESETS } from '../src/body.js';
import { thinkAll } from '../src/ai.js';
import { advance, createWorld, placeFighter, throwPunch } from '../src/physics.js';
import { POLITIES } from '../src/factions.js';
import { customUnitsOf } from '../src/custombattle.js';
import { cardsOf } from '../src/roster.js';
import { manCost } from '../src/armycost.js';
import { outfitOf } from '../src/outfits.js';
import { MATCHLOCK, WEAPONS } from '../src/weapons.js';
import { STYLES } from '../src/moves.js';
import { bulletHit } from '../src/physics/ranged.js';
import { atRange } from '../src/physics/ballistics.js';
import { canSetForHorse } from '../src/physics/setpoint.js';
import { unitNote } from '../src/unitnotes.js';
import { setLang, tname } from '../src/i18n.js';
import { orderMan } from '../src/cast.js';
import { generalsOf } from '../src/randomarmy.js';
import { seededRandom } from '../src/physics.js';

const CJK = /[一-鿿]/;

test('Kirbisity (optimal): the faction loads, its five tiers (six ranks) and cards build, each costed by armycost, every word in Chinese too', () => {
  const faction = POLITIES.optimal;
  assert.ok(faction && faction.periods[0].armies.includes('optimal'));
  const ranks = customUnitsOf('optimal').filter((unit) => unit.army === 'optimal');
  // (Delta's foot carry the pike or the halberd: a pyramid's `styles` picks, scenarios.js ARMIES.optimal.pyramids.)
  assert.deepEqual(ranks.map((unit) => unit.id.split('.').slice(1).join('.')), ['alpha.lance', 'beta.warhammer', 'gamma.espadaRodela', 'pike.pike', 'pike.halberd', 'shot.matchlock', 'epsilon.spearGun', 'lancer.lance']);
  for (const unit of ranks) {
    const man = unit.make(0);
    // (The men on the Plan, epsilon, steadier still: nothing left to lose but the way back.)
    assert.equal(outfitOf(man).spec.courage, ['epsilon', 'lancer'].includes(unit.rank) ? 0.95 : 0.85, `${unit.id}: the order's steadiness`);
    assert.ok(manCost(man).total > 0, unit.id);
    assert.ok(unitNote(unit.id)?.zh, `${unit.id} note`);
  }
  // The cheapest is the lay brother, the dearest the brother-knight on his barded horse.
  const cost = Object.fromEntries(ranks.map((unit) => [unit.rank, manCost(unit.make(0)).total]));
  assert.ok(cost.epsilon < cost.shot && cost.shot < cost.beta && cost.beta < cost.alpha);
  // Its six tiers' cards and the shadow king's, who never takes the field: its general is a brother-knight. Each man's pod.
  assert.equal(cardsOf('optimal').length, 7);
  assert.equal(generalsOf('optimal').general.rank, 'alpha');
  assert.deepEqual(ranks.map((unit) => unit.make(0).pod), ['alpha', 'beta', 'gamma', 'delta', 'delta', 'deltaShot', 'epsilon', 'epsilonHorse']);
  const king = cardsOf('optimal').find((card) => card.key === 'kirbis');
  assert.ok(unitNote('kirbis')?.zh && outfitOf(king.inputs).spec.bulletRating === 900, 'the shadow king: his note, the richest proof harness');
  assert.ok(manCost(king.inputs).total > cost.beta, 'and the dearest man on foot');
  setLang('zh');
  try {
    for (const word of [faction.label, faction.periods[0].label, ...ranks.map((unit) => unit.label), ...cardsOf('optimal').map((card) => card.title), WEAPONS.spearGun.label, STYLES.spearGunPoint.label, outfitOf(ranks[0].make(0)).spec.label, orderMan(seededRandom(3), 'epsilon', 'spearGun').name]) {
      assert.ok(CJK.test(tname(word)), word);
    }
  } finally {
    setLang('en');
  }
});

/** A matchlock ball from `metres` off into `part` of a man of `rank` (cast.js ORDER_RANKS; the proof harness's beta by default). */
function ballAt(part, metres, rank = 'beta', style = 'warhammer') {
  const gunner = { ...PRESETS.contender, sex: 'male', style: 'matchlock', outfit: { kind: 'footman', design: 1 }, accessories: [] };
  const world = createWorld([{ inputs: gunner, corner: 'red' }, { inputs: orderMan(seededRandom(5), rank, style), corner: 'blue' }], { seed: 1 });
  world.random = () => 1;
  const share = (atRange(MATCHLOCK.projectile, metres).speed / MATCHLOCK.projectile.velocity) ** 2;
  const event = { effects: [] };
  bulletHit(world, world.fighters[0], { fighter: world.fighters[1], capsule: { key: part, a: 0, b: 1 }, throat: false, point: [0, 1, 0] }, [1, 0, 0], event, { ...MATCHLOCK, energy: MATCHLOCK.energy * share }, 1);
  return event;
}

test('the order\'s proof breast turns a matchlock ball at range, not at the muzzle (the game\'s rule: proof to 800 J); a limb is not proved', () => {
  const dented = (event) => event.effects.some((effect) => effect.includes('dents the plate'));
  for (const metres of [25, 40, 80]) assert.ok(dented(ballAt('trunk', metres)), `breast at ${metres} m`);
  for (const metres of [2, 10]) assert.ok(!dented(ballAt('trunk', metres)), `breast at ${metres} m: the ball goes through`);
  assert.ok(!dented(ballAt('rThigh', 40)), 'the cuisse was never proved');
});

test('the spear-gun fires once, is never reloaded or resupplied, and then sets for horse as a spear', () => {
  const brother = orderMan(seededRandom(7), 'epsilon', 'spearGun');
  const target = normaliseInputs({ ...structuredClone(PRESETS.contender), sex: 'male', style: 'unskilled', accessories: [] });
  const world = createWorld([{ inputs: brother, corner: 'red' }, { inputs: target, corner: 'blue' }], { seed: 1, arena: { halfX: 12, halfZ: 6 } });
  placeFighter(world.fighters[0], -6, 0);
  placeFighter(world.fighters[1], 6, 0);
  advance(world, 0.5);
  const gunner = world.fighters[0];
  assert.ok(gunner.weapon.loaded && !canSetForHorse(gunner), 'loaded, it is a gun');
  assert.ok(throwPunch(world, gunner, 'fireLong', 'body'));
  advance(world, 2);
  assert.ok(world.events.some((event) => (event.kind === 'shot' || event.kind === 'misfire') && event.attacker === gunner.id));
  if (world.events.some((event) => event.kind === 'misfire' && event.attacker === gunner.id)) return;
  assert.equal(gunner.weapon.loaded, false);
  assert.ok(gunner.weapon.spent, 'its one charge gone');
  assert.equal(gunner.style, 'spearGunPoint', 'he takes up the point');
  assert.ok(canSetForHorse(gunner), 'and can set it for horse');
  advance(world, 20);
  assert.ok(!gunner.weapon.loaded && !world.events.some((event) => event.kind === 'reloaded' || event.kind === 'resupplied'));
});

test('a lay brother left to the AI shoots once at a horseman riding at him, then sets his point', () => {
  const brother = orderMan(seededRandom(11), 'epsilon', 'spearGun');
  const rider = orderMan(seededRandom(13), 'gamma', 'lance');
  const world = createWorld([{ inputs: brother, corner: 'red' }, { inputs: rider, corner: 'blue' }], { seed: 2, arena: { halfX: 30, halfZ: 10 } });
  placeFighter(world.fighters[0], -10, 0);
  placeFighter(world.fighters[1], 25, 0);
  const gunner = world.fighters[0];
  let braced = false;
  for (let second = 0; second < 25 && !braced; second += 0.1) {
    advance(world, 0.1, (current, dt) => thinkAll(current, dt));
    if (gunner.brace) braced = true;
  }
  const shots = world.events.filter((event) => (event.kind === 'shot' || event.kind === 'misfire') && event.attacker === gunner.id);
  assert.ok(shots.length <= 1, 'never a second shot');
  assert.ok(gunner.weapon?.spent || gunner.state !== 'up', 'fired');
  assert.ok(braced || gunner.state !== 'up', 'set for the horse');
});

test('every armoured tier\'s trunk is proof by its plate (the concept art\'s BULLET-PROOF breasts): the thinner breast stops the ball only further off', () => {
  // Proof (J) by tier, and the range (m) past which a matchlock ball dents it and short of which it goes through.
  const PROOF = { alpha: [800, 'lance', 25, 12], beta: [800, 'warhammer', 25, 12], pike: [700, 'pike', 36, 25], gamma: [650, 'espadaRodela', 42, 33], epsilon: [600, 'spearGun', 52, 40] };
  const dented = (event) => event.effects.some((effect) => effect.includes('dents the plate'));
  for (const [rank, [rating, style, far, near]] of Object.entries(PROOF)) {
    assert.equal(outfitOf(orderMan(seededRandom(1), rank, style)).spec.bulletRating, rating, rank);
    assert.ok(dented(ballAt('trunk', far, rank, style)), `${rank} at ${far} m`);
    assert.ok(!dented(ballAt('trunk', near, rank, style)), `${rank} at ${near} m: through`);
  }
  // The arquebusier's brigandine is not proved.
  assert.equal(outfitOf(orderMan(seededRandom(1), 'shot', 'matchlock')).spec.bulletRating, undefined);
});

test('the light horseman rides with the lance and fights on foot with sword and round shield; the lay brother\'s breast leaves his belly in wool', () => {
  const world = createWorld([{ inputs: orderMan(seededRandom(2), 'gamma', 'espadaRodela'), corner: 'red' }], { seed: 1 });
  const rider = world.fighters[0];
  assert.ok(rider.mount && rider.style === 'lance' && rider.body.inputs.footStyle === 'espadaRodela');
  assert.equal(STYLES.espadaRodela.shield, 'rodela');
  const vest = outfitOf(orderMan(seededRandom(1), 'epsilon', 'spearGun'));
  assert.equal(vest.look.armor.kind, 'orderVest');
});

test('Kirbisity is cut close: every rank hangs no cloth loose (no swing or wind), black cloth over leather leggings; a landsknecht still sways', async () => {
  const { buildBody } = await import('../src/body.js');
  const { buildLoftBody } = await import('../src/loftbody.js');
  const { ORDER_RANKS } = await import('../src/cast.js');
  const loose = (mesh) => (mesh.sway ? Array.from(mesh.sway).filter((value) => value > 0.01).length : 0);
  for (const rank of Object.keys(ORDER_RANKS)) {
    const man = orderMan(seededRandom(3), rank);
    const { look } = outfitOf(man);
    assert.equal(look.fit, 'tight', rank);
    assert.equal(loose(buildLoftBody(buildBody(man))), 0, rank);
    if (look.bottom) assert.equal(look.bottom.kind, 'tights', rank);
    if (look.armor?.cloth) assert.ok(parseInt(look.armor.cloth.slice(1), 16) < 0x202020, `${rank}: black cloth`);
  }
  const landsknecht = normaliseInputs({ ...structuredClone(PRESETS.contender), outfit: { kind: 'landsknecht', design: 0 } });
  assert.ok(loose(buildLoftBody(buildBody(landsknecht))) > 0);
});
