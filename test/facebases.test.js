// The base heads' shares (src/facebases.js): every reference set's and face's data whole, the fallback from a region to the
// nearest set, and what the head builder is handed for a cast.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FACE_BASES, FACE_SETS, FACE_SET_PLACES, FACE_SHAPE_SLIDERS, baseWeightsFor, leadingBase, regionBaseWeights, setFaceIds, setForRegion, shapeForCast } from '../src/facebases.js';
import { FACE_SHAPE_IDS } from '../src/facecustom/schema.js';
import { REGION_PLACES } from '../src/faceregions.js';
import { HEAD_GRID_DATA } from '../src/headgrid-data.js';

const whole = (weights) => Math.abs(Object.values(weights).reduce((sum, share) => sum + share, 0) - 1) < 1e-9 && Object.values(weights).every((share) => share >= 0);

test('at most five bases, each with a lattice for both sexes; every one of the 29 sets has whole shares of them for each sex', () => {
  assert.ok(FACE_BASES.length >= 2 && FACE_BASES.length <= 5);
  for (const sex of ['male', 'female']) assert.deepEqual(Object.keys(HEAD_GRID_DATA[sex].bases), FACE_BASES);
  assert.equal(FACE_SETS.length, 29);
  for (const set of FACE_SETS) {
    assert.equal(FACE_SET_PLACES[set].length, 2);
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

test('a region with no set of its own takes the nearest on the map, and the regions whose people came from elsewhere take their people\'s', () => {
  for (const region of Object.keys(REGION_PLACES)) assert.ok(FACE_SETS.includes(setForRegion(region)), region);
  assert.equal(setForRegion('england'), 'british');
  assert.equal(setForRegion('japan'), 'japanese');
  assert.equal(setForRegion('peru'), 'preColonialAndean');
  assert.equal(setForRegion('vietnam'), 'thai');
  assert.equal(setForRegion('chadCameroon'), 'westAfrican');
  assert.equal(setForRegion('taiwan'), 'chinese');
  assert.equal(setForRegion('argentina'), 'spanish');
  assert.equal(setForRegion('nowhere'), null);
  assert.ok(whole(regionBaseWeights(['england', 'japan'], 'male', 0.3)));
  assert.ok(regionBaseWeights(['england', 'japan'], 'male', 0.3).eastAsian > regionBaseWeights(['england'], 'male').eastAsian);
});

test('what the head builder is handed for a cast: a set\'s shares and its face\'s sliders; a cast of regions, the nearest sets\'; a made face, no sliders', () => {
  const cast = shapeForCast({ set: 'korean', faceId: 'korean-w2', sex: 'female' });
  assert.deepEqual(cast.weights, baseWeightsFor('korean', 'female'));
  assert.equal(cast.sliders, FACE_SHAPE_SLIDERS['korean-w2']);
  assert.equal(cast.relief, leadingBase(cast.weights));
  assert.ok(FACE_BASES.includes(cast.relief));
  // Today's cast: two regions' composites blended, a seed.
  const regional = { primary: { sex: 'male', region: 'england' }, secondary: { sex: 'male', region: 'germany' }, blend: 0.3, detail: { seed: 57.3 } };
  const shaped = shapeForCast(regional);
  assert.equal(shaped.set, 'british');
  assert.ok(whole(shaped.weights) && shaped.weights.westEurasian > 0.7);
  assert.equal(shaped.faceId, 'british-m2');
  assert.equal(shaped.sliders, FACE_SHAPE_SLIDERS['british-m2']);
  assert.deepEqual(shapeForCast(regional), shaped, 'the same cast, the same head');
  assert.deepEqual(shapeForCast({ regions: ['england', 'germany'], blend: 0.3, sex: 'male', detail: { seed: 57.3 } }).weights, shaped.weights);
  // A made face's cast: its own shares, no sliders of a reference face.
  const made = shapeForCast({ ...regional, custom: {}, weights: { african: 2, eastAsian: 2 } });
  assert.equal(made.sliders, null);
  assert.equal(made.weights.african, 0.5);
  assert.equal(shapeForCast({ ...regional, custom: {} }).sliders, null);
  // A cast of nothing known is still a head.
  assert.ok(whole(shapeForCast({}).weights) && whole(shapeForCast(null).weights));
});
