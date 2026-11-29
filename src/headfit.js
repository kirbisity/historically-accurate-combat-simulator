// What is worn on the head set on this head: a hat, a helmet, a hood. Every piece is drawn round the head the helmets were
// made on (helmforms.js HELM_HEAD) at the height that head wore it, and the heads are each their own (faceheads.js: a
// face's own fitted head on its mix of the base heads), broader or narrower, longer or shorter, the brow higher or lower,
// the eyes higher or lower. So each piece is fitted to the head it is on, by one rule worked out from the head's own
// measures (its eyes and brows on the photo atlas, its outline) and the piece's own shape (where it meets a look straight
// ahead from over the eyes, where the head stands out through it), not by any face or fighter:
//
// 1. Its seat. A hat's band rests on the forehead, a helmet's brow edge just over the brow ridge, a hood's edge round the
//    face: each type's band is set at its worn height over this head's brows (HEAD_FIT.seats, by the type of piece:
//    HEAD_FIT.kinds), and wherever it comes, its lowest edge over the eyes (a brim, a peak) is never lower than
//    HEAD_FIT.clearance over the eyes. A piece made to cover the eyes (a visor, a closed helm) is left where it is.
// 2. Its size. Where the head would still stand out through the piece and be seen (a forehead through a hat's band, a brow
//    through a peak: a point that, drawn in under the piece, could still be seen from in front, the sides, above or below),
//    a rigid piece (plate, felt, lacquer) is made larger as a whole, front to back and side to side (scaled, never bent)
//    till none is left; a soft one (a hood, a cowl, a coif, a wrap) is laid out over the head where the head stands out
//    through it, as cloth would lie. What still stands out is the skull hidden under it, which headtuck.js draws in.
//
// Drawing only: the simulation's head and its helmet are untouched.

/* global THREE */
import { headTuckBlocked, headTuckGrid, headTuckNearest, HEAD_TUCK } from './headtuck.js';

