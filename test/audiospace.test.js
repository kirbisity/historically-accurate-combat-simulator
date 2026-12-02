// The distance model (audio/ear.js heardAt, audio/acoustics.js openAirSend) and the listener apart from the circle: far sounds are
// faint, dull and mostly the open-air tail; in a closed room its own reverb takes over; watching, the camera is the listener (with the
// makeup) while the circle stays at the focus; and the far field counts by the circle, so no man is heard twice.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { P } from '../src/body.js';
import { EAR, OPEN_AIR_SOUND, airCutoff, createListener, earDirection, heardAt, heardGain, placeListener, tailShare, watchMakeup } from '../src/audio/ear.js';
import { OPEN_ROOM, openAirSend, probeRays, reverbSend, roomFromProbe } from '../src/audio/acoustics.js';
import { soundCandidates } from '../src/audio/families.js';
import { countSectors, createSectors } from '../src/audio/farfield.js';
import { floorAt } from '../src/physics/terrain.js';
import { cameraTerrain } from '../src/levelmode/stage.js';
import { levelPreset } from '../src/levelmode/presets.js';
import { createLevelWorld } from '../src/levelmode/level.js';
import { DUNNOTTAR } from '../src/levelmode/stages/dunnottar.js';

/** A three.js camera's matrixWorld elements: at `eye`, looking along the ground at `yaw` (0: toward -z). */
function cameraLooking(yaw, eye = [0, 1.7, 0]) {
  const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const back = [Math.sin(yaw), 0, Math.cos(yaw)];
  return [...right, 0, 0, 1, 0, 0, ...back, 0, ...eye, 1];
}
const man = (x, z, extra = {}) => {
  const fighter = { x: new Float64Array(60), state: 'up', contacts: new Set(), punch: null, ...extra };
  fighter.x[P.pelvis * 3] = x;
  fighter.x[P.pelvis * 3 + 2] = z;
  return fighter;
};

test('the tail\'s share rises with the distance: near dry, far mostly tail; and far is fainter and duller too', () => {
  assert.ok(Math.abs(tailShare(3) - 3 / 28) < 1e-12);
  assert.equal(tailShare(OPEN_AIR_SOUND.half), 0.5);
  assert.ok(tailShare(60) > 0.69 && tailShare(60) < 0.72);
  let last = { gain: Infinity, cutoff: Infinity, tail: -1 };
  for (const r of [1, 3, 8, 15, 40, 80]) {
    const heard = heardAt(r, { floored: false });
    assert.ok(heard.gain <= last.gain && heard.cutoff <= last.cutoff && heard.tail > last.tail, `at ${r} m`);
    last = heard;
  }
  assert.equal(heardAt(80, { floored: false }).cutoff, airCutoff(80));
});

test('outdoors every voice is sent to the tail by its distance; in a closed room the room\'s reverb takes over', () => {
  for (const r of [2, 15, 40]) assert.ok(Math.abs(openAirSend(OPEN_ROOM, r) - tailShare(r)) < 1e-12, 'the open air: the tail alone');
  const castle = cameraTerrain(createLevelWorld(DUNNOTTAR, levelPreset('forger'), { seed: 1 }));
  const head = [-48.5, floorAt(castle, -48.5, 33, -3) + 1.6, 33];
  const drain = roomFromProbe(probeRays(castle, null, head));
  for (const r of [3, 8, 15]) {
    assert.ok(reverbSend(drain, r) > tailShare(r), `the drain's reverb wins at ${r} m`);
    assert.equal(openAirSend(drain, r), 0);
  }
  // Never both at full: the two sends together are the larger of the two.
  const half = { ...OPEN_ROOM, wet: 0.25, critical: 4 };
  for (const r of [1, 5, 30]) assert.ok(Math.abs(reverbSend(half, r) + openAirSend(half, r) - Math.max(reverbSend(half, r), tailShare(r))) < 1e-12);
});

test('playing: the listener is his head (distance) with the camera\'s direction, no makeup; the circle is round his head', () => {
  const listener = placeListener(createListener(), [3, 1.7, 4], cameraLooking(0.3, [3, 4, 12]), false);
  assert.deepEqual([listener.x, listener.y, listener.z], [3, 1.7, 4]);
  assert.deepEqual([listener.circle.x, listener.circle.y, listener.circle.z], [3, 1.7, 4]);
  assert.equal(listener.makeup, 1);
});

