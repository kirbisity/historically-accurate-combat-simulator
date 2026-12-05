// A story interlude on a stage (story/interlude.js): who is played and who runs out into the dark are the interlude's data (its `cast`);
// the other one's flight is run in the world's own step (levelmode/level.js startFlight), so the same night plays out the same at any
// frame rate, and its first scream is far enough from the player standing in the yard that the rounds it brings look for it in the
// street, not where he stands. Once a life, and never a lock on the chapter after it (story/life.js).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { P } from '../src/body.js';
import { thinkAll } from '../src/ai.js';
import { createLevelWorld, levelThink } from '../src/levelmode/level.js';
import { levelPreset } from '../src/levelmode/presets.js';
import { updateStage } from '../src/levelmode/stage.js';
import { mindState } from '../src/levelmode/awareness.js';
import { PYONGYANG_NIGHT } from '../src/levelmode/stages/pyongyang-night.js';
import { INTERLUDE_LAST_NIGHT } from '../src/story/chapters/lastnight.js';
import { INTERLUDES } from '../src/story/chapters/index.js';
import { interludeDecoy, interludeFlight, interludeLiftAt } from '../src/story/interlude.js';
import { PY_NIGHT } from '../src/places/pyongyang.js';
import { storyEnterChapter, storyInterludeDue, storyInterludePassed, storyNewLife, storyRetry } from '../src/story/life.js';
import { advance } from '../src/physics.js';

const def = INTERLUDE_LAST_NIGHT;
const hips = (fighter) => [fighter.x[P.pelvis * 3], fighter.x[P.pelvis * 3 + 2]];
const step = (world, dt) => {
  updateStage(world);
  levelThink(world, dt);
  thinkAll(world, dt, new Set([0]));
};

/**
 * The opening's dark as the game plays it: the stage's world with `who` played, the decoy's flight begun, `seconds` of the game's own
 * 1/60 s steps in frames of `perFrame` (1 at 60 fps, 4 at 15). The world, the flight, the first scream's place, and where each round
 * that went to look went.
 */
function dark(who, { perFrame = 1, seconds = 40 } = {}) {
  const world = createLevelWorld(PYONGYANG_NIGHT, levelPreset(def.cast[who].preset), { seed: PYONGYANG_NIGHT.seed });
  const flight = interludeFlight(world, def, who);
  let first = null;
  const looked = {};
  for (let frame = 0; frame < (seconds * 60) / perFrame; frame += 1) {
    for (let k = 0; k < perFrame; k += 1) {
      advance(world, 1 / 60, step);
      const decoy = world.fighters[flight.id];
      if (!first && decoy.screaming) first = hips(decoy);
      for (const guard of world.fighters.filter((fighter) => fighter.spawn?.role === 'enemy' && !fighter.dormant)) {
        const mind = world.stage.aware.minds[guard.id];
        if (mindState(world, guard.id) === 'search' && !looked[guard.spawn.id]) looked[guard.spawn.id] = [mind.lastSeen.x, mind.lastSeen.z];
      }
    }
  }
  return { world, flight, first, looked };
}

test('who is played and who runs out are the interlude\'s data, not the night stage\'s: interlude.js does not import it', () => {
  const world = createLevelWorld(PYONGYANG_NIGHT, levelPreset(def.cast.father.preset), { seed: PYONGYANG_NIGHT.seed });
  assert.equal(interludeDecoy(world, def, 'father').spawn.id, def.cast.father.decoy);
  assert.equal(interludeDecoy(world, def, 'daughter').spawn.id, def.cast.daughter.decoy);
  assert.notEqual(def.cast.father.decoy, def.cast.daughter.decoy);
  // (Another cast, the same stage: the data decides.)
  assert.equal(interludeDecoy(world, { ...def, cast: { father: { preset: 'pyFather', decoy: 'decoyFather' } } }, 'father').spawn.id, 'decoyFather');
  for (const choice of def.choice.choices) assert.ok(def.cast[choice.who]?.preset, choice.who);
  assert.doesNotMatch(readFileSync(new URL('../src/story/interlude.js', import.meta.url), 'utf8'), /stages\/pyongyang-night/);
});

test('the decoy\'s flight is the world\'s step: the same night at 60, 30 and 15 frames a second, and its dark lifts', () => {
  const at = (run) => run.world.fighters.filter((fighter) => !fighter.dormant).map((fighter) => hips(fighter).map((value) => value.toFixed(4)).join()).join(' | ');
  const sixty = dark('father', { perFrame: 1 });
  assert.equal(at(dark('father', { perFrame: 2 })), at(sixty));
  assert.equal(at(dark('father', { perFrame: 4 })), at(sixty));
  assert.ok(sixty.flight.done !== null && sixty.flight.done < 40, `gone at ${sixty.flight.done}`);
  assert.equal(sixty.world.fighters[sixty.flight.id].dormant, true, 'held out of the world again');
});

test('the dark lifts a short way into the flight, not at its end: the other one is still running, far down the street, out of sight', () => {
  for (const who of ['father', 'daughter']) {
    const world = createLevelWorld(PYONGYANG_NIGHT, levelPreset(def.cast[who].preset), { seed: PYONGYANG_NIGHT.seed });
    const flight = interludeFlight(world, def, who);
    const liftAt = interludeLiftAt(world, def, flight);
    assert.ok(liftAt - world.time <= 12, `${who}: dark for ${liftAt - world.time} s`);
    while (world.time < liftAt) advance(world, 1 / 60, step);
    assert.equal(flight.done, null, `${who}: still running as the dark lifts`);
    const me = hips(world.fighters[0]);
    const them = hips(world.fighters[flight.id]);
    assert.ok(Math.hypot(them[0] - me[0], them[1] - me[1]) > 2 * PY_NIGHT.visibility, `${who}: at ${them} as the dark lifts`);
  }
});

test('the first scream is in the street, not at his side: the rounds it brings look for it there, well away from where he stands', () => {
  for (const who of ['father', 'daughter']) {
    const { world, first, looked } = dark(who);
    const me = hips(world.fighters[0]);
    assert.ok(Math.hypot(first[0] - me[0], first[1] - me[1]) > 20, `${who}: first scream at ${first}`);
    assert.ok(Object.keys(looked).length >= 1, `${who}: the scream draws a round to look`);
    for (const [id, spot] of Object.entries(looked)) assert.ok(Math.hypot(spot[0] - me[0], spot[1] - me[1]) > 20, `${who}: ${id} looks at ${spot}`);
  }
});

test('an interlude is due once a life before its chapter; passed (played through or left on its stage) it never locks the chapter', () => {
  const life = storyNewLife(null);
  const night = INTERLUDES.find((each) => each.id === 'lastNight');
  assert.equal(storyInterludeDue(life, night.before, INTERLUDES), night);
  assert.equal(storyInterludeDue(life, night.before - 1, INTERLUDES), null);
  // (Left on its stage, from the menu: passed for this life, so the chapter is next.)
  storyInterludePassed(life, night.id);
  assert.equal(storyInterludeDue(life, night.before, INTERLUDES), null);
  // A retry of the chapter is the life as it entered it: still passed.
  storyEnterChapter(life, { n: night.before, year: 1593 });
  assert.equal(storyInterludeDue(storyRetry(life), night.before, INTERLUDES), null);
  // A new life plays it again.
  assert.equal(storyInterludeDue(storyNewLife(life), night.before, INTERLUDES), night);
});