export const HEAD_FIT = {
  // Where the eyes and the brows are on a photo head: the atlas's eye point (photoface.js PHOTO_ATLAS eyeU, eyeRow) and the
  // brows' row over it, read off the faces' albedo maps (the brows of men and women lie on row 0.40, the eyes' middle on
  // 0.44). A drawn head (#faces=off) has its eyes at face.js FACE.eyeLine and its brows painted 0.3 over them.
  atlas: { eyeU: 0.0668, eyeRow: 0.44, browRow: 0.4 },
  drawn: { eye: -0.06, eyeAcross: 0.36, brow: 0.24 },
  // The lowest a brim's or a peak's edge may come over the middle of the eyes (head radii, about 10 cm drawn): the brows'
  // own height over them, so a peak shades the eyes and never hides them.
  clearance: 0.17,
  // A piece's band (head radii over the brows) for each type of piece:
  seats: {
    // A hat's band (and a fur or felt cap's): across the forehead, its lower edge about 2 cm over the brows, where a
    // hat's sweatband sits on the frontal bone (a shako, a top hat, a fur hat worn lower would ride on the brows).
    band: 0.2,
    // A helmet's brow edge (a kettle hat's or a kabuto's bowl, a morion's skull): just over the brow ridge, about 1 cm over
    // the brows, as low as it can guard the forehead and still let the eyes look up under it.
    edge: 0.1,
    // A hood's or a cowl's edge framing the face: over the brows by about a centimetre and a half, where a hood drawn
    // forward rests.
    cloth: 0.15,
  },
  // The type of each kind of piece (outfits.js head kinds and the props an unarmoured man wears: wardrobe.js buildHeadProp),
  // and whether it is soft (cloth, laid over the head) or rigid (scaled as a whole). A kind not here keeps its height but
  // for the clearance over the eyes, and is rigid: the hats perched on the crown or tilted on the head (a beret, a tilt hat,
  // a lady's small hats), whose band is not worn round the brow, and the animal-head helmets, whose jaw frames the face.
  kinds: {
    shako: 'band', topHat: 'band', furHat: 'band', loovuuz: 'band', bork: 'band', qingHat: 'band', policeCap: 'band',
    feltHat: 'band', guanYuCap: 'band', cuirassierHelm: 'band', beanie: 'band',
    turban: 'band', mingHat: 'band', jingasa: 'band', kasa: 'band', widowCap: 'band', cap: 'band', hat: 'band', boonie: 'band',
    hachimaki: 'band', llautu: 'band', featherBand: 'band',
    kettleHat: 'edge', morion: 'edge', cabasset: 'edge', potHelmet: 'edge', kabuto: 'edge', mingHelm: 'edge', qingHelm: 'edge',
    hanHelm: 'edge', steppeHelm: 'edge', pagodaHelm: 'edge', ayyubidHelm: 'edge', chichak: 'edge', spangenhelm: 'edge',
    ridgeHelm: 'edge', montefortino: 'edge', galea: 'edge', arenaHelm: 'edge', opsHelmet: 'edge', riotHelmet: 'edge',
    headguard: 'edge', bascinet: 'edge',
    katozukin: 'cloth', bashlyk: 'cloth', clothWrap: 'cloth', headWrap: 'cloth',
  },
  // The soft kinds, laid over the head and never scaled: a cowl, a hood, a wrap, a cloth band round the brow, a knitted cap,
  // a turban's wound cloth, a widow's cap of linen. (A rigid piece's own cloth or mail, its hood or aventail, is laid too.)
  soft: ['katozukin', 'bashlyk', 'clothWrap', 'headWrap', 'hachimaki', 'llautu', 'turban', 'beanie', 'widowCap'],
  // A piece met by a look ahead from over the eye within this of the forehead (head radii) lies on the head (its band);
  // farther off, it stands off it (a brim, a peak).
  near: 0.3,
  // A piece met by the look from the eye itself within this of the eye (head radii) is made to cover it (a visor, a mask
  // with eye holes, an eye slit's bar): it is left at its height. Farther off, it is a brim or a peak come down too low.
  visor: 0.15,
  // How far under the eye (head radii) a piece is looked for (a brim sloping down, its edge far out, comes lower than the
  // eye), and how far under it a piece that covers the eye must still lie close on the face to be made to cover it.
  under: 0.5,
  closed: 0.3,
  // The most a piece is lowered to its seat, and raised (head radii): a piece drawn high is brought down a centimetre at most
  // (its own look kept), and a piece is never raised off the head by more than about 3.5 cm (a hat drawn at the eyes).
  drop: 0.1,
  rise: 0.35,
  // The most a rigid piece is made larger by, each way (a hat a size or two up: past it the head is too big for it and the
  // skull under it is drawn in), the passes it is fitted in, and the gap (m) it is made to clear the head by.
  most: 1.35,
  passes: 4,
  gap: 0.003,
  // A point standing out through a piece by less than this (m) is not counted as seen: drawn in, it is dented by no more
  // than a lining's thickness along the piece's edge, which no one sees at the distances the game is watched from.
  slight: 0.002,
  // How far out past the head (head radii) a rigid piece's wall is looked for, to widen it by: a hat's band, a bowl's side.
  wall: 0.5,
  // A point seen through a piece whose normal leans up more than this (its cosine with the upright) is the crown standing up
  // through the piece's top: the piece is raised for it, not widened.
  crown: 0.6,
  // A soft piece laid over the head: the head's outline seen from its middle (`centre` head radii up), in cells of this many
  // steps round and up and down; the cloth within `reach` (head radii) inside it laid out onto it, `gap` (m) over it. The
  // reach is a hood's wrap under a broad jaw, which lay as deep as 5 cm inside it seen from the middle; cloth deeper than
  // that is no part of what lies on the head.
  cloth: { around: 48, up: 24, reach: 0.6, centre: 0.1 },
  // Where a point drawn in under a piece is looked at from (the head's frame: x ahead, y up, z left): in front, at three
  // quarters, the sides, from over and under the front; seen if a look from any of these at it is not met by the piece
  // within `far` (m), past any piece's size.
  views: [[1, 0, 0], [0.7, 0, 0.7], [0.7, 0, -0.7], [0, 0, 1], [0, 0, -1], [0.8, 0.6, 0], [0.8, -0.6, 0]],
  far: 0.4,
};