test('watching: the camera is the listener, the circle stays at the focus, and the makeup makes up half the distance\'s loss at the focus', () => {
  const focus = [0, 1.6, 0];
  for (const back of [3, 15, 30, 60]) {
    const listener = placeListener(createListener(), focus, cameraLooking(0, [0, 1.6, back]), true);
    assert.deepEqual([listener.x, listener.z], [0, back], 'the listener is the camera');
    assert.deepEqual([listener.circle.x, listener.circle.z], [0, 0], 'the circle does not move with it');
    assert.equal(listener.makeup, watchMakeup(back));
    const atFocus = heardGain(earDirection(listener, 0, 1.6, 0).distance, listener.makeup);
    assert.ok(Math.abs(atFocus - 1 / Math.sqrt(back * OPEN_AIR_SOUND.watchHeard)) < 1e-12, `the focus heard as from the mean of ${back} m and the set distance`);
  }
  // A wider view is fainter at the focus, but by half the distance's loss: 3 dB a doubling.
  const focusDb = (back) => 20 * Math.log10(heardGain(back, watchMakeup(back)));
  assert.ok(Math.abs(focusDb(15) - focusDb(30) - 10 * Math.log10(2)) < 1e-9);
  assert.equal(watchMakeup(2), 1, 'no makeup closer than the set distance');
  assert.equal(watchMakeup(12), 2);
  assert.equal(watchMakeup(500), OPEN_AIR_SOUND.watchMakeupMax, 'a wide view is fainter');
  // The camera 30 m back: a clash between it and the focus is louder and drier, one beyond the focus fainter and wetter, and the floor
  // does not flatten them; all three are kept (the thinning is the circle's), and the circle is what the simulation is told.
  const listener = placeListener(createListener(), focus, cameraLooking(0, [0, 12, 30]), true);
  const clash = (z) => ({ type: 'clash', speed: 12, a: 'blade', b: 'blade', x: 0, y: 1.2, z, t: 0 });
  const heard = soundCandidates([clash(15), clash(0), clash(-15)], listener).sort((a, b) => b.event.z - a.event.z);
  assert.equal(heard.length, 3);
  assert.ok(heard[0].atEar > heard[1].atEar + 3 && heard[1].atEar > heard[2].atEar + 3, heard.map((c) => c.atEar.toFixed(1)).join(' > '));
  assert.ok(heard.every((c) => Math.abs(c.reach - Math.hypot(c.event.z, 0.4)) < 1e-9), 'kept by the distance from the focus');
  assert.ok(tailShare(heard[0].distance) < tailShare(heard[2].distance) && airCutoff(heard[0].distance) > airCutoff(heard[2].distance));
  // The same clashes heard from the focus (playing there) are kept alike: the camera's distance changes how, not what.
  const there = soundCandidates([clash(15), clash(0), clash(-15)], placeListener(createListener(), focus, cameraLooking(0, [0, 12, 30]), false));
  assert.equal(there.length, heard.length);
  // A step 18 m from the focus but 12 m from the camera is not kept (the circle thins it), however near the camera.
  const step = { type: 'step', speed: 1.4, mass: 80, surface: 'grass', armour: 'none', x: 0, y: 0, z: 18, t: 0 };
  assert.equal(soundCandidates([step], listener).length, 0);
});

test('the far field counts by the circle, not by the camera: no man both a voice and in the din', () => {
  const focus = [0, 1.6, 0];
  // The camera pulled 30 m back over men past the circle; others inside the circle, far from the camera.
  const listener = placeListener(createListener(), focus, cameraLooking(0, [0, 12, 30]), true);
  const inside = [man(0, -15), man(10, -10), man(-5, 5), man(0, 19)];
  const outside = [man(0, 28, { punch: {} }), man(3, 32), man(-40, 0), man(0, -45, { punch: {} })];
  const sectors = createSectors();
  countSectors([...inside, ...outside], listener, sectors);
  assert.equal(sectors.men.reduce((a, b) => a + b, 0), outside.length, 'every man past the circle counted once, none inside it');
  // Under the camera, past the circle: counted, heard near (never nearer than the circle's edge); the far side's man fainter.
  const near = sectors.nearest.reduce((low, d) => Math.min(low, d), Infinity);
  assert.ok(near < 13, `the nearest far man is under the camera: ${near.toFixed(1)} m`);
  // Alone, the man under the camera is heard as from the circle's edge at the most (the din is no near voice).
  const alone = createSectors();
  countSectors([man(0, 28, { punch: {} })], listener, alone);
  const loudest = Math.max(...alone.clash);
  assert.ok(Math.abs(loudest - 10 ** (95 / 10) * heardGain(EAR.radius, listener.makeup, false) ** 2) < 1e-6 * loudest);
});
