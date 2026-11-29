// The head model (headlattice.js, headgrid-data.js): its mix, the base heads' lattices as read from the data, and the head built
// on them for each sex: whole, symmetric, its texture coordinates the atlas's, its features where the atlas puts them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HEAD_LATTICE, buildLatticeHead, headLattice, latticeIndices, latticeShares, mirrorLattice, mirrorShares } from '../src/headlattice.js';
import { FACE_BASES } from '../src/facebases.js';
import { HEAD_GRID_DATA } from '../src/headgrid-data.js';

// The drawn head's skull proportions and the photo atlas's marks, as face.js and photoface.js hand them in (both modules need
// three.js, so the figures are repeated here; the last test checks them against the source).
const SKULL = [0.94, 1.06, 0.86];
const ATLAS = { eyeU: 0.0668, earU: 0.258, eyeRow: 0.44, mouthRow: 0.70, chinRow: 0.88, mouthShare: 0.56, chinT: 0.95, hairlineRow: 0.22, hairlineAt: 0.36, eyeHalf: [0.027, 0.013] };
const build = (female, extra = {}) => buildLatticeHead({ data: HEAD_GRID_DATA, radius: 1, skull: SKULL, shape: {}, atlas: ATLAS, female, ...extra });

test('a head\'s shares of the base heads are whole: none below zero, summing to one; none given is an even share of every base', () => {
  const lattice = headLattice(HEAD_GRID_DATA, 'male');
  assert.deepEqual(lattice.names, FACE_BASES);
  const sum = (shares) => shares.reduce((total, share) => total + share, 0);
  const even = latticeShares(lattice);
  assert.ok(even.every((share) => Math.abs(share - 1 / FACE_BASES.length) < 1e-12));
  const given = latticeShares(lattice, { [FACE_BASES[0]]: 3, [FACE_BASES[1]]: 1, nowhere: 9, [FACE_BASES[2]]: -4 });
  assert.ok(Math.abs(given[0] - 0.75) < 1e-12 && Math.abs(given[1] - 0.25) < 1e-12 && given[2] === 0);
  assert.ok(Math.abs(sum(given) - 1) < 1e-12 && Math.abs(sum(latticeShares(lattice, {})) - 1) < 1e-12);
});

test('a half lattice mirrors into a whole one about the face\'s middle, and its cells are two triangles each', () => {
  const half = [[[1, 0, 0], [0, 0, 1]], [[1, -1, 0], [0, -1, 1]]];
  const whole = mirrorLattice(half);
  assert.deepEqual(whole[0], [[0, 0, -1], [1, 0, 0], [0, 0, 1]]);
  assert.deepEqual(mirrorShares([0, 0.25, 0.5]), [-0.5, -0.25, 0, 0.25, 0.5]);
  assert.equal(latticeIndices(3, 4).length, 2 * 3 * 6);
});

test('each sex\'s lattices are read whole from the data: the same rows and shares round for every group, every point finite', () => {
  for (const sex of ['male', 'female']) {
    const lattice = headLattice(HEAD_GRID_DATA, sex);
    assert.ok(lattice.bases.length >= 2, `${sex}: groups`);
    for (const base of lattice.bases) {
      assert.equal(base.half.length, lattice.rows.length);
      for (const row of base.half) {
        assert.equal(row.length, lattice.dus.length);
        for (const point of row) assert.ok(point.every(Number.isFinite));
      }
    }
    // A fighter of no particular shape is a mix of them that sums to one.
    assert.ok(Math.abs(latticeShares(lattice).reduce((sum, share) => sum + share, 0) - 1) < 1e-9);
  }
});