/** The head's points and normals in its group's frame (the soft skull's points at rest). */
function headFitPoints(head) {
  const mesh = head.shell.mesh;
  const toFrame = new THREE.Matrix4().copy(head.group.matrixWorld).invert().multiply(mesh.matrixWorld);
  const turn = new THREE.Matrix3().getNormalMatrix(toFrame);
  const rest = head.shell.rest;
  const normal = mesh.geometry.attributes.normal;
  const count = rest.length / 3;
  const points = new Float32Array(rest.length);
  const normals = new Float32Array(rest.length);
  const p = new THREE.Vector3();
  for (let index = 0; index < count; index += 1) {
    p.set(rest[index * 3], rest[index * 3 + 1], rest[index * 3 + 2]).applyMatrix4(toFrame);
    points.set([p.x, p.y, p.z], index * 3);
    p.fromBufferAttribute(normal, index).applyMatrix3(turn).normalize();
    normals.set([p.x, p.y, p.z], index * 3);
  }
  return { points, normals, count };
}

/**
 * The head's eyes and brows (head frame, m): on a photo head the atlas's points (HEAD_FIT.atlas), on a drawn one its own
 * eye line. { eye: [x, y, z], brow: [x, y, z] }, z the eye's distance from the face's middle.
 */
export function headFitMarks(head, r, points) {
  const spec = HEAD_FIT;
  const uv = head.atlasHead ? head.shell.mesh.geometry.attributes.uv : null;
  if (!uv) {
    const front = (y) => {
      let x = 0;
      for (let index = 0; index < points.count; index += 1) if (Math.abs(points.points[index * 3 + 1] - y) < 0.05 * r && Math.abs(Math.abs(points.points[index * 3 + 2]) - spec.drawn.eyeAcross * r) < 0.08 * r) x = Math.max(x, points.points[index * 3]);
      return x;
    };
    return { eye: [front(spec.drawn.eye * r), spec.drawn.eye * r, spec.drawn.eyeAcross * r], brow: [front(spec.drawn.brow * r), spec.drawn.brow * r, spec.drawn.eyeAcross * r] };
  }
  const nearest = (row) => {
    let best = -1;
    let distance = Infinity;
    for (let index = 0; index < points.count; index += 1) {
      const d = Math.hypot(Math.abs(uv.getX(index) - 0.5) - spec.atlas.eyeU, 1 - uv.getY(index) - row);
      if (d < distance) { distance = d; best = index; }
    }
    return [points.points[best * 3], points.points[best * 3 + 1], Math.abs(points.points[best * 3 + 2])];
  };
  return { eye: nearest(spec.atlas.eyeRow), brow: nearest(spec.atlas.browRow) };
}

/**
 * Where a piece meets a look straight ahead from over the eye (the column of the head at the eye's distance from the
 * face's middle, both sides), from under the eye (HEAD_FIT.under) up: { band, brim, covers }.
 * - band: the lowest height (m) from the eye up at which it is met near the face (HEAD_FIT.near: what lies on the head);
 * - brim: the lowest at which it is met standing off the face (a brim's or a peak's edge, which may come lower than the
 *   eye), or the band where nothing stands off lower;
 * - covers: it is met close before the eye itself (HEAD_FIT.visor) and close before the face under it too: a visor or a
 *   closed face made to cover the eyes, not a band come down too low.
 * Nulls where it is never met. What it meets close before the face under the eye alone (a mask, a cowl's face cloth)
 * is neither band nor brim.
 */
