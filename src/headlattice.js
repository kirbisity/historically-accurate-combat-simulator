// The head of a photo face on the head model (headgrid-data.js; tools/blender/head, tools/headbases.mjs): a real head's shape
// in place of the drawn head's (photohead.js buildPhotoHead), with its own nose, lips, lids and brow.
//
// The model is a lattice of points laid out on the photo atlas: a point for each [share round from the face's middle, row down
// from the crown], closer together over the face. Its eyes, nose, mouth and chin are at the atlas's places for them, so a
// point's place in the lattice is its texture coordinate and the photo's features lie on the model's.
//
// There is a lattice for each base head (facebases.js FACE_BASES: a few ancestral groups, fitted to the reference faces by
// tools/blender/head/bases.py), a sex at a time: the same points on every base, so they mix. A fighter's head is his
// shares of them (`weights`: his face's set's, facebases.js shapeForCast), and his own face's departures from that mix are
// sculpted on it by the face customiser's sliders (`sculpt`: facecustom/solver.js).
//
// Plain arrays in and out (no Three.js; the data is handed in), so it runs in Node.

import { FACE_MORPH, faceMarks, morphHeadPoint } from './facemorph.js';
import { PHOTO_HEAD, faceStructure, headSmooth, photoLandmarks } from './photohead.js';

export const HEAD_LATTICE = {
  // The face's shadow is painted only this far round from the face's middle (share of the way round), as on the drawn head.
  faceSpan: 0.2,
  // A fighter's own proportions (photoface.js jitter: his eyes' and mouth's height, his face's width) move the model's points,
  // the photo with them: the eyes' and the mouth's surroundings this far up and down (rows), the face's width this far round
  // (radians, as the drawn head's).
  jitter: { rows: 0.05, round: 0.9 },
  // The shadow painted per vertex (photohead.js PHOTO_HEAD.occlusion's terms). None in the sockets: the model's own brow and
  // lids shade them, and the photos carry no broad socket shadow of their own (their strip between brow and eye is 0.8 to
  // 0.95 of the cheek's brightness, for both sexes, measured over the 86 faces); painted over that the socket was shaded twice.
  occlusion: { ...PHOTO_HEAD.occlusion, socket: 0 },
  // A crowd's head: every `coarse`-th point each way.
  coarse: 2,
  // A head drawn small on the screen (face.js HEAD_LOD): the same points, every `far`-th each way joined (a quarter of the
  // triangles), on the full head's own normals, tangents and photo, so its light and features are the full head's.
  far: 2,
  // The jaw line (the atlas' row: the chin's underside, the jaw's angle, the nape under the hairline), under which the
  // scan's neck is taken up into a lid: the body's own neck meets the head along it. The scan's neck stood out of the body's
  // in front and at the sides (by up to 40 mm under a man's chin) and the two crossed at a glancing angle in a ragged seam.
  lid: 0.88,
  // The ink outline (toon.js outlineFor) fades out from `ink` (row) down to the lid: the head's skin runs on into the neck's
  // there, and an outline along the lid's rim drew a dark line round the neck at the join.
  ink: 0.835,
  // The ears' texture coordinates are the nearest point's, of those this far round (share) and down (rows): the sides.
  earBand: { round: [0.15, 0.4], rows: [0.3, 0.8] },
};

/** A half lattice's points [rows][columns] (the face's middle to the back, z ≥ 0) as the whole one's: rows of 2·columns − 1 points, the back's seam at both ends. */
export function mirrorLattice(half) {
  return half.map((row) => [...row.slice(1).reverse().map((p) => [p[0], p[1], -p[2]]), ...row.map((p) => [p[0], p[1], p[2]])]);
}

/** The whole lattice's shares round for a half's. */
export const mirrorShares = (dus) => [...dus.slice(1).reverse().map((du) => -du), ...dus];

/**
 * The triangles of every `step`-th row and column of a whole lattice (`rowCount` rows of `stride` points, the half's
 * columns mirrored about the middle one), the last row and the seam's columns always kept: a coarser surface over the same
 * points, for a head drawn small (latticeIndices for the whole).
 */