test('a head is its shares of the bases: one base alone is that base\'s lattice, a mix lies between, and the bases are different heads on both sexes', () => {
  for (const female of [false, true]) {
    const heads = FACE_BASES.map((base) => build(female, { weights: { [base]: 1 }, lid: false }));
    const mixed = build(female, { weights: { [FACE_BASES[0]]: 0.5, [FACE_BASES[1]]: 0.5 }, lid: false });
    mixed.positions.forEach((value, index) => assert.ok(Math.abs(value - (heads[0].positions[index] + heads[1].positions[index]) / 2) < 1e-9));
    assert.deepEqual(Object.keys(mixed.shares), FACE_BASES);
    // (Every two bases stand millimetres apart somewhere on the face: a head's radius is some 10 cm.)
    for (let a = 0; a < heads.length; a += 1) {
      for (let b = a + 1; b < heads.length; b += 1) {
        const far = Math.max(...heads[a].positions.map((value, index) => Math.abs(value - heads[b].positions[index])));
        assert.ok(far > 0.03, `${female ? 'female' : 'male'} ${FACE_BASES[a]} against ${FACE_BASES[b]}: ${far.toFixed(3)}`);
      }
    }
    // The hair's ground follows the mix: a base's own ground lies on its own surface, over the crown and at the brow.
    for (const head of heads) {
      for (const direction of [[0, 1, 0], [1, 0.35, 0], [0, 0.2, 1]]) {
        const ground = head.point(...direction);
        const reach = Math.hypot(...ground);
        let nearest = Infinity;
        for (let index = 0; index < head.positions.length; index += 3) nearest = Math.min(nearest, Math.hypot(head.positions[index] - ground[0], head.positions[index + 1] - ground[1], head.positions[index + 2] - ground[2]));
        assert.ok(reach > 0.5 && nearest < 0.06, `the ground ${nearest.toFixed(3)} from the surface`);
      }
    }
  }
});

test('the head built on the model is whole and symmetric, its texture coordinates the atlas\'s, its eyes and mouth where the atlas puts them', () => {
  for (const female of [false, true]) {
    const head = build(female);
    const count = head.positions.length / 3;
    assert.equal(head.uvs.length / 2, count);
    assert.ok(head.positions.every(Number.isFinite) && Array.from(head.normals).every(Number.isFinite));
    assert.ok(head.indices.every((index) => index < count));
    assert.ok(head.uvs.every((value) => value >= 0 && value <= 1));
    // Mirror pairs: the same row and the share round negated, at the same height and depth, across negated.
    const byUv = new Map();
    for (let vertex = 0; vertex < count; vertex += 1) byUv.set(`${head.uvs[vertex * 2].toFixed(5)}|${head.uvs[vertex * 2 + 1].toFixed(5)}`, vertex);
    let pairs = 0;
    for (let vertex = 0; vertex < count; vertex += 1) {
      const twin = byUv.get(`${(1 - head.uvs[vertex * 2]).toFixed(5)}|${head.uvs[vertex * 2 + 1].toFixed(5)}`);
      if (twin === undefined) continue;
      pairs += 1;
      const [a, b] = [vertex, twin].map((index) => head.positions.slice(index * 3, index * 3 + 3));
      assert.ok(Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6 && Math.abs(a[2] + b[2]) < 1e-6);
    }
    assert.ok(pairs > count * 0.9, 'nearly every point has its mirror');
    // The face looks along +x: the point at the eye's place on the atlas stands in front, above the one at the mouth's.
    const nearest = (u, row) => {
      let best = 0;
      let least = Infinity;
      for (let vertex = 0; vertex < count; vertex += 1) {
        const d = (head.uvs[vertex * 2] - u) ** 2 + (1 - head.uvs[vertex * 2 + 1] - row) ** 2;
        if (d < least) [best, least] = [vertex, d];
      }
      return head.positions.slice(best * 3, best * 3 + 3);
    };
    const eye = nearest(0.5 + ATLAS.eyeU, ATLAS.eyeRow);
    const mouth = nearest(0.5, ATLAS.mouthRow);
    const back = nearest(0, 0.45);
    assert.ok(eye[0] > 0.5 && mouth[0] > 0.5 && back[0] < -0.5, 'face forward, back of the head behind');
    assert.ok(eye[1] > mouth[1], 'eyes above the mouth');
    assert.ok(eye[2] > 0, 'the atlas\'s right of the middle is the head\'s +z side');
    assert.ok(Math.abs(head.mouthY - mouth[1] * 1) < 0.05, 'the lip line where the mouth is');
  }
});