function headFitColumn(grid, points, marks, r, soft) {
  const spec = HEAD_FIT;
  const { tris } = grid;
  const step = 0.01 * r;
  const eye = marks.eye[1];
  // (Cloth has no brim to come down past the eye: what hangs before the face under it is a face cloth.)
  const from = eye - (soft ? 0 : spec.under) * r;
  const to = eye + 1.4 * r;
  let band = null;
  let brim = null;
  let atEye = false;
  let under = false;
  for (const side of [1, -1]) {
    const z = side * marks.eye[2];
    // The face's front at each height along this column, and the triangles that span the column.
    const front = new Map();
    for (let index = 0; index < points.count; index += 1) {
      const y = points.points[index * 3 + 1];
      if (Math.abs(points.points[index * 3 + 2] - z) > 0.06 * r || y < from - step || y > to + step) continue;
      const row = Math.round(y / step);
      front.set(row, Math.max(front.get(row) ?? -Infinity, points.points[index * 3]));
    }
    const near = (row) => front.get(row) ?? front.get(row - 1) ?? front.get(row + 1) ?? null;
    const spanning = [];
    for (let t = 0; t < tris.length; t += 9) {
      if (Math.min(tris[t + 2], tris[t + 5], tris[t + 8]) <= z && Math.max(tris[t + 2], tris[t + 5], tris[t + 8]) >= z && Math.max(tris[t], tris[t + 3], tris[t + 6]) > 0) spanning.push(t);
    }
    // (Each height's meeting, from under the eye up: whether the piece is met, and whether close on the face.)
    const met = [];
    for (let y = from; y <= to; y += step) {
      const ahead = near(Math.round(y / step));
      let hit = Infinity;
      if (ahead !== null) {
        for (const t of spanning) {
          if (Math.min(tris[t + 1], tris[t + 4], tris[t + 7]) > y || Math.max(tris[t + 1], tris[t + 4], tris[t + 7]) < y) continue;
          const along = headFitRayAhead(y, z, tris, t);
          if (along >= ahead - HEAD_TUCK.reach) hit = Math.min(hit, along);
        }
        if (hit > ahead + 2.5 * r) hit = Infinity;
      }
      met.push({ y, hit, onFace: hit <= ahead + spec.near * r, close: hit <= ahead + spec.visor * r });
    }
    // The band: the lowest meeting close on the face from the eye up. The brim: from the band down, as far as the piece is
    // met at every height without a break (a brim or a peak running down from the band, not a mask or a throat guard
    // below, with the eye's opening between).
    const first = met.findIndex((m) => m.y >= eye - step / 2);
    let at = met.findIndex((m, k) => k >= first && m.onFace && m.hit < Infinity);
    if (at < 0) at = met.findIndex((m, k) => k >= first && m.hit < Infinity);
    if (at < 0) continue;
    if (met[at].onFace) band = band === null ? met[at].y : Math.min(band, met[at].y);
    let low = at;
    while (low > 0 && met[low - 1].hit < Infinity) low -= 1;
    brim = brim === null ? met[low].y : Math.min(brim, met[low].y);
    if (first >= 0 && met[first].close) atEye = true;
    if (met.some((m) => m.y <= eye - spec.closed * r && m.close)) under = true;
  }
  return { band, brim, covers: atEye && under };
}

/** Where a ray from (0, y, z) straight ahead (+x) meets the triangle at `t`: its x, or Infinity. */
function headFitRayAhead(y, z, tris, t) {
  // (In the plane x = 0 the triangle's corners' (y, z); the ray is the point (y, z) there: its barycentric place.)
  const ay = tris[t + 1], az = tris[t + 2];
  const by = tris[t + 4] - ay, bz = tris[t + 5] - az;
  const cy = tris[t + 7] - ay, cz = tris[t + 8] - az;
  const det = by * cz - bz * cy;
  if (Math.abs(det) < 1e-14) return Infinity;
  const py = y - ay, pz = z - az;
  const u = (py * cz - pz * cy) / det;
  const v = (by * pz - bz * py) / det;
  if (u < 0 || v < 0 || u + v > 1) return Infinity;
  const x = tris[t] + u * (tris[t + 3] - tris[t]) + v * (tris[t + 6] - tris[t]);
  return x >= 0 ? x : Infinity;
}

