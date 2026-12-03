// The pieces a dressed knight's helmet adds over its base's plates (knighthelms.js KNIGHT_DRESSED): the Plumb Line
// burgonet's tall comb, its peak and flaring brims, and its sculpted wings. Each made once per design and size of head and
// shared (the geometry cached; meshes and materials per wearer). Head radii: x forward, y up, z left.

import { formPoint } from './helmforms.js';
import { KNIGHT_FORMS, WING_STYLES } from './knighthelms.js';
import { armourDecorMaterial } from './detailtex.js';

const burgonetCache = new Map();

/** Where a loft part (u from its face's middle, 0, to its edge or back, 1) stands at height y: [x, y, z], or null. */
function loftAt(part, u, y) {
  const lowY = formPoint(part, u, 0)[1];
  const highY = formPoint(part, u, 1)[1];
  if (y < Math.min(lowY, highY) || y > Math.max(lowY, highY)) return null;
  let [a, b] = [0, 1];
  for (let step = 0; step < 30; step += 1) {
    const mid = (a + b) / 2;
    if ((formPoint(part, u, mid)[1] < y) === (lowY < highY)) a = mid;
    else b = mid;
  }
  return formPoint(part, u, (a + b) / 2);
}

/** The base's outer surface's distance from the upright axis at `angle` (rad from the face) and height y (skull or visor). */
function baseRadius(form, angle, y) {
  let best = 0;
  for (const part of Object.values(form.parts)) {
    if (part.kind !== 'loft' || part.look !== 'metal') continue;
    const turn = angle / (Math.PI * (part.span ?? 1));
    if (turn > 1) continue;
    const point = loftAt(part, turn, y);
    if (point) best = Math.max(best, Math.hypot(point[0], point[2]));
  }
  return best;
}

/** A geometry from plain arrays (head radii times r). */
function geometryOf(positions, indices, r, uvs = null) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions.map((value) => value * r), 3));
  if (uvs) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** The comb: a crescent (or peaked) plate in the middle plane raised from the skull's middle line; and its crest's points. */
function combPiece(form, spec, r) {
  const shell = form.parts.shell;
  // The skull's middle line from the brow over the crown to the nape, above `foot`.
  const line = [];
  for (let step = 0; step <= 40; step += 1) {
    const v = step / 40;
    const point = formPoint(shell, 0, v);
    if (point[1] >= spec.foot) line.push([point[0], point[1]]);
  }
  const back = [];
  for (let step = 40; step >= 0; step -= 1) {
    const point = formPoint(shell, 1, step / 40);
    if (point[1] >= spec.foot) back.push([point[0], point[1]]);
  }
  const path = [...line, ...back.slice(1)];
  // Evenly by length along it.
  const lengths = [0];
  for (let index = 1; index < path.length; index += 1) lengths.push(lengths.at(-1) + Math.hypot(path[index][0] - path[index - 1][0], path[index][1] - path[index - 1][1]));
  const total = lengths.at(-1);
  const count = 32;
  const at = (s) => {
    const want = s * total;
    let index = 1;
    while (index < path.length - 1 && lengths[index] < want) index += 1;
    const share = (want - lengths[index - 1]) / Math.max(1e-6, lengths[index] - lengths[index - 1]);
    return [0, 1].map((axis) => path[index - 1][axis] + (path[index][axis] - path[index - 1][axis]) * share);
  };
  const outer = [];
  const inner = [];
  for (let step = 0; step <= count; step += 1) {
    const s = step / count;
    const [x, y] = at(s);
    const [x0, y0] = at(Math.max(0, s - 0.01));
    const [x1, y1] = at(Math.min(1, s + 0.01));
    // Outward from the skull (the path runs front to back over the top: its left-hand normal).
    const length = Math.hypot(x1 - x0, y1 - y0) || 1;
    // (The path runs front to back over the crown: its right-hand normal points up and out.)
    const normal = [(y1 - y0) / length, -(x1 - x0) / length];
    const warp = s < spec.peak ? (0.5 * s) / spec.peak : 0.5 + (0.5 * (s - spec.peak)) / (1 - spec.peak);
    const rise = spec.shape === 'peaked' ? (1 - Math.abs(2 * warp - 1)) ** 0.85 : Math.sin(Math.PI * warp) ** 0.7;
    const high = spec.high * rise;
    outer.push([x + normal[0] * (high + 0.01), y + normal[1] * (high + 0.01)]);
    inner.push([x - normal[0] * 0.06, y - normal[1] * 0.06]);
  }
  const shape = new THREE.Shape();
  outer.forEach(([x, y], index) => (index === 0 ? shape.moveTo(x * r, y * r) : shape.lineTo(x * r, y * r)));
  for (const [x, y] of [...inner].reverse()) shape.lineTo(x * r, y * r);
  const bevel = 0.012 * r;
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: spec.thick * r - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
  geometry.translate(0, 0, -(spec.thick * r) / 2 + bevel);
  return { geometry, crest: outer.slice(2, -2).map(([x, y]) => [x, y, 0]) };
}

