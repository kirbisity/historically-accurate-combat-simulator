// The music per mode and per place: Last Stand Squad's run has its scene's piece as a battle has; a stage's place with a piece of its own
// (manifest PLACE_MUSIC: Dunnottar's Old Drain) plays it in place of the stage's, chosen with a margin at its edge (music.js musicPlaceAt) so that
// walking along the edge does not flip it; the boss and the stings still win over it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MUSIC, createMusic, musicMoment, musicPlaceAt, musicPlaces } from '../src/audio/music.js';
import { MUSIC_CUES, PLACE_MUSIC, SCENE_MUSIC, cueFor } from '../src/audio/music/manifest.js';
import { LAST_GATE } from '../src/lastgate.js';
import { mechanismsOf, regionContains, stageTerrain } from '../src/levelmode/stage.js';
import { floorAt } from '../src/physics/terrain.js';
import { DUNNOTTAR, DUNNOTTAR_SEWER_ROUTE } from '../src/levelmode/stages/dunnottar.js';
import { DN_CAVE, DN_CESSPOOL, DN_REST } from '../src/levelmode/stages/dunnottar-sewer.js';

// (Dunnottar's two pieces, until their files are in: their tests wait with them.)
const waiting = MUSIC_CUES.unknownJourney && MUSIC_CUES.deathDestiny ? false : "waiting for Dunnottar's two pieces' files";

test('Last Stand Squad plays The unknown ghastly enemy, as a battle plays its piece', () => {
  assert.equal(SCENE_MUSIC[LAST_GATE.place], 'ghastlyEnemy');
  assert.equal(MUSIC_CUES.ghastlyEnemy.title, 'The unknown ghastly enemy');
  const moment = musicMoment({ game: 'lastgate', worldId: 4, worldAge: 10 });
  assert.equal(moment.moment, 'opening');
  assert.equal(cueFor(LAST_GATE.place, moment.moment), 'ghastlyEnemy');
  // (Its end is a defeat, as every run ends: the sting wins.)
  assert.equal(cueFor(LAST_GATE.place, musicMoment({ game: 'lastgate', worldId: 4, outcome: 'defeat' }).moment), 'defeat');
  // (A quick fight, the sandbox, a story chapter: still no opening.)
  for (const game of ['sandbox', 'story', 'home']) assert.equal(musicMoment({ game, worldId: 4 }).moment, null, game);
});

test('Dunnottar opens on The unknown journey, its Old Drain on The death destiny; the boss and the stings win over both', { skip: waiting }, () => {
  assert.equal(cueFor('dunnottar', 'opening'), 'unknownJourney');
  assert.equal(MUSIC_CUES.unknownJourney.title, 'The unknown journey');
  assert.equal(cueFor('dunnottar', 'opening', 'sewer'), 'deathDestiny');
  assert.equal(MUSIC_CUES.deathDestiny.title, 'The death destiny');
  assert.equal(cueFor('dunnottar', 'boss', 'sewer'), 'bossChoir');
  for (const outcome of ['victory', 'defeat']) assert.equal(cueFor('dunnottar', outcome, 'sewer'), outcome);
  // (A place another scene has not named is no place: its own opening.)
  assert.equal(cueFor('colosseum', 'opening', 'sewer'), 'roman');
  // Each place is an opening of its own (so the change is a cue's change); a boss fight in it is the boss's moment.
  const level = { game: 'level', worldId: 9, worldAge: 100 };
  assert.notEqual(musicMoment({ ...level, place: 'sewer' }).key, musicMoment(level).key);
  assert.equal(musicMoment({ ...level, place: 'sewer', boss: true }).moment, 'boss');
  assert.equal(musicMoment({ ...level, place: 'sewer', outcome: 'defeat', outcomeAt: 5 }).moment, 'defeat');
  // Every place names a looped cue, and a place of the scene's stage.
  for (const [scene, places] of Object.entries(PLACE_MUSIC)) {
    for (const [place, cue] of Object.entries(places)) assert.equal(MUSIC_CUES[cue]?.loop, true, `${scene} ${place}: ${cue}`);
  }
  assert.deepEqual(musicPlaces('dunnottar', DUNNOTTAR).map((place) => place.name), Object.keys(PLACE_MUSIC.dunnottar));
});

