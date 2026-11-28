// The base heads' shares (src/facebases.js): every reference set's and face's data whole, the fallback from a region to the
// nearest set, and what the head builder is handed for a cast.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FACE_BASES, FACE_SHAPE_SLIDERS, baseWeightsFor, leadingBase, regionBaseWeights, setFaceIds, setForRegion, shapeForCast } from '../src/facebases.js';
import { FACE_SETS as CATALOGUE } from '../src/facecatalog.js';
import { FACE_SHAPE_IDS } from '../src/facecustom/schema.js';
import { LEGACY_REGION_SETS } from '../src/faceregions.js';

const FACE_SETS = Object.keys(CATALOGUE);
import { HEAD_GRID_DATA } from '../src/headgrid-data.js';

const whole = (weights) => Math.abs(Object.values(weights).reduce((sum, share) => sum + share, 0) - 1) < 1e-9 && Object.values(weights).every((share) => share >= 0);

test('at most five bases, each with a lattice for both sexes; every one of the 29 sets has whole shares of them for each sex', () => {
  assert.ok(FACE_BASES.length >= 2 && FACE_BASES.length <= 5);
  for (const sex of ['male', 'female']) assert.deepEqual(Object.keys(HEAD_GRID_DATA[sex].bases), FACE_BASES);
  assert.equal(FACE_SETS.length, 29);
  for (const set of FACE_SETS) {
    for (const sex of ['male', 'female']) {
      const weights = baseWeightsFor(set, sex);
      assert.deepEqual(Object.keys(weights), FACE_BASES);
      assert.ok(whole(weights), `${set} ${sex}`);
    }
  }
  // The sets a base is anchored on are mostly that base; a set between groups is a mix; a set there is not is an even share.
  assert.ok(baseWeightsFor('japanese', 'male').eastAsian > 0.7 && baseWeightsFor('westAfrican', 'female').african > 0.7 && baseWeightsFor('dutch', 'male').westEurasian > 0.7);
  assert.ok(Object.values(baseWeightsFor('uzbek', 'male')).filter((share) => share > 0.1).length >= 2);
  assert.ok(Object.values(baseWeightsFor('nowhere', 'male')).every((share) => Math.abs(share - 1 / FACE_BASES.length) < 1e-12));
});

test('every one of the 232 reference faces has its own sliders: the customiser\'s shape sliders, off neutral, within 0..255', () => {
  let count = 0;
  for (const set of FACE_SETS) {
    for (const sex of ['male', 'female']) {
      for (const faceId of setFaceIds(set, sex)) {
        const sliders = FACE_SHAPE_SLIDERS[faceId];
        assert.ok(sliders, faceId);
        count += 1;
        for (const [id, value] of Object.entries(sliders)) assert.ok(FACE_SHAPE_IDS.includes(id) && Number.isInteger(value) && value >= 0 && value <= 255 && value !== 128, `${faceId}.${id}`);
      }
    }
  }
  assert.equal(count, 232);
  assert.equal(Object.keys(FACE_SHAPE_SLIDERS).length, 232);
});

test('an origin is its own set, and an old region\'s name the set that stands for it', () => {
  for (const set of FACE_SETS) assert.equal(setForRegion(set), set);
  for (const [region, set] of Object.entries(LEGACY_REGION_SETS)) assert.equal(setForRegion(region), set, region);
  assert.equal(setForRegion('nowhere'), null);
  const whole = (weights) => Math.abs(Object.values(weights).reduce((sum, share) => sum + share, 0) - 1) < 1e-9;
  assert.ok(whole(regionBaseWeights(['british', 'japanese'], 'male', 0.3)));
  assert.ok(regionBaseWeights(['british', 'japanese'], 'male', 0.3).eastAsian > regionBaseWeights(['british'], 'male').eastAsian);
  assert.ok(whole(regionBaseWeights(['nowhere'], 'male')));
});

test('what the head builder is handed for a cast: a set\'s shares and its face\'s sliders; a cast of regions, the nearest sets\'; a made face, no sliders', () => {
  const cast = shapeForCast({ set: 'korean', faceId: 'korean-w2', sex: 'female' });
  assert.deepEqual(cast.weights, baseWeightsFor('korean', 'female'));
  assert.equal(cast.sliders, FACE_SHAPE_SLIDERS['korean-w2']);
  assert.equal(cast.relief, leadingBase(cast.weights));
  assert.ok(FACE_BASES.includes(cast.relief));
  // A made face's cast: its own shares, no sliders of a reference face.
  const made = shapeForCast({ set: 'british', faceId: 'british-m2', sex: 'male', custom: {}, weights: { african: 2, eastAsian: 2 } });
  assert.equal(made.sliders, null);
  assert.equal(made.weights.african, 0.5);
  assert.equal(shapeForCast({ set: 'british', faceId: 'british-m2', sex: 'male', custom: {} }).sliders, null);
  // A cast of origins alone: its first two origins' sets.
  const regional = shapeForCast({ regions: ['british', 'german'], blend: 0.3, sex: 'male' });
  assert.equal(regional.set, 'british');
  assert.ok(whole(regional.weights) && regional.weights.westEurasian > 0.7 && regional.sliders === null);
  // A cast of nothing known is still a head.
  assert.ok(whole(shapeForCast({}).weights) && whole(shapeForCast(null).weights));
});