/** The peak and brims: a ring of steel out from the skull (and visor) at the brim's height; and its edge's points. */
function brimPiece(form, spec, r) {
  const around = 56;
  const rings = 4;
  const positions = [];
  const uvs = [];
  const edge = [];
  const roots = [];
  for (let step = 0; step <= around; step += 1) {
    const angle = (step / around) * Math.PI * 2;
    const folded = angle > Math.PI ? Math.PI * 2 - angle : angle;
    roots.push(baseRadius(form, folded, spec.at) + 0.012);
  }
  for (let ring = 0; ring <= rings; ring += 1) {
    const share = ring / rings;
    for (let step = 0; step <= around; step += 1) {
      const angle = (step / around) * Math.PI * 2;
      const across = Math.cos(angle);
      const front = Math.max(0, across) ** spec.sharp;
      const behind = Math.max(0, -across) ** 2;
      const sideShare = 1 - front - behind;
      const reach = (spec.front * front + spec.side * Math.max(0, sideShare) + spec.back * behind) * share;
      const [dFront, dSide, dBack] = spec.droop;
      // The fall gathers toward the edge (a curved brim, rolled down over the cheeks), the peak's keel raised down its middle.
      const fall = (dFront * front + dSide * Math.max(0, sideShare) + dBack * behind) * share ** 1.5;
      const keel = spec.keel * Math.max(0, 1 - Math.abs(Math.sin(angle)) / 0.22) * front * share;
      const radius = roots[step] + reach;
      const point = [radius * Math.cos(angle), spec.at - fall + keel, radius * Math.sin(angle)];
      positions.push(...point);
      uvs.push(step / around, share);
      if (ring === rings && step < around) edge.push(point);
    }
  }
  const indices = [];
  for (let ring = 0; ring < rings; ring += 1) {
    for (let step = 0; step < around; step += 1) {
      const a = ring * (around + 1) + step;
      const b = a + around + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  return { geometry: geometryOf(positions, indices, r, uvs), edge };
}

/**
 * One feather: a leaf along +x (its root at the origin) `length` long, `width` of its length across at its fullest,
 * its spine raised; a lens in section, both faces. Returns positions and indices (head radii).
 */
function featherArrays(length, width, bend, segments) {
  const positions = [];
  for (let step = 0; step <= segments; step += 1) {
    const s = step / segments;
    const half = width * length * Math.sin(Math.PI * Math.min(1, s ** 0.75)) * (s < 1 ? 1 : 0);
    const x = length * s;
    // Curled back (its tip turned up a little in the wing's plane: +y) and its edges lifted (cupped).
    const y = bend * length * s * s;
    const ridge = 0.25 * half + 0.006;
    positions.push(x, y + half, 0.35 * half, x, y, ridge, x, y - half, 0.35 * half, x, y, -ridge * 0.6);
  }
  const indices = [];
  for (let step = 0; step < segments; step += 1) {
    const a = step * 4;
    const b = a + 4;
    // Upper face (edge, ridge) and lower face (ridge underneath), each half.
    indices.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
    indices.push(a, b, a + 3, a + 3, b, b + 3, a + 3, b + 3, a + 2, a + 2, b + 3, b + 2);
  }
  return { positions, indices };
}

/** Both wings (WING_STYLES `style`) as one geometry, rooted on the base's skull at each side. */
function wingsPiece(form, style, r, lowDetail) {
  const spec = WING_STYLES[style];
  const segments = lowDetail ? 2 : 4;
  const rows = lowDetail ? spec.rows.slice(0, 2) : spec.rows;
  const local = [];
  const localIndices = [];
  const add = ({ positions, indices }, matrix) => {
    const base = local.length / 3;
    const vertex = new THREE.Vector3();
    for (let index = 0; index < positions.length; index += 3) {
      vertex.set(positions[index], positions[index + 1], positions[index + 2]).applyMatrix4(matrix);
      local.push(vertex.x, vertex.y, vertex.z);
    }
    for (const index of indices) localIndices.push(base + index);
  };
  // In the wing's own frame: +x back, +y up, +z out from the skull. Its leading edge (the arm) rises from the root and
  // curls back at the top; the feathers hang back from it, fanning from back toward up, the longest at the top.
  const size = spec.size;
  const arm = (t) => [spec.arm[0] * t * t * size, spec.arm[1] * t * size];
  rows.forEach(([count, share, from, to], layer) => {
    for (let index = 0; index < count; index += 1) {
      const k = count === 1 ? 1 : index / (count - 1);
      const [ax, ay] = arm(0.18 + 0.82 * k * (layer === 0 ? 1 : 0.9));
      const angle = ((from + (to - from) * k) * Math.PI) / 180;
      const length = size * share * (0.55 + 0.45 * k);
      const feather = featherArrays(length, layer === 0 ? 0.2 : 0.24, 0.12, segments);
      const matrix = new THREE.Matrix4().compose(
        new THREE.Vector3(ax - 0.04 * layer * size, ay, 0.022 * (layer + 1) + 0.003 * index),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08 * (k - 0.5), 0, angle)),
        new THREE.Vector3(1, 1, 1),
      );
      add(feather, matrix);
    }
  });
  // The wing's shoulder: a rounded boss over the feathers' roots.
  if (spec.boss) {
    const ball = new THREE.SphereGeometry(spec.boss, lowDetail ? 6 : 10, lowDetail ? 4 : 7);
    ball.scale(1.25, 1.4, 0.55);
    const positions = Array.from(ball.attributes.position.array);
    add({ positions, indices: Array.from(ball.index.array) }, new THREE.Matrix4().makeTranslation(0.04 * size, 0.16 * size, 0.05));
  }
  // On the skull: rooted at `turn` round from the face, at `y`, its plane along the skull's side, splayed out at the top.
  const angle = spec.turn * Math.PI;
  const radius = baseRadius(form, angle, spec.y) - 0.02;
  // The wing's own +x (the way its feathers point) turned from straight back toward straight out by `spread`, so that it is
  // seen broad from the front and the quarter, as the art draws it; its face (+z) then looks forward and out.
  const back = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
  const out = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
  const along = back.clone().multiplyScalar(Math.cos(spec.spread)).addScaledVector(out, Math.sin(spec.spread));
  const face = out.clone().multiplyScalar(Math.cos(spec.spread)).addScaledVector(back, -Math.sin(spec.spread));
  const frame = new THREE.Matrix4().makeBasis(along, new THREE.Vector3(0, 1, 0), face);
  frame.multiply(new THREE.Matrix4().makeRotationX(-spec.splay)).multiply(new THREE.Matrix4().makeRotationZ(-spec.lean));
  frame.setPosition(radius * Math.cos(angle), spec.y, radius * Math.sin(angle));
  const positions = [];
  const indices = [];
  const vertex = new THREE.Vector3();
  for (const side of [1, -1]) {
    const base = positions.length / 3;
    for (let index = 0; index < local.length; index += 3) {
      vertex.set(local[index], local[index + 1], local[index + 2]).applyMatrix4(frame);
      positions.push(vertex.x, vertex.y, vertex.z * side);
    }
    for (let index = 0; index < localIndices.length; index += 3) {
      const [a, b, c] = [localIndices[index], localIndices[index + 1], localIndices[index + 2]];
      indices.push(...(side === 1 ? [a, b, c] : [a, c, b]).map((value) => value + base));
    }
  }
  return geometryOf(positions, indices, r);
}