test('a fighter\'s own proportions move the model: a wider face is wider, the same inputs give the same head', () => {
  const plain = build(false);
  const wide = build(false, { jitter: { width: 0.06 } });
  const breadth = (head) => Math.max(...head.positions.filter((_, index) => index % 3 === 2));
  assert.ok(breadth(wide) > breadth(plain));
  assert.deepEqual(build(false).positions, plain.positions);
  // A crowd's head: every second point each way, far fewer of them.
  assert.ok(build(false, { coarse: true }).positions.length < plain.positions.length / 3);
});

test('the skull proportions and atlas marks repeated here are the source\'s', async () => {
  const { readFileSync } = await import('node:fs');
  const face = readFileSync(new URL('../src/face.js', import.meta.url), 'utf8');
  assert.ok(face.includes(`const SKULL = [${SKULL.join(', ')}];`));
  const photo = readFileSync(new URL('../src/photoface.js', import.meta.url), 'utf8');
  const atlas = photo.match(/export const PHOTO_ATLAS = (\{[^}]*\});/)[1];
  assert.deepEqual(Function(`return ${atlas}`)(), ATLAS);
  const { HEAD_ATLAS } = await import('../tools/headrings.mjs');
  const { HEAD_SKULL } = await import('../src/basebody.js');
  assert.deepEqual(HEAD_ATLAS, ATLAS);
  assert.deepEqual(HEAD_SKULL, SKULL);
});

test('under its jaw line the head\'s skin runs down into the neck (the skirt): each row lower and no further out than the wall run on, the last ring inside the neck\'s course, the closing row one point; no triangle of it turned over, on the head of no face and on reference faces\' own', async () => {
  const { BASE_BODY, headJawLine } = await import('../src/basebody.js');
  const { baseWeightsFor } = await import('../src/facebases.js');
  const { faceHeadResidual } = await import('../src/faceheads.js');
  for (const female of [false, true]) {
    const lattice = headLattice(HEAD_GRID_DATA, female ? 'female' : 'male');
    const open = build(female, { lid: false });
    const closed = build(female);
    const stride = closed.positions.length / 3 / lattice.rows.length;
    const lidRow = lattice.rows.reduce((best, row, index) => (Math.abs(row - HEAD_LATTICE.lid) < Math.abs(lattice.rows[best] - HEAD_LATTICE.lid) ? index : best), 0);
    const at = (head, row, column) => head.positions.slice((row * stride + column) * 3, (row * stride + column) * 3 + 3);
    // (Above the line and on it, the head as it was, but for its wall kept clear of the neck's top: a millimetre or two.)
    for (let row = 0; row <= lidRow; row += 1) for (let column = 0; column < stride; column += 7) at(closed, row, column).forEach((value, axis) => assert.ok(Math.abs(value - at(open, row, column)[axis]) < 0.03, `row ${row}: ${Math.abs(value - at(open, row, column)[axis]).toFixed(3)} from the open head`));
    const line = headJawLine(female, null);
    const { margin } = BASE_BODY.neckUnder;
    const last = lattice.rows.length - 2;
    const sexes = female ? ['british-w3', 'thai-w1', 'japanese-w4'] : ['japanese-m2', 'uzbek-m2', 'westAfrican-m1'];
    const heads = [closed, ...sexes.map((face) => build(female, { weights: baseWeightsFor(face.replace(/-[mw][1-4]$/, ''), female ? 'female' : 'male'), residual: faceHeadResidual(face) })), build(female, { coarse: true })];
    heads.forEach((head, which) => {
      const { rowCount, stride: wide, lidRow: rim } = head.grid;
      const point = (row, column) => head.positions.slice((row * wide + column) * 3, (row * wide + column) * 3 + 3);
      const ring = rowCount - 2;
      for (let column = 0; column < wide; column += 1) {
        for (let row = rim + 1; row <= ring; row += 1) assert.ok(point(row, column)[1] < point(row - 1, column)[1] + 1e-9, `head ${which}: the skirt goes down, row by row`);
        const end = point(ring, column);
        const here = line(Math.atan2(Math.abs(end[2]), end[0]));
        const course = here.fill + here.slope * (end[1] - here.y) - margin;
        assert.ok(Math.hypot(end[0], end[2]) < course - HEAD_LATTICE.skirt.inset * 0.5, `head ${which}: the skirt's last ring ${(course - Math.hypot(end[0], end[2])).toFixed(3)} inside the neck's course`);
        assert.deepEqual(point(rowCount - 1, column), point(rowCount - 1, 0), 'the closing row is one point');
      }
      // (No triangle of the jaw's last rows or the skirt turned over: each faces the way its corners' normals do.)
      let turned = 0;
      for (let k = 0; k < head.indices.length; k += 3) {
        const corners = [head.indices[k], head.indices[k + 1], head.indices[k + 2]];
        if (corners.some((index) => Math.floor(index / wide) < rim - 2 || Math.floor(index / wide) > ring)) continue;
        const [a, b, c] = corners.map((index) => head.positions.slice(index * 3, index * 3 + 3));
        const [e1, e2] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]];
        const face = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        const mean = [0, 1, 2].map((axis) => corners.reduce((sum, index) => sum + head.normals[index * 3 + axis], 0));
        if (Math.hypot(...face) > 1e-12 && face[0] * mean[0] + face[1] * mean[1] + face[2] * mean[2] < 0) turned += 1;
      }
      assert.equal(turned, 0, `head ${which}: ${turned} triangles of the skirt turned over`);
    });
    void last;
    // (The scan's neck stood well under the line; the skirt ends a centimetre or so under it.)
    const lowest = (head) => Math.min(...head.positions.filter((_, index) => index % 3 === 1));
    assert.ok(lowest(open) < lowest(closed) - 0.1, `${female ? 'female' : 'male'}: the skirt takes up the scan's neck`);
    // (No ink outline from the line down, a full one well above it; the line lit as the wall above it, near the scan's own neck's
    // (at least 0.68 of the way round; averaged with the lid's it fell to 0.2 on the man), not rounded into the lid.)
    const inkAt = (row) => closed.ink[row * stride];
    for (let row = lidRow; row < lattice.rows.length; row += 1) assert.equal(inkAt(row), 0, 'no ink on the skirt');
    assert.equal(inkAt(lidRow - 4), 1, 'ink above the line');
    for (let column = 0; column < stride; column += 5) {
      const [normal, scan] = [closed, open].map((head) => head.normals.slice((lidRow * stride + column) * 3, (lidRow * stride + column) * 3 + 3));
      const cosine = (normal[0] * scan[0] + normal[1] * scan[1] + normal[2] * scan[2]) / (Math.hypot(...normal) * Math.hypot(...scan));
      assert.ok(cosine > 0.6, `${female ? 'female' : 'male'}: the line's normal is the wall's running on (as the scan's own neck's), not turned down into the lid`);
    }
  }
});

