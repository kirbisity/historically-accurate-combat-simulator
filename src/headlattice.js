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
import { BASE_BODY, headJawLine, neckMarginAt } from './basebody.js';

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
  // The head's skin under that line (the `skirt`): the rows past it run from the head's own jaw line, in the wall's own
  // direction there, round under the jaw and down onto the body's neck, which is drawn to the jaw line of the head of no
  // particular face (basebody.js headJawLine, neckUnderHead) whoever's head it carries: a face's own jaw stands a few
  // millimetres wider, narrower, higher or lower than that line (4 mm out and 5 mm down among the reference faces), and
  // closed by a flat lid across its own line its rim stood proud of the neck as a shelf with a hard edge, or the neck's
  // top stood out of it as a collar. In head radii:
  //   `drop`   how far under the lower of the two lines the skirt ends: `steep` times what the head's own line stands
  //            out of (or inside) the neck's course there, within these two (a wall a few millimetres proud comes in over
  //            a centimetre and no steeper; the floor under the chin turns down within a centimetre and a quarter, where
  //            the neck is still drawn to the head's course whatever the body's build);
  //   `inset`  how far inside the neck's course its last ring ends, and `lean` how much of its direction there is inward
  //            (against one part down the neck): the skirt goes into the neck at an angle, well inside it by its end.
  //            The neck is a few hundred points and its flat triangles lie up to 2.5 mm inside their corners; a skirt
  //            laid along it, half a millimetre inside, came through it in ragged patches;
  //   `cover`  how far outside the neck's top (which runs up inside the head by neckUnder.rise) the head's wall is kept,
  //            where a narrow jaw's would have let it through;
  //   `lit`    how far outside the neck's course (head radii) the skirt's normals begin to turn into the neck's own
  //            there (the head's wall run on: neckUnderHead lights the neck's top by it), all of it from the course in:
  //            lit alike where the one goes into the other.
  skirt: { drop: [0.08, 0.12], steep: 2, inset: 0.05, lean: 0.7, cover: 0.015, lit: 0.08 },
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
 * points, for a head drawn small (latticeIndices for the whole). `keep`: rows kept whatever the step (the lip line's two,
 * latticeLipRows: the mouth's inside is drawn on the strip between them, and opens with it, at any size).
 */
export function thinnedIndices(rowCount, stride, step, keep = []) {
  const kept = (count) => {
    const list = [];
    for (let index = 0; index < count - 1; index += step) list.push(index);
    list.push(count - 1);
    return list;
  };
  const middle = (stride - 1) / 2;
  const half = kept(middle + 1);
  const columns = [...half.slice(1).reverse().map((k) => middle - k), ...half.map((k) => middle + k)];
  const rows = [...new Set([...kept(rowCount), ...keep])].sort((a, b) => a - b);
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

/**
 * The two rows of a lattice the lip line lies between (`rows`: each row's place down the atlas; `mouthRow`: the atlas's lip
 * line): [the upper lip's last, the lower lip's first]. The strip between them is what an open mouth pulls open
 * (facecustom/solver.js jawShares), and where its inside is drawn (photoface.js).
 */
export function latticeLipRows(rows, mouthRow) {
  let lower = rows.findIndex((row) => row >= mouthRow);
  if (lower < 1) lower = rows.length - 1;
  return [lower - 1, lower];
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

/**
 * How far a head's own points stand out past the points they were mixed from (`from` and `to`: the same lattice's points,
 * head radii), as a ground table's entries (`polars` + 1 by `azimuths`): each point's change of distance from the centre
 * shared among the four entries round its direction; an entry no point fell by takes its neighbours' (the table is finer
 * than the lattice at the crown's back), and the whole is smoothed once (the lattice's points are not the table's).
 */
export function groundLift(from, to, polars, azimuths) {
  const rows = polars + 1;
  const sum = new Float32Array(rows * azimuths);
  const weight = new Float32Array(rows * azimuths);
  from.forEach((p, vertex) => {
    const length = Math.hypot(p[0], p[1], p[2]);
    if (length < 1e-9) return;
    const change = Math.hypot(to[vertex][0], to[vertex][1], to[vertex][2]) - length;
    const row = Math.min(polars - 1e-6, (Math.acos(Math.max(-1, Math.min(1, p[1] / length))) / Math.PI) * polars);
    const column = ((Math.atan2(p[2], p[0]) + Math.PI) / (2 * Math.PI)) * azimuths;
    const [r0, c0] = [Math.floor(row), Math.floor(column)];
    for (const [r, c, share] of [[r0, c0, (1 - (row - r0)) * (1 - (column - c0))], [r0, c0 + 1, (1 - (row - r0)) * (column - c0)], [r0 + 1, c0, (row - r0) * (1 - (column - c0))], [r0 + 1, c0 + 1, (row - r0) * (column - c0)]]) {
      const index = r * azimuths + (c % azimuths);
      sum[index] += share * change; weight[index] += share;
    }
  });
  let lift = sum.map((value, index) => (weight[index] > 1e-6 ? value / weight[index] : NaN));
  const around = (table, r, c, own) => {
    let [total, count] = [0, 0];
    for (const [dr, dc] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
      if ((!dr && !dc && !own) || r + dr < 0 || r + dr >= rows) continue;
      const value = table[(r + dr) * azimuths + ((c + dc + azimuths) % azimuths)];
      if (!Number.isNaN(value)) { total += value; count += 1; }
    }
    return count ? total / count : NaN;
  };
  for (let pass = 0; pass < rows && lift.some(Number.isNaN); pass += 1) lift = lift.map((value, index) => (Number.isNaN(value) ? around(lift, Math.floor(index / azimuths), index % azimuths, false) : value));
  return lift.map((value, index) => (Number.isNaN(value) ? 0 : around(lift, Math.floor(index / azimuths), index % azimuths, true)));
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
  // The scan's neck under the jaw line is not drawn: the body's neck is drawn to meet the head there (basebody.js
  // neckUnderHead), to the jaw line of the head of no particular face. This head's own skin is run onto that neck
  // (HEAD_LATTICE.skirt): its wall kept outside the neck's top; each column's rows past the line on a curve that leaves
  // the head's own line in the wall's direction and lands on the neck's course in the neck's, the last ring a little
  // inside the neck; the very last row closes the ring inside the neck (an open jaw or a turned head shows no hole).
  const nearestColumnOf = (du) => dus.reduce((best, value, index) => (Math.abs(value - du) < Math.abs(dus[best] - du) ? index : best), 0) - middle;
  const lidRow = nearestRow(HEAD_LATTICE.lid);
  const skirted = lid && lidRow > 0 && lidRow < rows.length - 2;
  const landing = new Array(stride).fill(null);
  if (skirted) {
    const { drop, steep, inset, lean, cover } = HEAD_LATTICE.skirt;
    const { rise, inward } = BASE_BODY.neckUnder;
    const line = headJawLine(female, morph ?? null);
    // (The neck's course at a height, head radii from the head's upright axis: neckUnderHead's `edge`.)
    const course = (at, y) => at.fill + at.slope * (y - at.y) - neckMarginAt(at) - (inward * Math.max(0, y - at.y) ** 2) / rise;
    const polar = (p) => { const rho = Math.hypot(p[0], p[2]); return { rho, y: p[1] / radius, r: rho / radius, at: line(Math.atan2(Math.abs(p[2]), p[0])) }; };
    for (let row = 0; row <= lidRow; row += 1) {
      for (let column = 0; column < stride; column += 1) {
        const p = final[row * stride + column];
        const { rho, y, r, at } = polar(p);
        if (y > at.y + rise || rho < 1e-9) continue;
        const least = course(at, y) + cover;
        if (r < least) final[row * stride + column] = [(p[0] * least) / r, p[1], (p[2] * least) / r];
      }
    }
    const last = rows.length - 2;
    for (let column = 0; column < stride; column += 1) {
      const [rim, above] = [final[lidRow * stride + column], final[(lidRow - 1) * stride + column]];
      const { rho, y, r, at } = polar(rim);
      const out = rho > 1e-9 ? [rim[0] / rho, rim[2] / rho] : [1, 0];
      const proud = Math.abs(r - (at.fill + at.slope * (y - at.y)));
      const y1 = Math.min(at.y, y) - Math.min(drop[1], Math.max(drop[0], steep * proud));
      const r1 = Math.max(0, at.fill + at.slope * (y1 - at.y) - neckMarginAt(at) - inset);
      const end = [out[0] * r1 * radius, y1 * radius, out[1] * r1 * radius];
      const chord = Math.hypot(end[0] - rim[0], end[1] - rim[1], end[2] - rim[2]);
      const unitOf = (v) => { const length = Math.hypot(v[0], v[1], v[2]) || 1; return v.map((value) => value / length); };
      const leave = unitOf(rim.map((value, axis) => value - above[axis]));
      const arrive = unitOf([(-at.slope - lean) * out[0], -1, (-at.slope - lean) * out[1]]);
      landing[column] = { arrive, normal: unitOf([out[0], -at.slope, out[1]]), outside: (p) => Math.hypot(p[0], p[2]) / radius - course(at, p[1] / radius) };
      for (let row = lidRow + 1; row <= last; row += 1) {
        const s = (row - lidRow) / (last - lidRow);
        const [h0, h1, h2, h3] = [2 * s ** 3 - 3 * s ** 2 + 1, s ** 3 - 2 * s ** 2 + s, -2 * s ** 3 + 3 * s ** 2, s ** 3 - s ** 2];
        final[row * stride + column] = [0, 1, 2].map((axis) => h0 * rim[axis] + h1 * chord * leave[axis] + h2 * end[axis] + h3 * chord * arrive[axis]);
      }
    }
  }
  // (The skirt's own surface run on past its last ring in the neck's direction, for the normals there: not bent by the
  // closing row.)
  const wall = final.slice();
  if (skirted) {
    const [ringRow, closing] = [rows.length - 2, rows.length - 1];
    const step = radius * 0.05;
    const centre = [0, 1, 2].map((axis) => final.slice(ringRow * stride, closing * stride).reduce((sum, p) => sum + p[axis], 0) / stride);
    for (let column = 0; column < stride; column += 1) {
      wall[closing * stride + column] = final[ringRow * stride + column].map((value, axis) => value + landing[column].arrive[axis] * step);
      final[closing * stride + column] = [centre[0], centre[1] + step, centre[2]];
    }
  } else if (lid && lidRow < rows.length - 1) {
    // (A lattice with no rows to spare under the line: a flat lid across it, as before.)
    const ring = Array.from({ length: stride }, (_, column) => final[lidRow * stride + column]);
    const centre = [0, 2].map((axis) => ring.reduce((sum, p) => sum + p[axis], 0) / stride);
    for (let row = lidRow + 1; row < rows.length; row += 1) {
      const share = (rows[row] - rows[lidRow]) / (rows[rows.length - 1] - rows[lidRow]);
      for (let column = 0; column < stride; column += 1) {
        const p = ring[column];
        final[row * stride + column] = [p[0] + (centre[0] - p[0]) * share, p[1], p[2] + (centre[1] - p[2]) * share];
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
  // (A face's own head stands off that mix by its residual, a centimetre at the sides of the widest: the ground goes
  // with it, or hair cut to the mix lies inside the skull. A crowd's head has no residual and keeps the mix's table.)
  if (residual) {
    const mixed = mirrorLattice(keptRows.map((row) => keptColumns.map((column) => [0, 1, 2].map((axis) => shares.reduce((sum, share, base) => sum + share * lattice.bases[base].half[row][column][axis], 0))))).flat();
    const lift = groundLift(mixed, own.map((p) => [p[0] * skull[0], p[1] * skull[1], p[2] * skull[2]]), data.polars, data.azimuths);
    for (let index = 0; index < table.length; index += 1) table[index] += lift[index];
  }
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
  if (skirted) {
    // (The skirt lit as its own surface where it leaves the jaw and as the neck where it goes into it.)
    const last = rows.length - 2;
    normals.set(gridNormals(wall, rows.length, stride).subarray(0, (last + 1) * stride * 3));
    for (let row = lidRow + 1; row <= last; row += 1) {
      for (let column = 0; column < stride; column += 1) {
        const at = (row * stride + column) * 3;
        const share = 1 - headSmooth(0, HEAD_LATTICE.skirt.lit, landing[column].outside(final[row * stride + column]));
        const mixed = [0, 1, 2].map((axis) => normals[at + axis] * (1 - share) + landing[column].normal[axis] * share);
        const length = Math.hypot(mixed[0], mixed[1], mixed[2]) || 1;
        for (let axis = 0; axis < 3; axis += 1) normals[at + axis] = mixed[axis] / length;
      }
    }
  }
  // Each point's level row (`faceRows`): where its height puts it on a face whose rows are level and evenly spaced from
  // hairline to eye to lip line to chin (the atlas's rows for those). The atlas's own rows are neither: under the eye a
  // hundredth of the atlas's height is a millimetre of cheek and beside the nose's foot seven, so a shape drawn by the
  // atlas's rows (a blush's soft round, photoface.js makeupGLSL) came out a band with a hard upper edge high under the eye.
  const levelKnots = [[atlas.hairlineRow ?? 0.22, 0], [marks.eyeRow, nearestColumnOf(marks.eyeU ?? atlas.eyeU)], [marks.mouthRow, 0], [atlas.chinRow, 0]]
    .map(([row, column]) => [finalUnit[nearestRow(row) * stride + middle + column][1], rows[nearestRow(row)]]);
  const levelRow = (y) => {
    let k = 0;
    while (k < levelKnots.length - 2 && y < levelKnots[k + 1][0]) k += 1;
    const [[y0, r0], [y1, r1]] = [levelKnots[k], levelKnots[k + 1]];
    return Math.abs(y1 - y0) < 1e-9 ? r0 : r0 + ((y - y0) * (r1 - r0)) / (y1 - y0);
  };
  const faceRows = finalUnit.map((p) => Math.min(1, Math.max(0.001, levelRow(p[1]))));
  const ink = rows.flatMap((row) => new Array(stride).fill(lid ? 1 - headSmooth(HEAD_LATTICE.ink, HEAD_LATTICE.lid, row) : 1));
  return {
    positions: final.flat(),
    normals,
    tangents: gridTangents(final, normals, rows.length, stride),
    uvs,
    colors,
    indices: latticeIndices(rows.length, stride),
    /** The same points joined coarser, for the head drawn small (face.js HEAD_LOD); none for a crowd's, coarse already. */
    farIndices: coarse ? null : thinnedIndices(rows.length, stride, HEAD_LATTICE.far, latticeLipRows(rows, atlas.mouthRow)),
    /** The ink outline's share of its width per point (toon.js outlineFor): none along the lid, where the neck meets the head. */
    ink,
    /** Each point's level row, for what is drawn on the face by its proportions (the makeup: photoface.js). */
    faceRows,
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
