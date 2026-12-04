// The cold's ground contact (src/physics/afflictions.js AFFLICT.cold.ground): a man crawling or lying on cold ground loses heat to it by
// touch, by what it is; the Pyongyang night's air (physics/config.js pyongyangNight); standing still makes no work heat (physics/heat.js).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRESETS } from '../src/body.js';
import { advance, createWorld } from '../src/physics.js';
import { slabOf } from '../src/physics/terrain.js';
import { WORLD } from '../src/physics/config.js';
import { heatMark, stepHeat } from '../src/physics/heat.js';
import { AFFLICT, chillOf, groundContact } from '../src/physics/afflictions.js';
import { createStageWorld } from '../src/levelmode/stage.js';
import { levelPreset } from '../src/levelmode/presets.js';
import { pyongyangBattle } from '../src/story/battles/03-pyongyang.js';
import { storyNewLife } from '../src/story/life.js';

/** `run` with the ground chilling a man down in every world, as the owner may yet decide (AFFLICT.cold.ground.everywhere), then as it was. */
function everywhere(run) {
  const was = AFFLICT.cold.ground.everywhere;
  AFFLICT.cold.ground.everywhere = true;
  try {
    return run();
  } finally {
    AFFLICT.cold.ground.everywhere = was;
  }
}

/**
 * A man of `preset` held lying (or crawling) on a flat battle's open ground (earth) at `place` for `seconds`, the ground chilling
 * everywhere: his harm.
 */
function downInBattle(preset, place, pose, seconds, { ear = false } = {}) {
  return everywhere(() => {
    const world = createWorld([{ ...structuredClone(PRESETS[preset]) }], { seed: 1, place, arena: { halfX: 50, halfZ: 50 } });
    if (ear) world.ear = { x: 0, y: 1.6, z: 0, radius: 20 };
    const fighter = world.fighters[0];
    for (let t = 0; t < seconds; t += 0.1) {
      fighter.crawling = pose === 'crawl';
      fighter.state = pose === 'lying' ? 'down' : 'up';
      fighter.rootVelocity[0] = pose === 'crawl' ? 0.5 : 0;
      stepHeat(world, fighter, 0.1);
      heatMark(fighter);
    }
    return { world, fighter, harm: fighter.coldHarm ?? 0, hands: fighter.cold.hands };
  });
}

/**
 * A flat yard floored with `style` (audio/surface.js's names), in `climate`'s air, its ground chilling a man down on it (`groundChill`, as
 * the Last Night's does); `who` at its middle (the starved rebel, in rags).
 */
function yard(style, climate = 'pyongyangNight', { groundChill = true, who = structuredClone(PRESETS.starved) } = {}) {
  const section = { id: 'a', name: 'A', bounds: [{ at: [0, 0], size: [60, 60] }], terrain: [{ ...slabOf([0, 0], [60, 60], 0, { id: 'floor' }), style }], portals: [], spawns: [], items: [], levers: [], gates: [], ladders: [] };
  const stage = { id: 'yard', title: 'Yard', sea: -8, climate, groundChill, start: { section: 'a', at: [0, 0, 0], facing: 0 }, sections: [section] };
  return createStageWorld(stage, who, { seed: 3, awareness: false });
}

/**
 * The man held in a pose ('stand', 'crawl', 'lying') at `speed` m/s, drawing `draw` stamina a second (a run's), for `seconds`: his chill and
 * cold harm over time ({ chill, harm, numbAt: s to chill 1, harmAt: s to the first harm }), and the world.
 */
function chilled(style, pose, seconds, { speed = 0, draw = 0, climate, groundChill, who } = {}) {
  const world = yard(style, climate, { groundChill, who });
  const fighter = world.fighters[0];
  const dt = 0.1;
  let numbAt = null;
  let harmAt = null;
  for (let t = 0; t < seconds; t += dt) {
    fighter.crawling = pose === 'crawl';
    fighter.state = pose === 'lying' ? 'down' : 'up';
    fighter.rootVelocity[0] = speed;
    fighter.rootVelocity[1] = 0;
    fighter.stamina = 0.8 - draw * dt;
    stepHeat(world, fighter, dt);
    fighter.stamina = 0.8;
    heatMark(fighter);
    if (numbAt === null && chillOf(fighter) >= 1) numbAt = t;
    if (harmAt === null && (fighter.coldHarm ?? 0) > 0) harmAt = t;
  }
  return { world, fighter, chill: chillOf(fighter), harm: fighter.coldHarm ?? 0, numbAt, harmAt };
}

