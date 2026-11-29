// The base heads' shares (src/facebases.js): every reference set's and face's data whole, the fallback from a region to the
// nearest set, and what the head builder is handed for a cast.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FACE_BASES, baseWeightsFor, leadingBase, regionBaseWeights, setFaceIds, setForRegion, shapeForCast } from '../src/facebases.js';
import { FACE_SETS as CATALOGUE } from '../src/facecatalog.js';
import { faceHeadResidual, hasFaceHead } from '../src/faceheads.js';
import { FACE_HEAD_DATA } from '../src/faceheads-data.js';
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

test('every one of the 232 reference faces has a head of its own: a residual over the half lattice, nothing at the crown, the neck or the back', () => {
  let count = 0;
  for (const set of FACE_SETS) {
    for (const sex of ['male', 'female']) {
      for (const faceId of setFaceIds(set, sex)) {
        assert.ok(hasFaceHead(faceId), faceId);
        count += 1;
      }
    }
  }
  assert.equal(count, 232);
  assert.equal(Object.keys(FACE_HEAD_DATA.faces).length, 232);
  assert.equal(faceHeadResidual('nobody-m1'), null);
  const { rows, columns } = FACE_HEAD_DATA;
  for (const faceId of ['british-m2', 'westAfrican-w4', 'japanese-w4']) {
    const residual = faceHeadResidual(faceId);
    assert.equal(residual.length, rows * columns * 3);
    const size = (row, column) => Math.hypot(...[0, 1, 2].map((axis) => residual[(row * columns + column) * 3 + axis]));
    // (Head radii: a hundredth is a millimetre of a 10 cm head.)
    let most = 0;
    for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) most = Math.max(most, size(row, column));
    assert.ok(most > 0.01 && most < 0.12, `${faceId}: its largest move ${most}`);
    for (let column = 0; column < columns; column += 1) assert.ok(size(0, column) < 1e-3 && size(rows - 1, column) < 1e-3, `${faceId}: the crown and the neck`);
    for (let row = 0; row < rows; row += 1) assert.ok(size(row, columns - 1) < 1e-3, `${faceId}: the back`);
  }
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

test('what the head builder is handed for a cast: a set\'s shares and the face whose own head it is; a made face, its own shares, and the reference face it wears; a cast of origins, their sets\'', () => {
  const cast = shapeForCast({ set: 'korean', faceId: 'korean-w2', sex: 'female' });
  assert.deepEqual(cast.weights, baseWeightsFor('korean', 'female'));
  assert.equal(cast.residual, 'korean-w2');
  assert.equal(cast.relief, leadingBase(cast.weights));
  assert.ok(FACE_BASES.includes(cast.relief));
  // A made face's cast: its own shares; the reference face it wears, if it wears one and does not mix the bases by hand.
  const made = shapeForCast({ set: 'british', faceId: 'british-m2', sex: 'male', custom: {}, weights: { african: 2, eastAsian: 2 } });
  assert.equal(made.residual, null);
  assert.equal(made.weights.african, 0.5);
  assert.equal(shapeForCast({ set: 'british', faceId: 'british-m2', sex: 'male', custom: { photo: 'british-m3' }, weights: baseWeightsFor('british', 'male') }).residual, 'british-m3');
  assert.equal(shapeForCast({ set: 'british', faceId: 'british-m2', sex: 'male', custom: { photo: 'british-m3', bases: { african: 1 } }, weights: { african: 1 } }).residual, null);
  // A cast of origins alone: its first two origins' sets.
  const regional = shapeForCast({ regions: ['british', 'german'], blend: 0.3, sex: 'male' });
  assert.equal(regional.set, 'british');
  assert.ok(whole(regional.weights) && regional.weights.westEurasian > 0.7 && regional.residual === null);
  // A cast of nothing known is still a head.
  assert.ok(whole(shapeForCast({}).weights) && whole(shapeForCast(null).weights));
});