export function thinnedIndices(rowCount, stride, step) {
  const kept = (count) => {
    const list = [];
    for (let index = 0; index < count - 1; index += step) list.push(index);
    list.push(count - 1);
    return list;
  };
  const middle = (stride - 1) / 2;
  const half = kept(middle + 1);
  const columns = [...half.slice(1).reverse().map((k) => middle - k), ...half.map((k) => middle + k)];
  const rows = kept(rowCount);
  const indices = [];
  for (let row = 0; row < rows.length - 1; row += 1) {
    for (let column = 0; column < columns.length - 1; column += 1) {
      const a = rows[row] * stride + columns[column];
      const a1 = rows[row] * stride + columns[column + 1];
      const b = rows[row + 1] * stride + columns[column];
      const b1 = rows[row + 1] * stride + columns[column + 1];
      indices.push(a, a1, b, b, a1, b1);
    }
  }
  return indices;
}

/** The lattice's triangles: two for each cell. */
export function latticeIndices(rowCount, stride) {
  const indices = [];
  for (let row = 0; row < rowCount - 1; row += 1) {
    for (let column = 0; column < stride - 1; column += 1) {
      const a = row * stride + column;
      const b = a + stride;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return indices;
}

/**
 * Each lattice point's normal: its triangles' normals summed by their area, the seam's two columns and each pole's row made
 * one (tools/blender/head/grid.py lattice_normals is the same, for the normal map baked over it). `points`: [x, y, z] row by
 * row.
 */
export function gridNormals(points, rowCount, stride) {
  const normals = new Float32Array(points.length * 3);
  const add = (vertex, n) => { for (let axis = 0; axis < 3; axis += 1) normals[vertex * 3 + axis] += n[axis]; };
  const cross = (o, p, q) => {
    const e1 = [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
    const e2 = [q[0] - o[0], q[1] - o[1], q[2] - o[2]];
    return [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  };
  for (let row = 0; row < rowCount - 1; row += 1) {
    for (let column = 0; column < stride - 1; column += 1) {
      const a = row * stride + column;
      const b = a + stride;
      const first = cross(points[a], points[a + 1], points[b]);
      const second = cross(points[b], points[a + 1], points[b + 1]);
      add(a, first); add(a + 1, first); add(b, first);
      add(b, second); add(a + 1, second); add(b + 1, second);
    }
  }
  for (let row = 0; row < rowCount; row += 1) {
    const [left, right] = [row * stride, row * stride + stride - 1];
    for (let axis = 0; axis < 3; axis += 1) {
      const sum = normals[left * 3 + axis] + normals[right * 3 + axis];
      normals[left * 3 + axis] = sum;
      normals[right * 3 + axis] = sum;
    }
  }
  for (const row of [0, rowCount - 1]) {
    const sum = [0, 0, 0];
    for (let column = 0; column < stride; column += 1) for (let axis = 0; axis < 3; axis += 1) sum[axis] += normals[(row * stride + column) * 3 + axis];
    for (let column = 0; column < stride; column += 1) for (let axis = 0; axis < 3; axis += 1) normals[(row * stride + column) * 3 + axis] = sum[axis];
  }
  for (let vertex = 0; vertex < points.length; vertex += 1) {
    const length = Math.hypot(normals[vertex * 3], normals[vertex * 3 + 1], normals[vertex * 3 + 2]) || 1;
    for (let axis = 0; axis < 3; axis += 1) normals[vertex * 3 + axis] /= length;
  }
  return normals;
}

/**
 * Each lattice point's tangent for the normal map (three.js `tangent`: x, y, z and the bitangent's sign): the way round the
 * head (the map's u), squared to the point's normal; -1, the bitangent cross(normal, tangent) turned to point up the head
 * (the map's v). A frame that varies smoothly over the lattice, where one built from each triangle's own texture
 * coordinates (three.js with no tangents) changes from one long triangle of the nose's side to the next. grid.py
 * lattice_frames is the same, for the map baked in it. `normals`: gridNormals's.
 */
export function gridTangents(points, normals, rowCount, stride) {
  const tangents = new Float32Array(points.length * 4);
  const round = (row, column) => {
    // (The seam's two columns are one place: the neighbours either side of it.)
    const [before, after] = column === 0 || column === stride - 1 ? [stride - 2, 1] : [column - 1, column + 1];
    const [p, q] = [points[row * stride + before], points[row * stride + after]];
    return [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  };
  for (let row = 0; row < rowCount; row += 1) {
    // (A pole's row is one point: the row next to it tells which way is round.)
    const from = Math.min(rowCount - 2, Math.max(1, row));
    for (let column = 0; column < stride; column += 1) {
      const vertex = row * stride + column;
      const n = [normals[vertex * 3], normals[vertex * 3 + 1], normals[vertex * 3 + 2]];
      const t = round(from, column);
      const along = t[0] * n[0] + t[1] * n[1] + t[2] * n[2];
      for (let axis = 0; axis < 3; axis += 1) t[axis] -= along * n[axis];
      const length = Math.hypot(t[0], t[1], t[2]);
      // (Nothing left of it, at a pole: any direction square to the normal.)
      const flat = length < 1e-9 ? [n[2], 0, -n[0]] : t;
      const size = Math.hypot(flat[0], flat[1], flat[2]) || 1;
      tangents.set([flat[0] / size, flat[1] / size, flat[2] / size, -1], vertex * 4);
    }
  }
  return tangents;
}

const latticeBytes = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
const HEAD_LATTICES = new WeakMap();

/**
 * A sex's lattices, read once from the data: { dus, rows, names, bases: [{ half: [rows][columns][x, y, z] (head radii),
 * table: the hair's ground (distances from the centre, `polars` + 1 by `azimuths`) }] }, the bases in `names`' order.
 */
export function headLattice(data, sex) {
  if (!HEAD_LATTICES.has(data)) HEAD_LATTICES.set(data, {});
  const read = HEAD_LATTICES.get(data);
  if (read[sex]) return read[sex];
  const { dus, rows, bases } = data[sex];
  const names = Object.keys(bases);
  read[sex] = {
    dus, rows, names,
    bases: names.map((name) => {
      const coords = new Int16Array(latticeBytes(bases[name].nodes).buffer);
      const half = rows.map((_, row) => dus.map((__, column) => [0, 1, 2].map((axis) => coords[(row * dus.length + column) * 3 + axis] / data.scale)));
      const table = Float32Array.from(new Uint16Array(latticeBytes(bases[name].table).buffer), (value) => value / data.scale);
      return { half, table };
    }),
  };
  return read[sex];
}

/** A ground table's surface in direction (x, y, z) (any length), head radii: its distance along it, read between the table's samples. */
export function tablePoint(table, polars, azimuths, x, y, z) {
  const length = Math.hypot(x, y, z) || 1;
  const row = Math.min(polars - 1e-6, (Math.acos(Math.max(-1, Math.min(1, y / length))) / Math.PI) * polars);
  const column = (((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * azimuths) % azimuths;
  const r0 = Math.floor(row);
  const c0 = Math.floor(column) % azimuths;
  const c1 = (c0 + 1) % azimuths;
  const fr = row - r0;
  const fc = column - Math.floor(column);
  const at = (r, c) => table[r * azimuths + c];
  const radius = (at(r0, c0) * (1 - fc) + at(r0, c1) * fc) * (1 - fr) + (at(r0 + 1, c0) * (1 - fc) + at(r0 + 1, c1) * fc) * fr;
  return [(x / length) * radius, (y / length) * radius, (z / length) * radius];
}

/**
 * A head's shares of a sex's lattices, in the lattices' order, none below zero and summing to one: `weights` { base: share }
 * (a base not named has none; names the data lacks are passed over). None given, or none that count, an even share of every
 * base: the head of no particular face.
 */
export function latticeShares(lattice, weights = null) {
  const given = lattice.names.map((name) => Math.max(0, Number(weights?.[name]) || 0));
  const total = given.reduce((sum, share) => sum + share, 0);
  return total > 1e-9 ? given.map((share) => share / total) : given.map(() => 1 / given.length);
}

/**
 * The head's mesh on the model: what buildPhotoHead gives ({ positions, normals, uvs, colors, indices, uvAt, point, most,
 * mouthY, earZ }, the head's local space, radius applied). `data`: HEAD_GRID_DATA; `skull`: face.js SKULL; `shape`: the drawn
 * shape (its `morph` only); `atlas`: PHOTO_ATLAS; `weights`: the fighter's shares of the base heads ({ base: share }:
 * latticeShares); `residual`: what his own face adds to that mix over the half lattice (faceheads.js faceHeadResidual: a
 * reference face's own head), or none; `jitter`: his proportions; `coarse`: a crowd's.
 * `sculpt`: a face's sculptor (facecustom/solver.js faceSculptor: a made face's sliders, or a cast face's own, facebases.js),
 * run on the points in unit space once the body's morph has moved them: the head's surface, its lid, normals, tangents
 * and the hair's ground all follow what it returns. None, the head is the mix of the bases as it is.
 */
export function buildLatticeHead({ data, radius, skull, shape, atlas, weights = null, residual = null, jitter = {}, coarse = false, female = false, lid = true, sculpt = null }) {
  const lattice = headLattice(data, female ? 'female' : 'male');
  const shares = latticeShares(lattice, weights);
  const step = coarse ? HEAD_LATTICE.coarse : 1;
  const thinned = (count) => {
    const kept = [];
    for (let index = 0; index < count - 1; index += step) kept.push(index);
    kept.push(count - 1);
    return kept;
  };
  const keptRows = thinned(lattice.rows.length);
  const keptColumns = thinned(lattice.dus.length);
  const rows = keptRows.map((row) => lattice.rows[row]);
  const dus = mirrorShares(keptColumns.map((column) => lattice.dus[column]));
  const stride = dus.length;
  // (His shares of the bases, and what his own face adds to that mix: faceheads.js.)
  const ownMove = residual ? (row, column, axis) => residual[(row * lattice.dus.length + column) * 3 + axis] : () => 0;
  const half = keptRows.map((row) => keptColumns.map((column) => [0, 1, 2].map((axis) => shares.reduce((sum, share, base) => sum + share * lattice.bases[base].half[row][column][axis], ownMove(row, column, axis)))));
  const unit = mirrorLattice(half).flat().map((p) => [p[0] / skull[0], p[1] / skull[1], p[2] / skull[2]]);
  // His own proportions: the eyes' and the mouth's surroundings a little up or down by the face's own height per row there,
  // the face a little wider or narrower.
  const marks = photoLandmarks(atlas);
  const middle = (dus.length - 1) / 2;
  const nearestRow = (wanted) => rows.reduce((best, row, index) => (Math.abs(row - wanted) < Math.abs(rows[best] - wanted) ? index : best), 0);
  const [eyeRow, mouthRow] = [nearestRow(marks.eyeRow), nearestRow(marks.mouthRow)];
  const perRow = (unit[eyeRow * stride + middle][1] - unit[mouthRow * stride + middle][1]) / (rows[mouthRow] - rows[eyeRow]);
  const j = HEAD_LATTICE.jitter;
  const own = unit.map((p, vertex) => {
    const du = dus[vertex % stride];
    const row = rows[Math.floor(vertex / stride)];
    const front = headSmooth(-0.2, 0.3, p[0]);
    const lift = (jitter.eyeRow ?? 0) * Math.exp(-(((row - marks.eyeRow) / j.rows) ** 2)) + (jitter.mouthRow ?? 0) * Math.exp(-(((row - marks.mouthRow) / j.rows) ** 2));
    const widen = (jitter.width ?? 0) * Math.exp(-(((du * 2 * Math.PI) / j.round) ** 2));
    return [p[0], p[1] + perRow * lift * front, p[2] * (1 + widen)];
  });
  const morph = shape.morph;
  const morphed = (p) => {
    if (!morph) return p;
    const m = morphHeadPoint(p[0], p[1], p[2], morph);
    return p.map((value, axis) => value + (m[axis] - value) * PHOTO_HEAD.morphGain);
  };
  const formed = own.map(morphed);
  const sculpted = sculpt ? sculpt({ points: formed, uvs: formed.flatMap((_, vertex) => [0.5 + dus[vertex % stride], 1 - rows[Math.floor(vertex / stride)]]), rowCount: rows.length, stride }) : null;
  const finalUnit = sculpted ? sculpted.points : formed;
  const final = finalUnit.map((p) => [p[0] * skull[0] * radius, p[1] * skull[1] * radius, p[2] * skull[2] * radius]);
  // The scan's neck under the jaw line taken up into a lid across it (HEAD_LATTICE.lid): the body's neck is drawn to meet the
  // head there (basebody.js neckUnderHead). Each column's points past the line on its point of the line, drawn in towards the
  // line's middle by how far past it they were; the line's own points stay.
  const lidRow = nearestRow(HEAD_LATTICE.lid);
  // (The wall's own surface run on past the lid's rim, for the normals there: the rim is lit as the wall above it is, and as
  // the neck that carries on below it, not rounded off into the lid.)
  const wall = final.slice();
  for (let row = lidRow + 1; lid && row < rows.length; row += 1) {
    for (let column = 0; column < stride; column += 1) {
      const [rim, above] = [final[lidRow * stride + column], final[(lidRow - 1) * stride + column]];
      const steps = (rows[row] - rows[lidRow]) / (rows[lidRow] - rows[lidRow - 1]);
      wall[row * stride + column] = rim.map((value, axis) => value + (value - above[axis]) * steps);
    }
  }
  if (lid && lidRow < rows.length - 1) {
    const ring = Array.from({ length: stride }, (_, column) => final[lidRow * stride + column]);
    const middle = [0, 2].map((axis) => ring.reduce((sum, p) => sum + p[axis], 0) / stride);
    for (let row = lidRow + 1; row < rows.length; row += 1) {
      const share = (rows[row] - rows[lidRow]) / (rows[rows.length - 1] - rows[lidRow]);
      for (let column = 0; column < stride; column += 1) {
        const p = ring[column];
        final[row * stride + column] = [p[0] + (middle[0] - p[0]) * share, p[1], p[2] + (middle[1] - p[2]) * share];
      }
    }
  }
  const uvs = [];
  const colors = [];
  finalUnit.forEach((p, vertex) => {
    const du = dus[vertex % stride];
    const row = rows[Math.floor(vertex / stride)];
    uvs.push(0.5 + du, 1 - row);
    // Per vertex: the body's marks (hollows, jowls, red cheeks: facemorph.js) and the face's shadow (sockets, under the nose).
    const paint = morph ? faceMarks(p[0], p[1], p[2], morph) : [1, 1, 1];
    const shade = Math.abs(du) < HEAD_LATTICE.faceSpan ? faceStructure(du, row, marks, HEAD_LATTICE.occlusion).shade * headSmooth(-0.2, 0.3, p[0]) : 0;
    colors.push(...paint.map((value) => Math.min(1, value * (1 - shade))));
  });
  // The hair's and the beard's ground: the lattices' own, mixed as they are, with the morph.
  const table = new Float32Array(lattice.bases[0].table.length);
  shares.forEach((share, base) => { if (share > 0) lattice.bases[base].table.forEach((value, index) => { table[index] += share * value; }); });
  const ground = (x, y, z) => {
    const p = tablePoint(table, data.polars, data.azimuths, x, y, z);
    return [p[0] / skull[0], p[1] / skull[1], p[2] / skull[2]];
  };
  const band = HEAD_LATTICE.earBand;
  const sides = [];
  final.forEach((p, vertex) => {
    const du = Math.abs(dus[vertex % stride]);
    const row = rows[Math.floor(vertex / stride)];
    if (du >= band.round[0] && du <= band.round[1] && row >= band.rows[0] && row <= band.rows[1]) sides.push(vertex);
  });
  const normals = gridNormals(final, rows.length, stride);
  if (lid) normals.set(gridNormals(wall, rows.length, stride).subarray(0, (lidRow + 1) * stride * 3));
  const ink = rows.flatMap((row) => new Array(stride).fill(lid ? 1 - headSmooth(HEAD_LATTICE.ink, HEAD_LATTICE.lid, row) : 1));
  return {
    positions: final.flat(),
    normals,
    tangents: gridTangents(final, normals, rows.length, stride),
    uvs,
    colors,
    indices: latticeIndices(rows.length, stride),
    /** The same points joined coarser, for the head drawn small (face.js HEAD_LOD); none for a crowd's, coarse already. */
    farIndices: coarse ? null : thinnedIndices(rows.length, stride, HEAD_LATTICE.far),
    /** The ink outline's share of its width per point (toon.js outlineFor): none along the lid, where the neck meets the head. */
    ink,
    /** Texture coordinates for a point near the head (an ear), in the head's local space: the nearest point's of its sides. */
    uvAt: (x, y, z) => {
      let nearest = sides[0];
      let least = Infinity;
      for (const vertex of sides) {
        const p = final[vertex];
        const distance = (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2;
        if (distance < least) [nearest, least] = [vertex, distance];
      }
      return [uvs[nearest * 2], uvs[nearest * 2 + 1]];
    },
    /** The head's surface in a direction (unit space, skull scale applied, no radius): for hair and beards to sit on. */
    point: (x, y, z) => {
      const formedPoint = morphed(ground(x, y, z));
      const p = sculpted ? sculpted.point(formedPoint) : formedPoint;
      return [p[0] * skull[0], p[1] * skull[1], p[2] * skull[2]];
    },
    most: FACE_MORPH.most,
    // The lip line's height (head radii, skull scale applied) and the side of the head where the ears sit (z, unit space).
    mouthY: finalUnit[mouthRow * stride + middle][1] * skull[1],
    earZ: Math.abs(ground(-0.06, -0.08, 1)[2]),
    shares: Object.fromEntries(lattice.names.map((name, index) => [name, shares[index]])),
    // For a made face (facecustom/solver.js): the points in unit space, the lattice's lay-out, and what the sculptor returned
    // (the skin's stretch, the landmarks as the face left them: its expressions are worked out on these).
    unit: finalUnit,
    grid: { rowCount: rows.length, stride, lidRow: lid ? lidRow : rows.length - 1, rows },
    sculpted,
  };
}