test('the night\'s air: pyongyangNight, colder and damper than the day\'s Pyongyang; a stage names its own (temperate if none)', () => {
  const climates = WORLD.heat.climates;
  assert.ok(climates.pyongyangNight.air <= -8 && climates.pyongyangNight.air >= -11, `${climates.pyongyangNight.air}`);
  assert.ok(climates.pyongyangNight.air < climates.pyongyang.air && climates.pyongyangNight.humidity > climates.pyongyang.humidity);
  assert.equal(yard('snow').climate.air, climates.pyongyangNight.air);
  assert.equal(yard('snow', null).climate.air, climates.temperate.air);
});

test('what he touches: only crawling or lying, by the floor\'s material; earth and mud freeze in a frost, mud is never under water\'s cold', () => {
  const contact = (style, pose, air = -9) => {
    const world = yard(style);
    const fighter = world.fighters[0];
    fighter.cold = { hands: null, harm: 0 };
    fighter.crawling = pose === 'crawl';
    fighter.state = pose === 'lying' ? 'down' : 'up';
    return groundContact(world, fighter, air);
  };
  assert.equal(contact('snow', 'stand'), null);
  const snow = contact('snow', 'crawl');
  assert.deepEqual(snow, { share: AFFLICT.cold.ground.pose.crawl, tau: AFFLICT.cold.ground.kinds.snow.tau, at: -9, frozen: true });
  assert.equal(contact('snow', 'crawl', 4).at, 0, 'snow is never above freezing');
  assert.equal(contact('snow', 'lying').share, AFFLICT.cold.ground.pose.lying);
  assert.equal(contact('earth', 'crawl').tau, AFFLICT.cold.ground.kinds.frozen.tau, 'frozen earth');
  assert.equal(contact('earth', 'crawl', 10).tau, AFFLICT.cold.ground.kinds.earth.tau, 'earth in a thaw');
  assert.equal(contact('mud', 'crawl', 0.2).at, AFFLICT.cold.ground.kinds.mud.least);
  assert.equal(contact('flags', 'crawl').tau, AFFLICT.cold.ground.kinds.stone.tau, 'a stage\'s flags are stone');
  // Faster than the air, slower than water: every kind between.
  for (const [name, kind] of Object.entries(AFFLICT.cold.ground.kinds)) assert.ok(kind.tau > 1 && kind.tau <= AFFLICT.cold.wetTau, name);
});

test('crawling on snow at the night\'s air in rags numbs his hands in a few minutes and, lingering, harms him; standing chills him slower', () => {
  const crawl = chilled('snow', 'crawl', 600, { speed: 0.5 });
  const stand = chilled('snow', 'stand', 600);
  assert.ok(crawl.numbAt !== null && crawl.numbAt < 240, `crawling: numb at ${crawl.numbAt} s`);
  assert.ok(stand.numbAt > crawl.numbAt * 1.5, `standing: numb at ${stand.numbAt} s`);
  assert.ok(crawl.harmAt < stand.harmAt, `harm from ${crawl.harmAt} s crawling, ${stand.harmAt} s standing`);
  assert.ok(crawl.harm > 2 * stand.harm, `ten minutes: ${crawl.harm.toFixed(2)} crawling, ${stand.harm.toFixed(2)} standing`);
  // Lying on it as well; stone and ice draw harder than snow (snow conducts little).
  assert.ok(chilled('snow', 'lying', 600).harm > stand.harm);
  assert.ok(chilled('flags', 'crawl', 120, { speed: 0.5 }).chill > chilled('snow', 'crawl', 120, { speed: 0.5 }).chill);
});