/**
 * The head's points that stand out through the piece and, drawn in under it, could still be seen (HEAD_FIT.views): for
 * each, where it is and where the piece's surface is under it (head frame).
 */
function headFitSeen(grid, points) {
  const spec = HEAD_FIT;
  const seen = [];
  const near = new Set();
  const blocked = new Set();
  const o = [0, 0, 0];
  for (let index = 0; index < points.count; index += 1) {
    const p = points.points.subarray(index * 3, index * 3 + 3);
    const n = points.normals.subarray(index * 3, index * 3 + 3);
    const depth = headTuckNearest(grid, [p[0], p[1], p[2]], [-n[0], -n[1], -n[2]], near, HEAD_TUCK.reach, 0, HEAD_TUCK.facing);
    if (depth > HEAD_TUCK.reach || depth < spec.slight) continue;
    const under = [0, 1, 2].map((k) => p[k] - n[k] * (depth + HEAD_TUCK.margin));
    const visible = spec.views.some((v) => {
      if (v[0] * n[0] + v[1] * n[1] + v[2] * n[2] < 0.2) return false;
      const length = Math.hypot(v[0], v[1], v[2]);
      const d = [v[0] / length, v[1] / length, v[2] / length];
      for (let k = 0; k < 3; k += 1) o[k] = under[k] + d[k] * 0.0005;
      return !headTuckBlocked(grid, o, d, spec.far, blocked);
    });
    if (visible) seen.push({ p: [p[0], p[1], p[2]], n: [n[0], n[1], n[2]], surface: [0, 1, 2].map((k) => p[k] - n[k] * depth), depth });
  }
  return seen;
}

/** The piece's own triangles in the head's frame, looked up (headtuck.js), the piece's matrices brought up to date. */
function headFitGrid(head, piece) {
  piece.updateMatrix();
  head.group.updateWorldMatrix(true, true);
  return headTuckGrid([piece], head.group, headFitHangs);
}

/** A piece's hanging part (a mail coif or aventail, a cloth hood under a hat: wardrobe.js `userData.hangs`): soft. */
const headFitHangs = (mesh) => Boolean(mesh.userData.hangs);

/**
 * Fit a worn piece (`piece`, a child of the head's group) of kind `kind` to the head (face.js buildHead's view) by
 * HEAD_FIT's rule: its seat, then its size (rigid) or its lie over the head (soft). `r` is the head's radius (m, as the
 * piece was drawn). Returns what was done ({ lift, widen: [x, z], laid }) or null when nothing could be measured.
 */
export function fitHeadgear(head, piece, kind, r) {
  const started = performance.now();
  const done = headFitPiece(head, piece, kind, r);
  if (done) {
    done.ms = Math.round(performance.now() - started);
  }
  return done;
}