/** The made pieces of a dressed design for a head of radius r (cached). */
function burgonetPieces(dress, form, head, r, lowDetail) {
  const key = `${dress.label}|${head.comb ?? ''}|${head.wings ?? ''}|${r.toFixed(4)}|${lowDetail}`;
  if (!burgonetCache.has(key)) {
    const comb = combPiece(form, { ...dress.comb, ...(head.comb ? { shape: head.comb } : {}) }, r);
    const brim = brimPiece(form, dress.brim, r);
    const wings = head.wings ? wingsPiece(form, head.wings, r, lowDetail) : null;
    burgonetCache.set(key, { comb, brim, wings });
  }
  return burgonetCache.get(key);
}

/**
 * The dressed design's own pieces added to `group` (knighthelms.js KNIGHT_DRESSED; `head`: `comb` its shape, `wings` a
 * WING_STYLES name, `wingColor`): the comb and brim in the helmet's steel (`iron`, its etching too), the wings in theirs.
 * `ropedEdge(points, r, material, closed)`: wardrobe.js's turned and roped edge.
 */
export function buildKnightDress(group, dress, head, r, iron, { ropedEdge, lowDetail = false } = {}) {
  const form = KNIGHT_FORMS[dress.base];
  const pieces = burgonetPieces(dress, form, head, r, lowDetail);
  const steel = iron.clone();
  if (iron.userData?.decor) armourDecorMaterial(steel, iron.userData.decor, { space: 'local' });
  const sheet = steel.clone();
  sheet.side = THREE.DoubleSide;
  if (iron.userData?.decor) armourDecorMaterial(sheet, iron.userData.decor, { space: 'local' });
  const comb = new THREE.Mesh(pieces.comb.geometry, steel);
  comb.name = 'helm-dress-comb';
  const brim = new THREE.Mesh(pieces.brim.geometry, sheet);
  brim.name = 'helm-dress-brim';
  group.add(comb, brim);
  if (!lowDetail && ropedEdge) {
    group.add(ropedEdge(pieces.comb.crest, r, iron));
    group.add(ropedEdge(pieces.brim.edge, r, iron, true));
  }
  if (pieces.wings) {
    const wingSteel = iron.clone();
    wingSteel.color = new THREE.Color(head.wingColor ?? iron.color.getHex());
    wingSteel.roughness = Math.max(0.18, (iron.roughness ?? 0.3) * 0.8);
    wingSteel.side = THREE.DoubleSide;
    wingSteel.userData = { ...wingSteel.userData, decor: null };
    const wings = new THREE.Mesh(pieces.wings, wingSteel);
    wings.name = 'helm-dress-wings';
    group.add(wings);
  }
}