test('walking keeps him no colder than standing, and warmer than crawling; a run, the sprint\'s work, keeps his hands warm', () => {
  const walk = chilled('snow', 'stand', 300, { speed: 1.3 });
  const stand = chilled('snow', 'stand', 300);
  const crawl = chilled('snow', 'crawl', 300, { speed: 0.5 });
  const run = chilled('snow', 'stand', 300, { speed: 4, draw: 0.02 });
  assert.ok(walk.chill <= stand.chill + 1e-9 && walk.chill < crawl.chill, `walk ${walk.chill.toFixed(2)}, stand ${stand.chill.toFixed(2)}, crawl ${crawl.chill.toFixed(2)}`);
  assert.equal(run.chill, 0);
});

test('on the ground the harm can reach all of him, and he freezes to death; on his feet it stops at the hands\' half, and is kept', () => {
  const stand = chilled('snow', 'stand', 3000);
  assert.ok(stand.harm <= AFFLICT.cold.harmMost + 1e-9, `${stand.harm}`);
  const crawl = chilled('snow', 'crawl', 1500, { speed: 0.5 });
  assert.ok(crawl.harm >= AFFLICT.cold.fatal, `${crawl.harm} after 25 minutes crawling`);
  const { world, fighter } = crawl;
  fighter.crawling = false;
  fighter.state = 'up';
  advance(world, 1 / 60);
  assert.equal(fighter.state, 'out');
  assert.ok(world.events.some((event) => event.kind === 'killed' && event.fighter === fighter.id), 'froze to death');
  // Harm taken on the ground is not given back standing up.
  const back = chilled('snow', 'crawl', 700, { speed: 0.5 });
  const before = back.harm;
  assert.ok(before > AFFLICT.cold.harmMost, `${before}`);
  back.fighter.crawling = false;
  for (let t = 0; t < 30; t += 0.1) {
    stepHeat(back.world, back.fighter, 0.1);
    heatMark(back.fighter);
  }
  assert.ok(back.fighter.coldHarm >= before, 'kept');
});

test('standing still makes no work heat: a man shuffling under WORLD.heat.still warms no more than one stood still; walking does', () => {
  const core = (speed) => {
    const world = createWorld([{ ...PRESETS.starved }], { seed: 1, place: 'carrhae' });
    const fighter = world.fighters[0];
    for (let t = 0; t < 300; t += 0.1) {
      fighter.rootVelocity[0] = speed;
      stepHeat(world, fighter, 0.1);
      heatMark(fighter);
    }
    return fighter.heat.core;
  };
  assert.equal(core(WORLD.heat.still * 0.9), core(0));
  assert.ok(core(1.3) > core(0) + 0.01, `${core(1.3)} walking, ${core(0)} still`);
});

test('the ground is the world\'s own from its making: the same chill heard or not, drawn or headless', () => {
  const quiet = downInBattle('starved', 'pyongyang', 'lying', 300);
  const heard = downInBattle('starved', 'pyongyang', 'lying', 300, { ear: true });
  assert.equal(quiet.world.place, 'pyongyang');
  assert.equal(heard.hands, quiet.hands);
  assert.equal(heard.harm, quiet.harm);
  // (The ear does not write the place: the audio engine only reads the world.)
  assert.doesNotMatch(readFileSync(new URL('../src/audio/engine.js', import.meta.url), 'utf8'), /world\.place\s*=/);
});

test('a battle\'s ground chills no one unless the world asks (a stage\'s groundChill) or the setting says every world', () => {
  const world = createWorld([{ ...structuredClone(PRESETS.starved) }], { seed: 1, place: 'pyongyang', arena: { halfX: 50, halfZ: 50 } });
  const fighter = world.fighters[0];
  fighter.cold = { hands: null, harm: 0, shell: 0 };
  fighter.state = 'down';
  assert.equal(AFFLICT.cold.ground.everywhere, false, 'the default: only stages that ask');
  assert.equal(groundContact(world, fighter, -4), null);
  assert.ok(everywhere(() => groundContact(world, fighter, -4))?.frozen, 'frozen earth at -4 °C');
  assert.equal(chilled('snow', 'lying', 1, { groundChill: false }).world.groundChill, false);
});

