import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAMERA_BREATH, MOTION_BLUR, MOTION_BLUR_LEVELS, breathDefault, breathFade, breathOffset, motionBlurDefault, motionBlurLevelOf, motionBlurOn, shutterScale } from '../src/motionblur.js';
import { DEVICE_CLASSES } from '../src/deviceclass.js';

const desk = { kind: 'desktop', ...DEVICE_CLASSES.desktop };
const phone = { kind: 'phone', ...DEVICE_CLASSES.phone };
const tablet = { kind: 'tablet', ...DEVICE_CLASSES.tablet };

test('motion blur starts subtle on a desk and off on a phone, a tablet or a weak desk', () => {
  assert.equal(motionBlurDefault(desk), 'subtle');
  assert.equal(motionBlurDefault(phone), 'off');
  assert.equal(motionBlurDefault(tablet), 'off');
  assert.equal(motionBlurDefault({ ...desk, start: 'low' }), 'off');
});

test('the kept setting wins over the device; anything else kept falls back to the device', () => {
  assert.deepEqual(MOTION_BLUR_LEVELS, ['off', 'subtle', 'cinematic']);
  assert.equal(motionBlurLevelOf('cinematic', phone), 'cinematic');
  assert.equal(motionBlurLevelOf('off', desk), 'off');
  assert.equal(motionBlurLevelOf(null, desk), 'subtle');
  assert.equal(motionBlurLevelOf('bogus', phone), 'off');
  assert.equal(typeof MOTION_BLUR.storageKey, 'string');
  assert.notEqual(MOTION_BLUR.storageKey, MOTION_BLUR.breathKey);
});

test('stills are never streaked, nor the lowest tier, nor off', () => {
  assert.equal(motionBlurOn('subtle', {}), true);
  assert.equal(motionBlurOn('subtle', { still: true }), false);
  assert.equal(motionBlurOn('cinematic', { still: true }), false);
  assert.equal(motionBlurOn('subtle', { tier: 'low' }), false);
  assert.equal(motionBlurOn('off', {}), false);
});

test('the shutter is a time: the same streak per second of motion at any frame rate', () => {
  // A thing crossing the screen at a steady speed moves twice as far in a 30 fps frame as in a 60 fps one.
  for (const level of ['subtle', 'cinematic']) {
    const at60 = shutterScale(level, 1 / 60) * (1 / 60);
    const at30 = shutterScale(level, 1 / 30) * (1 / 30);
    const at144 = shutterScale(level, 1 / 144) * (1 / 144);
    assert.ok(Math.abs(at60 - at30) < 1e-12 && Math.abs(at60 - at144) < 1e-12);
  }
  assert.equal(shutterScale('subtle', 1 / 60), 0.5);
  assert.equal(shutterScale('off', 1 / 60), 0);
  assert.equal(shutterScale('subtle', 0), 0);
  assert.ok(MOTION_BLUR.levels.cinematic.most > MOTION_BLUR.levels.subtle.most);
});

test('the breath is small and slow: centimetres, a fraction of a degree, almost no roll', () => {
  let most = { move: 0, turn: 0, roll: 0, step: 0 };
  let before = breathOffset(0);
  for (let t = 0; t < 120; t += 1 / 60) {
    const now = breathOffset(t);
    most.move = Math.max(most.move, Math.hypot(now.x, now.y, now.z));
    most.turn = Math.max(most.turn, Math.abs(now.yaw), Math.abs(now.pitch));
    most.roll = Math.max(most.roll, Math.abs(now.roll));
    most.step = Math.max(most.step, Math.abs(now.yaw - before.yaw) * 60);
    before = now;
  }
  assert.ok(most.move < 0.05, `drift ${most.move} m`);
  assert.ok(most.turn < (0.5 * Math.PI) / 180, `turn ${most.turn} rad`);
  assert.ok(most.roll < (0.05 * Math.PI) / 180, `roll ${most.roll} rad`);
  assert.ok(most.step < 0.01, `turn rate ${most.step} rad/s`);
  for (const key of ['x', 'y', 'z', 'yaw', 'pitch', 'roll']) for (const [hz] of CAMERA_BREATH[key]) assert.ok(hz >= 0.1 && hz <= 0.3);
});

test('the breath stands aside while the camera moves fast, and is off for less motion and on a phone', () => {
  assert.equal(breathFade(0, 0), 1);
  assert.equal(breathFade(CAMERA_BREATH.fadeSpeed * 2, 0), 0);
  assert.equal(breathFade(0, CAMERA_BREATH.fadeTurn * 2), 0);
  assert.equal(breathDefault(desk, false), true);
  assert.equal(breathDefault(desk, true), false);
  assert.equal(breathDefault(phone, false), false);
});

test('stills draw no blur and no breath: only the page\'s own frames are live; a capture is held; portraits have no motion', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const view = readFileSync(new URL('../src/motionblurview.js', import.meta.url), 'utf8');
  // The page's frame loop alone marks its frames live; playFrames, feelFrames and the portraits never do.
  assert.equal((main.match(/scene\.motion\.live = true/g) ?? []).length, 1);
  assert.match(main, /scene\.motion\.held = Boolean\(state\.captureHeld\)/);
  assert.doesNotMatch(main, /portraitView\.motion/);
  assert.match(view, /still: !motion\.hooks && \(!motion\.live \|\| motion\.held \|\| motion\.automated\)/);
  assert.match(main, /automated: Boolean\(globalThis\.navigator\?\.webdriver\)/);
  assert.match(view, /motion\.live && !motion\.held && !motion\.automated/);
  assert.match(view, /if \(!motion\) return false;/);
});
