// The device's class and the men's picture by tier (deviceclass.js): what a phone, a tablet and a desk are taken for, what each
// starts with, and how the written reaches follow the picture's rows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_CLASSES, DEVICE_RULES, PICTURE_TIERS, detailReach, deviceClassOf, pictureTierOf, readDeviceSignals, tierUnder } from '../src/deviceclass.js';
import { TIER_NAMES } from '../src/levelmode/quality.js';

const signals = (over = {}) => ({ coarse: false, touchPoints: 0, screen: [1440, 900], pixelRatio: 2, memoryGb: 8, cores: 10, asked: null, ...over });

test('a finger and a small screen is a phone, a finger and a big one a tablet, anything else a desk', () => {
  assert.equal(deviceClassOf(signals({ coarse: true, screen: [844, 390], pixelRatio: 3 })).kind, 'phone');
  assert.equal(deviceClassOf(signals({ coarse: true, screen: [390, 844], pixelRatio: 3 })).kind, 'phone', 'held upright it is the same phone');
  assert.equal(deviceClassOf(signals({ coarse: true, screen: [1180, 820] })).kind, 'tablet');
  assert.equal(deviceClassOf(signals({ coarse: true, screen: [DEVICE_RULES.tabletFrom, 960] })).kind, 'tablet');
  assert.equal(deviceClassOf(signals()).kind, 'desktop');
  assert.equal(deviceClassOf(signals({ touchPoints: 10 })).kind, 'desktop', 'a laptop with a touch screen is pointed at with a mouse first');
  assert.equal(deviceClassOf(signals({ coarse: true, screen: null })).kind, 'phone', 'a finger and no screen told: the smaller');
});

test('each class starts on its tier and is capped at its best; a weak desk starts a tier down', () => {
  assert.equal(deviceClassOf(signals({ coarse: true, screen: [844, 390] })).start, 'low');
  assert.equal(deviceClassOf(signals({ coarse: true, screen: [844, 390] })).best, 'medium');
  assert.equal(deviceClassOf(signals({ coarse: true, screen: [1180, 820] })).start, 'medium');
  assert.equal(deviceClassOf(signals()).start, 'high');
  assert.equal(deviceClassOf(signals({ coarse: true, screen: [844, 390] })).detailSide, 0.5, 'a phone is given the detail pictures at half their side');
  assert.equal(deviceClassOf(signals()).detailSide, 1);
  assert.equal(deviceClassOf(signals({ memoryGb: 4 })).start, 'medium');
  assert.equal(deviceClassOf(signals({ cores: 4 })).start, 'medium');
  assert.equal(deviceClassOf(signals({ memoryGb: null, cores: null })).start, 'high', 'a machine that does not say is taken as a desk');
  for (const [kind, entry] of Object.entries(DEVICE_CLASSES)) {
    assert.ok(TIER_NAMES.includes(entry.start) && TIER_NAMES.includes(entry.best), kind);
    assert.ok(TIER_NAMES.indexOf(entry.best) <= TIER_NAMES.indexOf(entry.start), `${kind} never starts above its best`);
  }
});

test('a class asked for in the address or by hand wins', () => {
  assert.equal(deviceClassOf(signals({ asked: 'phone' })).kind, 'phone');
  assert.equal(deviceClassOf(signals({ coarse: true, screen: [844, 390] }), 'desktop').kind, 'desktop');
  assert.equal(deviceClassOf(signals({ asked: 'phone' }), 'tablet').kind, 'tablet', 'by hand over the address');
  assert.equal(deviceClassOf(signals(), 'toaster').kind, 'desktop', 'an unknown class is not one');
});

test('the signals are read from the page without throwing, whatever it lacks', () => {
  assert.deepEqual(readDeviceSignals({}), { coarse: null, touchPoints: null, screen: null, pixelRatio: null, memoryGb: null, cores: null, asked: null });
  const read = readDeviceSignals({
    matchMedia: (query) => ({ matches: query === '(pointer: coarse)' }), navigator: { maxTouchPoints: 5, hardwareConcurrency: 6 },
    screen: { width: 844, height: 390 }, devicePixelRatio: 3, location: { search: '?device=tablet&x=1' },
  });
  assert.equal(read.coarse, true);
  assert.deepEqual(read.screen, [844, 390]);
  assert.equal(read.asked, 'tablet');
  assert.equal(readDeviceSignals({ location: { search: '?device=fridge' } }).asked, null);
  assert.equal(readDeviceSignals({ matchMedia: () => { throw new Error('no'); } }).coarse, null);
});

test('the tier a battle is drawn on: the quality held, else the class\'s start', () => {
  const phone = deviceClassOf(signals({ asked: 'phone' }));
  assert.equal(pictureTierOf(phone, 'auto'), 'low');
  assert.equal(pictureTierOf(phone, 'high'), 'high');
  assert.equal(pictureTierOf(deviceClassOf(signals()), 'auto'), 'high');
  assert.equal(pictureTierOf(deviceClassOf(signals()), 'low'), 'low');
  assert.equal(tierUnder('high', 'medium'), 'medium');
  assert.equal(tierUnder('low', 'medium'), 'low');
  assert.equal(tierUnder('medium', 'high'), 'medium');
});

test('the high tier draws with the reaches as written, whatever the picture\'s rows', () => {
  for (const rows of [200, 585, 1080, 2160]) assert.equal(detailReach('high', rows), 1);
  assert.equal(PICTURE_TIERS.high.armsShadow, 'all');
  assert.equal(PICTURE_TIERS.high.batchLooks, 'exact');
});

test('the lower tiers keep a man\'s height in pixels: the reaches follow the rows, between the least and the written', () => {
  // A phone in landscape at 1.5: 585 rows.
  assert.ok(Math.abs(detailReach('low', 585) - 585 / 1080) < 1e-9);
  assert.equal(detailReach('low', 200), PICTURE_TIERS.low.reachLeast);
  assert.equal(detailReach('low', 1266), 1, 'a phone held upright has a desk\'s rows: a man is as tall in pixels');
  assert.equal(detailReach('medium', 400), PICTURE_TIERS.medium.reachLeast);
  assert.equal(detailReach('medium', 1080), 1);
  assert.equal(detailReach('low', 0), 1, 'no picture yet: as written');
  assert.equal(detailReach('nonsense', 500), 1);
});

test('the cloth\'s folds by class: a phone draws one set, the rest both', async () => {
  const { DEVICE_CLASSES } = await import('../src/deviceclass.js');
  assert.equal(DEVICE_CLASSES.phone.clothFolds, 1);
  assert.equal(DEVICE_CLASSES.tablet.clothFolds, 2);
  assert.equal(DEVICE_CLASSES.desktop.clothFolds, 2);
});