function headFitPiece(head, piece, kind, r) {
  const spec = HEAD_FIT;
  if (!piece || !head?.shell?.rest || !head.shell.mesh?.geometry?.attributes.normal) return null;
  let grid = headFitGrid(head, piece);
  if (!grid) return null;
  const points = headFitPoints(head);
  const marks = headFitMarks(head, r, points);
  const done = { lift: 0, widen: [1, 1], laid: 0 };
  // (Kept on the piece for the bench: tools/headbench/gear.mjs.)
  piece.userData.headFit = done;
  // 1. The seat.
  const column = headFitColumn(grid, points, marks, r, spec.soft.includes(kind));
  done.measured = { eye: marks.eye[1] / r, brow: marks.brow[1] / r, band: column.band === null ? null : column.band / r, brim: column.brim === null ? null : column.brim / r, covers: column.covers };
  if (!column.covers && column.brim !== null) {
    const seat = spec.seats[spec.kinds[kind]];
    const clear = marks.eye[1] + spec.clearance * r - column.brim;
    let lift = Math.max(0, clear);
    if (seat !== undefined && column.band !== null) lift = Math.max(marks.brow[1] + seat * r - column.band, clear);
    lift = Math.min(spec.rise * r, Math.max(-spec.drop * r, lift));
    if (Math.abs(lift) > 1e-4) {
      piece.position.y += lift;
      done.lift = lift;
      grid = headFitGrid(head, piece);
    }
  }
  // 2. The size, or the cloth's lie.
  if (spec.soft.includes(kind)) {
    done.laid = layHeadgear(head, piece, points, r);
    return done;
  }
  // (A rigid piece's hanging parts, its coif, aventail or hood, are cloth or mail: laid over the head after it is sized.)
  const laid = () => { done.laid = layHeadgear(head, piece, points, r, headFitHangs); };
  // (Each pass made larger by what the points seen ask, and raised where the crown stands up through its top (a flat cap's,
  // a beret's: widening does nothing there); a pass that leaves as many seen as before, none less deep, is undone and the
  // fitting stops: what is left does not go by widening, a part of the piece that lies across the face.)
  let before = [Infinity, Infinity];
  let undo = null;
  for (let pass = 0; pass <= spec.passes && grid; pass += 1) {
    const seen = headFitSeen(grid, points);
    const deepest = seen.reduce((most, point) => Math.max(most, point.depth), 0);
    if (pass > 0 && seen.length >= before[0] && deepest >= before[1]) {
      undo();
      break;
    }
    before = [seen.length, deepest];
    done.seen = seen.length;
    if (!seen.length || pass === spec.passes) break;
    let wantX = 1;
    let wantZ = 1;
    let wantUp = 0;
    const look = new Set();
    for (const { p, n, surface, depth } of seen) {
      if (n[1] > spec.crown) {
        wantUp = Math.max(wantUp, depth / n[1] + spec.gap);
        continue;
      }
      // (The piece's own wall at the point's height and bearing, looked for out from the head's axis past the head's inner
      // reach: what the piece is made larger by; where it has none there, the surface under the point.)
      const to = Math.hypot(p[0], p[2]) + spec.gap;
      const bearing = [p[0] / Math.max(1e-6, to - spec.gap), 0, p[2] / Math.max(1e-6, to - spec.gap)];
      const wall = headTuckNearest(grid, [0, p[1], 0], bearing, look, to + spec.wall * r, Math.max(0, to - HEAD_TUCK.reach), HEAD_TUCK.facing);
      const from = wall < Infinity ? wall : Math.hypot(surface[0], surface[2]);
      if (from < 1e-4 || to <= from) continue;
      const share = to / from;
      if (Math.abs(p[0]) >= 0.5 * Math.hypot(p[0], p[2])) wantX = Math.max(wantX, share);
      if (Math.abs(p[2]) >= 0.5 * Math.hypot(p[0], p[2])) wantZ = Math.max(wantZ, share);
    }
    const was = { widen: [...done.widen], lift: done.lift, scale: [piece.scale.x, piece.scale.z], y: piece.position.y };
    const nextX = Math.min(spec.most, done.widen[0] * wantX);
    const nextZ = Math.min(spec.most, done.widen[1] * wantZ);
    const up = Math.max(0, Math.min(wantUp, spec.rise * r - done.lift));
    if (nextX === done.widen[0] && nextZ === done.widen[1] && up < 1e-5) break;
    piece.scale.x *= nextX / done.widen[0];
    piece.scale.z *= nextZ / done.widen[1];
    piece.position.y += up;
    done.widen = [nextX, nextZ];
    done.lift += up;
    undo = () => {
      piece.scale.x = was.scale[0];
      piece.scale.z = was.scale[1];
      piece.position.y = was.y;
      done.widen = was.widen;
      done.lift = was.lift;
    };
    grid = headFitGrid(head, piece);
  }
  laid();
  return done;
}