test("Dunnottar's Old Drain is its `sewer` section: along the drain's route he is in it, on the cliff path and in the crypt he is not", { skip: waiting }, () => {
  const places = musicPlaces('dunnottar', DUNNOTTAR);
  const [drain] = places;
  assert.equal(drain.region, DUNNOTTAR.sections.find((section) => section.id === 'sewer').bounds, 'the section\'s own bounds');
  // (The route's points are on the drain's floor (its own solids': not the shelf and the hill over it): a man's hips stand about a metre over it.)
  const hips = (x, floor, z) => [x, floor + 1, z];
  const states = Object.fromEntries(mechanismsOf(DUNNOTTAR).map((mechanism) => [mechanism.id, mechanism.state]));
  const drainFloor = stageTerrain(DUNNOTTAR, ['sewer'], states);
  const route = DUNNOTTAR_SEWER_ROUTE.filter((leg) => leg.to === 'sewer');
  assert.ok(route.length >= 3);
  for (const leg of route) {
    for (const [x, z] of leg.points) {
      const floor = floorAt(drainFloor, x, z, 2);
      assert.ok(Number.isFinite(floor), `${leg.name} at ${x}, ${z}: a floor`);
      assert.equal(musicPlaceAt(places, null, hips(x, floor, z), regionContains), 'sewer', `${leg.name} at ${x}, ${z}`);
    }
  }
  assert.equal(musicPlaceAt(places, null, hips(DN_REST.at[0], DN_REST.at[1], DN_REST.at[2]), regionContains), 'sewer', 'the brazier');
  assert.equal(musicPlaceAt(places, null, hips(DN_CESSPOOL.at[0], DN_CESSPOOL.rim, DN_CESSPOOL.at[2] + DN_CESSPOOL.radius + 1), regionContains), 'sewer', 'the rim walk');
  // Out: the start on the cliff, the gorge shelf over the cave, the landing outside its mouth, the crypt's sea-gate chamber.
  const start = DUNNOTTAR.start.at;
  assert.equal(musicPlaceAt(places, null, hips(start[0], start[1], start[2]), regionContains), null, 'the cliff path');
  assert.equal(musicPlaceAt(places, null, hips(DN_CAVE.x, 0, 30), regionContains), null, 'the shelf over the first drain');
  assert.equal(musicPlaceAt(places, null, hips(DN_CAVE.x, DN_CAVE.floor, DN_CAVE.face + 4), regionContains), null, 'the landing outside the mouth');
  assert.equal(musicPlaceAt(places, null, hips(4, 1.4, -37.9), regionContains), null, 'the sea-gate chamber');
});

test('the place is entered at its edge and left only a margin past it: walking along the edge does not flip it', () => {
  const box = { at: [0, 0], size: [10, 10], y: [-2, 4] };
  const places = [{ name: 'drain', region: box }];
  const at = (x, held) => musicPlaceAt(places, held, [x, 1, 0], regionContains);
  // In from outside: only once he stands in it.
  assert.equal(at(5.5, null), null);
  assert.equal(at(4.9, null), 'drain');
  // Out: held until he is the margin past the edge.
  assert.equal(at(5 + MUSIC.placeMargin * 0.6, 'drain'), 'drain');
  assert.equal(at(5 + MUSIC.placeMargin + 0.1, 'drain'), null);
  // A walk along the edge, weaving a metre either side of it: one change in, none back.
  let held = null;
  const heard = [];
  for (let step = 0; step < 40; step += 1) {
    held = at(5 + Math.cos(step * 0.7), held);
    heard.push(held);
  }
  const changes = heard.filter((name, index) => index > 0 && name !== heard[index - 1]).length;
  assert.equal(changes, 1, heard.join(' '));
  // (With no margin the same walk flips it at every crossing.)
  let bare = null;
  let flips = 0;
  for (let step = 0; step < 40; step += 1) {
    const next = musicPlaceAt(places, bare, [5 + Math.cos(step * 0.7), 1, 0], regionContains, 0);
    if (step > 0 && next !== bare) flips += 1;
    bare = next;
  }
  assert.ok(flips > 5, `${flips} flips with no margin`);
  // Up and down too (a stair out of it): the margin is in y as well.
  assert.equal(musicPlaceAt(places, 'drain', [0, 4 + MUSIC.placeMargin * 0.6, 0], regionContains), 'drain');
  assert.equal(musicPlaceAt(places, 'drain', [0, 4 + MUSIC.placeMargin + 0.1, 0], regionContains), null);
  // A held place that this scene does not have (another stage's) is let go.
  assert.equal(musicPlaceAt(places, 'nowhere', [20, 1, 0], regionContains), null);
  assert.deepEqual(musicPlaces('dunnottar', null), [], 'no stage, no places');
  assert.deepEqual(musicPlaces('colosseum', DUNNOTTAR), [], 'a scene with no places');
});

/** A stand-in AudioContext for the music player (as test/audiosfx.test.js's): gains and buffer sources that only remember what they were told. */
function fakeAudio() {
  const param = () => ({ value: 1, setValueAtTime(value) { this.value = value; }, linearRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = () => ({ connect() {}, disconnect() {} });
  return {
    currentTime: 0,
    createGain: () => ({ ...node(), gain: param() }),
    createBufferSource: () => ({ ...node(), start() {}, stop() {} }),
    decodeAudioData: async (bytes) => ({ duration: 60, bytes: bytes.byteLength }),
  };
}

test('the player: into the drain the death cue, out of it the journey again, the boss over it', { skip: waiting }, async () => {
  const music = createMusic(fakeAudio(), { connect() {} });
  globalThis.fetch = async (file) => ({ ok: true, arrayBuffer: async () => new Uint8Array(readFileSync(file)).buffer });
  const tick = async (info, when) => {
    music.update({ ...musicMoment({ game: 'level', worldId: 3, worldAge: 300, ...info }), scene: 'dunnottar', place: info.place ?? null }, when);
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  await tick({}, 1);
  assert.equal(music.status().id, 'unknownJourney');
  await tick({ place: 'sewer' }, 60);
  assert.equal(music.status().id, 'deathDestiny');
  assert.equal(music.status().moment, 'opening');
  await tick({ place: 'sewer', boss: true }, 90);
  assert.equal(music.status().id, 'bossChoir');
  await tick({ place: 'sewer' }, 200);
  assert.equal(music.status().id, 'deathDestiny', 'the boss down: the drain\'s again');
  await tick({}, 260);
  assert.equal(music.status().id, 'unknownJourney', 'out of the drain: the journey again');
});