test('no one freezes to death above freezing or on ground that is not frozen: there the harm stops at the hands\' half', () => {
  // (Sarhu's spring, +5 °C, an hour crawling on its earth in rags; Pyongyang's -4 °C on stone flags; the night's -9 °C on snow kills.)
  const spring = downInBattle('starved', 'abdali1619', 'crawl', 3600);
  assert.ok(spring.harm <= AFFLICT.cold.harmMost + 1e-9, `+5 °C: ${spring.harm}`);
  const flags = chilled('flags', 'crawl', 3600, { speed: 0.5, climate: 'pyongyang' });
  assert.ok(flags.harm <= AFFLICT.cold.harmMost + 1e-9, `stone at -4 °C: ${flags.harm}`);
  assert.ok(chilled('snow', 'crawl', 1500, { speed: 0.5 }).harm >= AFFLICT.cold.fatal);
});

test('a starved small body chills faster: the daughter (29.7 kg) before her father (45.5 kg), by her shell\'s heat store and her tissue', () => {
  const father = { who: levelPreset('pyFather') };
  const daughter = { who: levelPreset('pyDaughter') };
  const stood = (body) => chilled('snow', 'stand', 900, structuredClone(body));
  assert.ok(stood(daughter).fighter.cold.shell > stood(father).fighter.cold.shell * 1.1, 'her shell cools the faster');
  assert.ok(stood(daughter).chill > stood(father).chill, `standing a quarter hour: ${stood(daughter).chill} against ${stood(father).chill}`);
  const crawled = (body) => chilled('snow', 'crawl', 900, { ...structuredClone(body), speed: 0.5 });
  assert.ok(crawled(daughter).harm > crawled(father).harm, `crawling: ${crawled(daughter).harm} against ${crawled(father).harm}`);
  // A well-fed man (the samurai's body, more fat and muscle on more mass) cools slower than either.
  const fed = stood({ who: structuredClone(PRESETS.samurai) });
  assert.ok(fed.fighter.cold.shell < stood(father).fighter.cold.shell, `${fed.fighter.cold.shell}`);
  assert.ok(fed.fighter.heat.kit.tissue > stood(father).fighter.heat.kit.tissue);
});

test('the hanbok in winter: every layer, unpadded and worn, warmer than rags, short of ordinary dress', () => {
  const hanbok = AFFLICT.cold.dress.joseonCivilian;
  assert.ok(hanbok > AFFLICT.cold.dress.rags && hanbok < 1, `${hanbok}`);
  assert.equal(levelPreset('pyFather').outfit.kind, 'joseonCivilian');
});

test('a man frozen to death while crawling is no one\'s knockdown, his own least of all', () => {
  const { world, fighter } = chilled('snow', 'crawl', 1500, { speed: 0.5 });
  fighter.crawling = true;
  fighter.state = 'up';
  advance(world, 1 / 60);
  assert.equal(fighter.state, 'out');
  assert.equal(fighter.stats.knockdownsScored, 0);
  const killed = world.events.find((event) => event.kind === 'killed' && event.fighter === fighter.id);
  assert.equal(killed.attacker, -1);
});

test('a battle\'s length on cold ground freezes no one to death: ten minutes of Pyongyang, every man down on its frozen earth', () => {
  // (Ten minutes is past any battle's length, BATTLE_END.timeLimit; with the ground chilling everywhere, the owner's open question, and
  // every man lying from the first second, the worst of it.)
  everywhere(() => {
    const setup = pyongyangBattle.setup(storyNewLife(1), 1);
    const world = createWorld(setup.fighters, setup.options);
    for (const fighter of world.fighters) fighter.state = 'down';
    for (let t = 0; t < 600; t += 0.25) {
      for (const fighter of world.fighters) {
        if (fighter.state === 'out') continue;
        stepHeat(world, fighter, 0.25);
        heatMark(fighter);
      }
    }
    const worst = Math.max(...world.fighters.map((fighter) => fighter.coldHarm ?? 0));
    assert.ok(world.fighters.length > 50);
    assert.ok(worst < AFFLICT.cold.fatal, `the worst harm after ten minutes down: ${worst}`);
  });
});