/**
 * A soft piece laid over the head (or only its meshes `only` names): every point of its cloth that lies within
 * HEAD_FIT.cloth.reach inside the head's outline (seen from the head's middle) is laid out onto it, HEAD_FIT.gap over it.
 * Each mesh's geometry is its own first. Returns how many points were moved.
 */
function layHeadgear(head, piece, points, r, only = null) {
  const spec = HEAD_FIT.cloth;
  const centre = new THREE.Vector3(0, spec.centre * r, 0);
  const cell = (x, y, z) => {
    const around = Math.floor(((Math.atan2(z, x) / (Math.PI * 2)) + 1) % 1 * spec.around);
    const up = Math.min(spec.up - 1, Math.floor(((Math.atan2(y, Math.hypot(x, z)) / Math.PI) + 0.5) * spec.up));
    return up * spec.around + around;
  };
  const outline = new Float32Array(spec.around * spec.up);
  for (let index = 0; index < points.count; index += 1) {
    const x = points.points[index * 3] - centre.x, y = points.points[index * 3 + 1] - centre.y, z = points.points[index * 3 + 2] - centre.z;
    const at = cell(x, y, z);
    outline[at] = Math.max(outline[at], Math.hypot(x, y, z));
  }
  // (Each cell the greatest of itself and its neighbours round: a cell the points missed, and no step between cells.)
  const wide = outline.map((_, at) => {
    const up = Math.floor(at / spec.around);
    const around = at % spec.around;
    let most = 0;
    for (let du = -1; du <= 1; du += 1) for (let da = -1; da <= 1; da += 1) {
      const u = up + du;
      if (u < 0 || u >= spec.up) continue;
      most = Math.max(most, outline[u * spec.around + ((around + da + spec.around) % spec.around)]);
    }
    return most;
  });
  piece.updateMatrixWorld(true);
  head.group.updateWorldMatrix(true, true);
  const toHead = new THREE.Matrix4().copy(head.group.matrixWorld).invert();
  const p = new THREE.Vector3();
  let moved = 0;
  piece.traverse((mesh) => {
    if (!mesh.isMesh || mesh.userData.outline || !mesh.geometry?.attributes.position || (only && !only(mesh))) return;
    const matrix = new THREE.Matrix4().multiplyMatrices(toHead, mesh.matrixWorld);
    const back = new THREE.Matrix4().copy(matrix).invert();
    const position = mesh.geometry.attributes.position;
    const changes = [];
    for (let index = 0; index < position.count; index += 1) {
      p.fromBufferAttribute(position, index).applyMatrix4(matrix).sub(centre);
      const length = p.length();
      const reach = wide[cell(p.x, p.y, p.z)];
      if (!reach || length >= reach + HEAD_FIT.gap || length < reach - spec.reach * r || length < 1e-6) continue;
      p.multiplyScalar((reach + HEAD_FIT.gap) / length).add(centre).applyMatrix4(back);
      changes.push([index, p.x, p.y, p.z]);
    }
    if (!changes.length) return;
    // (A geometry shared, with its outline or another man's piece, is copied first: only this piece's is laid.)
    if (mesh.geometry.userData.headFitOwn !== true) {
      const was = mesh.geometry;
      const own = was.clone();
      own.userData.headFitOwn = true;
      for (const user of [mesh, ...mesh.children.filter((child) => child.isMesh && child.geometry === was)]) user.geometry = own;
    }
    const array = mesh.geometry.attributes.position.array;
    for (const [index, x, y, z] of changes) array.set([x, y, z], index * 3);
    mesh.geometry.attributes.position.needsUpdate = true;
    mesh.geometry.computeBoundingSphere();
    moved += changes.length;
  });
  return moved;
}