test('the base body\'s table of the jaw line, the throat\'s ring and the ring above the line (src/headrings-data.js) is the model\'s own (tools/headrings.mjs)', async () => {
  const { headRings } = await import('../tools/headrings.mjs');
  const { HEAD_RINGS } = await import('../src/headrings-data.js');
  const rings = headRings();
  for (const sex of ['male', 'female']) {
    for (const ring of ['jaw', 'throat', 'above']) {
      const made = rings[sex][ring].flat();
      assert.equal(HEAD_RINGS[sex][ring].length, made.length, `${sex} ${ring}: as many points (run tools/headrings.mjs again)`);
      made.forEach((value, index) => assert.ok(Math.abs(HEAD_RINGS[sex][ring][index] - value) < 1e-4, `${sex} ${ring}: the model's own (run tools/headrings.mjs again)`));
    }
  }
});

test('a head drawn small joins every second row and column of the same points: a quarter of the triangles, wound as the whole', async () => {
  const { latticeIndices, thinnedIndices } = await import('../src/headlattice.js');
  assert.deepEqual(thinnedIndices(5, 9, 1), latticeIndices(5, 9), 'a step of one is the whole lattice');
  const far = thinnedIndices(72, 117, 2);
  assert.equal(far.length / 3, 4176);
  assert.ok(far.every((vertex) => vertex < 72 * 117));
  // The last row and both seam columns are kept, so the head stays closed at the back and along the lid.
  const used = new Set(far);
  for (const column of [0, 116]) assert.ok(used.has(71 * 117 + column));
});
