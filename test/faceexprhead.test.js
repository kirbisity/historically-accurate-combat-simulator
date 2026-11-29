// The fight's expressions on a dealt face's head (no made face: the head every fighter is given): its landmarks read off its
// own points, the lips parted along the lip line, and the lip line's rows kept in the head drawn small.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLatticeHead, latticeLipRows } from '../src/headlattice.js';
import { HEAD_GRID_DATA } from '../src/headgrid-data.js';
import { PHOTO_ATLAS } from '../src/photoface.js';
import { HEAD_SKULL } from '../src/basebody.js';
import { faceHeadResidual } from '../src/faceheads.js';
import { shapeForCast } from '../src/facebases.js';
import { FACE_LANDMARK_PLACES, headExpressions, headMarks, jawShares, lipRows } from '../src/facecustom/solver.js';

const RADIUS = 0.1;
const SCALE = HEAD_SKULL.map((value) => value * RADIUS);

/** A dealt face's head as face.js builds it: its set's mix of the bases and its own residual, no sculptor. */
function dealtHead(faceId) {
  const female = /-w[1-4]$/.test(faceId);
  const shape = shapeForCast({ set: faceId.replace(/-[mw][1-4]$/, ''), faceId, sex: female ? 'female' : 'male' });
  return buildLatticeHead({ data: HEAD_GRID_DATA, radius: RADIUS, skull: HEAD_SKULL, shape: { morph: null }, atlas: PHOTO_ATLAS, weights: shape.weights, residual: faceHeadResidual(faceId), female });
}

for (const faceId of ['british-m2', 'westAfrican-w4']) {
  test(`a dealt head (${faceId}) takes the expressions: a shout parts its lips, the upper lip stays, the lower rides the jaw`, () => {
    const head = dealtHead(faceId);
    assert.equal(head.sculpted, null);
    const marks = headMarks(head);
    assert.ok(marks.noseTip[0] > marks.nasion[0] && marks.chin[1] < marks.mouth[1] && marks.hinge[0] < marks.chin[0]);
    const expressions = headExpressions(head, SCALE);
    const { stride, rows } = head.grid;
    const middle = (stride - 1) / 2;
    const [upper, lower] = lipRows(rows);
    assert.ok(rows[upper] < PHOTO_ATLAS.mouthRow && rows[lower] >= PHOTO_ATLAS.mouthRow);
    assert.equal(expressions.parted(), 0);
    // The most the game's driver asks of a shout (faceexpr.js FACE_EXPRESSION.most).
    assert.equal(expressions.set({ shout: 0.8 }), true);
    const moved = (vertex) => Math.hypot(expressions.offsets[vertex * 3], expressions.offsets[vertex * 3 + 1], expressions.offsets[vertex * 3 + 2]) * 1000;
    const parted = expressions.parted() * 1000;
    assert.ok(parted > 6 && parted < 30, `the lips part ${parted} mm`);
    assert.ok(moved(upper * stride + middle) < 0.35 * moved(lower * stride + middle), `upper lip ${moved(upper * stride + middle)} mm, lower ${moved(lower * stride + middle)} mm`);
    // The chin goes with the lower lip, down.
    const chinRow = rows.findIndex((row) => row >= FACE_LANDMARK_PLACES.chin[1]);
    assert.ok(expressions.offsets[(chinRow * stride + middle) * 3 + 1] < -0.004);
    // The same weights again cost nothing; rest is rest, and shut.
    assert.equal(expressions.set({ shout: 0.801 }), false);
    assert.equal(expressions.set({}), true);
    assert.ok(expressions.offsets.every((value) => value === 0));
    assert.equal(expressions.parted(), 0);
    // A calm face and its small idle moves leave the lip line as the photo has it (under the mouth's inside's threshold, 0.6 mm).
    expressions.set({ calm: 1, frown: 0.07, press: 0.07, smirk: 0.07, jawLeft: 0.07 });
    assert.ok(expressions.parted() * 1000 < 0.6, `${expressions.parted() * 1000} mm at rest`);
  });
}

test('the jaw\'s share: none on the upper lip, the chin\'s on the lower, and the patch\'s own past the corners', () => {
  const head = dealtHead('japanese-m2');
  const unit = Float32Array.from(head.unit.flat());
  const marks = headMarks(head);
  const { stride, rows } = head.grid;
  const shares = jawShares(unit, head.uvs, marks, rows, stride);
  const middle = (stride - 1) / 2;
  const [upper, lower] = lipRows(rows);
  assert.ok(shares[upper * stride + middle] < 1e-6);
  assert.ok(shares[lower * stride + middle] > 0.4);
  // At the corner the two rows have the same share again, to the lattice's step: no tear there.
  const corner = head.uvs.findIndex((u, index) => index % 2 === 0 && Math.floor(index / 2 / stride) === upper && u - 0.5 >= FACE_LANDMARK_PLACES.mouthCorner[0]) / 2 - upper * stride;
  assert.ok(Math.abs(shares[upper * stride + corner] - shares[lower * stride + corner]) < 0.05, `${shares[upper * stride + corner]} and ${shares[lower * stride + corner]}`);
  // Both sides alike.
  for (let column = 0; column < middle; column += 1) assert.ok(Math.abs(shares[lower * stride + column] - shares[lower * stride + stride - 1 - column]) < 1e-5);
});

test('the head drawn small keeps the lip line\'s two rows, so the mouth opens there too', () => {
  const head = dealtHead('british-m2');
  const { stride, rows } = head.grid;
  const [upper, lower] = latticeLipRows(rows, PHOTO_ATLAS.mouthRow);
  const used = new Set(Array.from(head.farIndices, (vertex) => Math.floor(vertex / stride)));
  assert.ok(used.has(upper) && used.has(lower));
  assert.ok(head.farIndices.length < head.indices.length / 3.5);
});
