// The pieces a dressed knight's helmet adds over its base's plates (knighthelms.js KNIGHT_DRESSED): the Plumb Line
// burgonet's skull raised in one with its comb, its morion brim drawn up in a prow before, its falling buff shut close over
// the face, and its sculpted wings. Each made once per design and size of head and shared (the geometry cached; meshes and
// materials per wearer). Head radii: x forward, y up, z left.

import { KNIGHT_DRESSED_SHAPES, WING_STYLES } from './knighthelms.js';
import { armourDecorMaterial } from './detailtex.js';

const burgonetCache = new Map();

/** A geometry from plain arrays (head radii times r). */
function geometryOf(positions, indices, r) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions.map((value) => value * r), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Plain arrays gathered from several pieces. */
function burgonetArrays() {
  const positions = [];
  const indices = [];
  return {
    positions,
    indices,
    add(more, matrix = null) {
      const base = positions.length / 3;
      const vertex = new THREE.Vector3();
      for (let index = 0; index < more.positions.length; index += 3) {
        vertex.set(more.positions[index], more.positions[index + 1], more.positions[index + 2]);
        if (matrix) vertex.applyMatrix4(matrix);
        positions.push(vertex.x, vertex.y, vertex.z);
      }
      for (const index of more.indices) indices.push(base + index);
    },
  };
}

/** A grid of rows (each `across` points) stitched into triangles. */
function burgonetGrid(rows, across, indices = []) {
  for (let row = 0; row < rows - 1; row += 1) {
    for (let step = 0; step < across - 1; step += 1) {
      const a = row * across + step;
      const b = a + across;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return indices;
}

/** Small round rivet heads at `points` (head radii), `size` across. */
function burgonetRivets(points, size) {
  const out = burgonetArrays();
  const ball = new THREE.SphereGeometry(size, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2);
  const arrays = { positions: Array.from(ball.attributes.position.array), indices: Array.from(ball.index.array) };
  for (const [x, y, z] of points) {
    // Its dome turned out from the head's upright axis.
    const out2 = new THREE.Vector3(x, 0, z).normalize();
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out2), new THREE.Vector3(1, 1, 0.6));
    out.add(arrays, matrix);
  }
  return out;
}

/**
 * The skull: raised in one piece with its comb (KNIGHT_DRESSED_SHAPES `skull`, `comb`). Cut across into sections from the
 * brow to the nape, each an arch from side to side over the head whose height follows the skull's side profile (an egg
 * rising to its apex `apex` of the way back), the comb a thin blade growing out of its middle line, a fillet at its foot.
 */
function burgonetSkullShape({ skull }) {
  const { foot, front, back, side, high, apex, rise = [0.6, 0.8], point } = skull;
  const xc = (front - back) / 2;
  const a = (front + back) / 2;
  const angleAt = (alpha) => xc + a * Math.cos(alpha);
  const dome = (alpha) => {
    const ta = apex * Math.PI;
    const share = alpha < ta ? alpha / ta : (Math.PI - alpha) / (Math.PI - ta);
    return high * Math.sin((Math.PI / 2) * share) ** (alpha < ta ? rise[0] : rise[1]);
  };
  const half = (alpha) => side * Math.sin(alpha) ** 0.9;
  return { foot, xc, a, x: angleAt, dome, half, point };
}

/** The skull's outer surface's height over (x, z), or -Infinity outside its foot. */
function burgonetSkullHeight(shape, x, z) {
  const c = (x - shape.xc) / shape.a;
  if (Math.abs(c) >= 1) return -Infinity;
  const alpha = Math.acos(c);
  const w = shape.half(alpha);
  if (Math.abs(z) >= w) return -Infinity;
  return shape.foot + shape.dome(alpha) * (1 - (z / w) ** 2) ** shape.point;
}

/** The skull's distance from the upright axis `angle` (rad) round from the face at height y. */
function burgonetSkullRadius(shape, angle, y) {
  let [lo, hi] = [0, 3];
  for (let step = 0; step < 30; step += 1) {
    const mid = (lo + hi) / 2;
    if (burgonetSkullHeight(shape, mid * Math.cos(angle), mid * Math.sin(angle)) > y) lo = mid;
    else hi = mid;
  }
  return lo;
}

function burgonetSkull(spec, lowDetail) {
  const shape = burgonetSkullShape(spec);
  const { comb } = spec;
  const stations = lowDetail ? 22 : 48;
  const outerCount = lowDetail ? 6 : 12;
  const bladeCount = lowDetail ? 3 : 8;
  const positions = [];
  const crest = [];
  const skirt = 0.08;
  // Across each section: the blade (its flat top, wall and fillet) then out down the dome to the foot, each side.
  const shares = [];
  for (let k = 0; k <= bladeCount; k += 1) shares.push(['blade', k / bladeCount]);
  for (let k = 1; k <= outerCount; k += 1) shares.push(['dome', k / outerCount]);
  const across = [...shares.slice(1).reverse().map(([kind, s]) => [kind, -s]), ...shares];
  for (let station = 0; station <= stations; station += 1) {
    // Close at the brow and the nape (where the profile turns fastest).
    const t = station / stations;
    const alpha = Math.PI * (0.5 - 0.5 * Math.cos(Math.PI * t)) * 0.998 + 0.001 * Math.PI;
    const x = shape.x(alpha);
    const w = shape.half(alpha);
    const dome = shape.dome(alpha);
    // The comb's height over the dome here (`peak`: where it stands highest from the brow, 0, to the nape, 1).
    const warp = t < comb.peak ? (0.5 * t) / comb.peak : 0.5 + (0.5 * (t - comb.peak)) / (1 - comb.peak);
    const tall = comb.high * Math.sin(Math.PI * Math.min(1, Math.max(0, (warp - comb.from) / (comb.to - comb.from)))) ** comb.round;
    const blade = Math.min(comb.thick + comb.fillet, 0.45 * w);
    const thick = Math.min(comb.thick, 0.4 * blade);
    for (const [kind, signed] of across) {
      const s = Math.abs(signed);
      const sign = Math.sign(signed) || 1;
      let z;
      if (kind === 'blade') z = s < 0.5 ? thick * (s / 0.5) : thick + (blade - thick) * ((s - 0.5) / 0.5) ** 1.6;
      else z = blade + (w - blade) * s ** 0.8;
      const base = shape.foot + dome * Math.max(0, 1 - (z / w) ** 2) ** shape.point;
      // The blade: full on its flat top, falling through its fillet into the dome.
      const into = z <= thick ? 1 : Math.max(0, 1 - (z - thick) / Math.max(1e-4, blade - thick));
      const lift = tall * (into ** 3.5) * (z <= thick ? 1 - 0.25 * (z / thick) ** 2 : 0.75);
      const y = kind === 'dome' && s === 1 ? shape.foot - skirt : base + lift;
      positions.push(x, y, sign * z);
      if (signed === 0 && station > 0 && station < stations) crest.push([x, y, 0]);
    }
  }
  const indices = burgonetGrid(stations + 1, across.length);
  return { arrays: { positions, indices }, crest, shape };
}

/**
 * The morion brim (KNIGHT_DRESSED_SHAPES `brim`): rooted round the skull's foot, a narrow band at the sides and back
 * (`side`, `back` out, falling `fall` [side, back]) drawn forward into a prow (`front` out over `prowWidth` rad each side,
 * raised `rise` at its point), two planes meeting in a crease down its middle; its edge rolled.
 */
function burgonetBrim(spec, shape, lowDetail) {
  const { brim } = spec;
  const around = lowDetail ? 40 : 96;
  const rings = lowDetail ? 2 : 5;
  const positions = [];
  const edge = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    const share = ring / rings;
    for (let step = 0; step <= around; step += 1) {
      const angle = -Math.PI + (step / around) * Math.PI * 2;
      const from = Math.abs(angle);
      const root = burgonetSkullRadius(shape, angle, shape.foot + 0.02) + 0.01;
      const prow = Math.max(0, 1 - from / brim.prowWidth);
      const behind = Math.max(0, -Math.cos(angle)) ** 1.5;
      const sides = 1 - behind;
      const reach = brim.side * sides + brim.back * behind + brim.front * prow ** 1.15;
      const fall = brim.fall[0] * sides + brim.fall[1] * behind;
      // The prow's planes: straight from its crease out to the sides (the crease a sharp ridge), the band falling outside it.
      const lift = brim.rise * prow - fall * (1 - prow);
      const bend = share ** (lift < 0 ? 1.6 : 1.1);
      const radius = root + reach * share;
      const point = [radius * Math.cos(angle), shape.foot + 0.02 + lift * bend, radius * Math.sin(angle)];
      positions.push(...point);
      if (ring === rings && step < around) edge.push(point);
    }
  }
  return { arrays: { positions, indices: burgonetGrid(rings + 1, around + 1) }, edge };
}

/**
 * The falling buff (KNIGHT_DRESSED_SHAPES `buff`): its lames shut close over the face under the brim, narrowing to a
 * pointed chin, a ridge down the middle; the sight a dark gap under the upper lame, which stands out over it.
 * Each lame a ring of sections [y before, y behind, reach before, to the side, behind, the ridge down the front].
 */
function burgonetBuff(spec, lowDetail) {
  const { buff } = spec;
  const around = lowDetail ? 16 : 40;
  const out = burgonetArrays();
  for (const lame of buff.lames) {
    const positions = [];
    for (const [yFront, yBack, front, side, back, ridge] of lame) {
      for (let step = 0; step <= around; step += 1) {
        const angle = (step / around - 0.5) * 2 * Math.PI;
        const share = Math.abs(angle) / Math.PI;
        const across = Math.cos(angle);
        const [reach, n] = across >= 0 ? [front, 1.8] : [back, 2];
        const radius = 1 / ((Math.abs(across) / reach) ** n + Math.abs(Math.sin(angle) / side) ** n) ** (1 / n) + ridge * Math.max(0, 1 - Math.abs(angle) / 0.6) ** 1.2;
        positions.push(radius * Math.cos(angle), yFront + (yBack - yFront) * share, radius * Math.sin(angle));
      }
    }
    out.add({ positions, indices: burgonetGrid(lame.length, around + 1) });
  }
  if (!lowDetail) {
    // The rivets of its lames at the sides, and of the brow-plate over the sight.
    const points = [];
    for (const [y, turn, reach] of buff.rivets) for (const sign of [1, -1]) points.push([reach * Math.cos(turn), y, sign * reach * Math.sin(turn)]);
    out.add(burgonetRivets(points, 0.028));
  }
  return out;
}

/**
 * One wing (WING_STYLES): a few broad layers of feathers, each one sculpted plate (its trailing edge scalloped into the
 * feathers' ends), the longest behind, the coverts over their roots; in the wing's frame (+x back, +y up). Its faces and
 * its rims as two geometries (the rims gilt where the wing is steel).
 */
function burgonetWingShapes(spec, lowDetail) {
  const shapes = [];
  spec.layers.forEach(([scale, count, depth], layer) => {
    const [tipX, tipY] = spec.tip;
    const [endX, endY] = spec.end;
    const shape = new THREE.Shape();
    const s = scale;
    shape.moveTo(0, -0.04 * s);
    // The leading edge: up from the root, bowed forward, curling back into the tip.
    shape.quadraticCurveTo(spec.bow[0] * s, spec.bow[1] * s, tipX * s, tipY * s);
    // The trailing edge: the feathers' rounded ends one after another from the tip down and back, notched between.
    const tips = [];
    for (let index = 0; index <= count; index += 1) {
      const k = index / count;
      const curl = Math.sin(Math.PI * k) * spec.belly;
      tips.push([(tipX + (endX - tipX) * k + curl) * s, (tipY + (endY - tipY) * k ** 0.9 + curl * 0.4) * s]);
    }
    for (let index = 0; index < count; index += 1) {
      const [x0, y0] = tips[index];
      const [x1, y1] = tips[index + 1];
      const mid = [(x0 + x1) / 2, (y0 + y1) / 2];
      const length = Math.hypot(mid[0], mid[1]) || 1;
      const notch = [mid[0] - (mid[0] / length) * depth * s, mid[1] - (mid[1] / length) * depth * s];
      // The feather's end bulging out past the line of tips.
      const bulge = [x0 + (x1 - x0) * 0.35 + (x0 / length) * 0.05 * s, y0 + (y1 - y0) * 0.35 + (y0 / length) * 0.05 * s];
      shape.quadraticCurveTo(bulge[0], bulge[1], notch[0], notch[1]);
      shape.lineTo(x1, y1);
    }
    shape.quadraticCurveTo(endX * 0.5 * s, -0.1 * s, 0, -0.04 * s);
    shapes.push({ shape, layer });
  });
  const faces = burgonetArrays();
  const rims = burgonetArrays();
  for (const { shape, layer } of shapes) {
    const thick = spec.size * 0.02;
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.5, bevelSize: thick * 0.6, bevelSegments: 1, curveSegments: lowDetail ? 2 : 5 });
    const matrix = new THREE.Matrix4().makeTranslation(0, 0, layer * thick * 1.6);
    const position = geometry.attributes.position.array;
    for (const [index, group] of geometry.groups.entries()) {
      const target = index === 0 ? faces : rims;
      const positions = Array.from(position.slice(group.start * 3, (group.start + group.count) * 3));
      target.add({ positions, indices: positions.map((_, at) => at).slice(0, group.count) }, matrix);
    }
  }
  return { faces, rims };
}

/** Both wings (WING_STYLES `style`) rooted on the skull at each side: { faces, rims } geometries. */
function burgonetWings(shape, style, r, lowDetail) {
  const spec = WING_STYLES[style];
  const one = burgonetWingShapes(spec, lowDetail);
  const angle = spec.turn * Math.PI;
  const radius = burgonetSkullRadius(shape, angle, spec.y) - 0.03;
  // The wing's own +x (the way its feathers point) turned from straight back toward straight out by `spread`; its face
  // (+z) then looks out and forward. Splayed out at the top, leant back.
  const back = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
  const out = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
  const along = back.clone().multiplyScalar(Math.cos(spec.spread)).addScaledVector(out, Math.sin(spec.spread));
  const face = out.clone().multiplyScalar(Math.cos(spec.spread)).addScaledVector(back, -Math.sin(spec.spread));
  const frame = new THREE.Matrix4().makeBasis(along, new THREE.Vector3(0, 1, 0), face);
  frame.multiply(new THREE.Matrix4().makeRotationX(-spec.splay)).multiply(new THREE.Matrix4().makeRotationZ(-spec.lean)).multiply(new THREE.Matrix4().makeScale(spec.size, spec.size, 1));
  frame.setPosition(radius * Math.cos(angle), spec.y, radius * Math.sin(angle));
  const both = (part) => {
    const positions = [];
    const indices = [];
    const vertex = new THREE.Vector3();
    for (const sign of [1, -1]) {
      const base = positions.length / 3;
      for (let index = 0; index < part.positions.length; index += 3) {
        vertex.set(part.positions[index], part.positions[index + 1], part.positions[index + 2]).applyMatrix4(frame);
        positions.push(vertex.x, vertex.y, vertex.z * sign);
      }
      for (let index = 0; index < part.indices.length; index += 3) {
        const [a, b, c] = [part.indices[index], part.indices[index + 1], part.indices[index + 2]];
        indices.push(...(sign === 1 ? [a, b, c] : [a, c, b]).map((value) => value + base));
      }
    }
    return geometryOf(positions, indices, r);
  };
  // The wing's root: a rivet each side where it is fixed to the skull.
  const root = new THREE.Vector3(0.02, 0.06, 0).applyMatrix4(frame);
  return { faces: both(one.faces), rims: both(one.rims), root: [root.x, root.y, root.z] };
}

/** The made pieces of a dressed design for a head of radius r (cached). */
function burgonetPieces(dress, head, r, lowDetail) {
  const shapeName = head.comb ?? 'crescent';
  const key = `${dress.label}|${shapeName}|${head.wings ?? ''}|${r.toFixed(4)}|${lowDetail}`;
  if (!burgonetCache.has(key)) {
    const spec = KNIGHT_DRESSED_SHAPES[shapeName];
    const skull = burgonetSkull(spec, lowDetail);
    const brim = burgonetBrim(spec, skull.shape, lowDetail);
    const buff = burgonetBuff(spec, lowDetail);
    const wings = head.wings ? burgonetWings(skull.shape, head.wings, r, lowDetail) : null;
    // The skull's rivets: a row round its foot above the brim, and the wings' roots.
    const skullAll = burgonetArrays();
    skullAll.add(skull.arrays);
    if (!lowDetail) {
      const points = spec.skull.rivets.map((turn) => {
        const y = skull.shape.foot + 0.12;
        const radius = burgonetSkullRadius(skull.shape, turn, y) + 0.005;
        return [radius * Math.cos(turn), y, radius * Math.sin(turn)];
      });
      if (wings) points.push(wings.root, [wings.root[0], wings.root[1], -wings.root[2]]);
      skullAll.add(burgonetRivets(points.flatMap(([x, y, z]) => (Math.abs(z) < 0.05 ? [[x, y, z]] : [[x, y, z], [x, y, -z]])).filter((point, index, all) => all.findIndex((other) => other.every((value, k) => Math.abs(value - point[k]) < 1e-6)) === index), 0.032));
    }
    burgonetCache.set(key, {
      skull: geometryOf(skullAll.positions, skullAll.indices, r),
      crest: skull.crest,
      brim: geometryOf(brim.arrays.positions, brim.arrays.indices, r),
      edge: brim.edge,
      buff: geometryOf(buff.positions, buff.indices, r),
      wings,
    });
  }
  return burgonetCache.get(key);
}

/**
 * The dressed design's own pieces added to `group` (knighthelms.js KNIGHT_DRESSED; `head`: `comb` the shape of skull and
 * comb, a key of KNIGHT_DRESSED_SHAPES, `wings` a WING_STYLES name, `wingColor`, `wingTrim` the wings' rims): the skull,
 * brim and buff in the helmet's steel (its etching drawn as a scroll over the whole), the wings in theirs.
 * `ropedEdge(points, r, material, closed)`: wardrobe.js's turned and roped edge.
 */
export function buildKnightDress(group, dress, head, r, iron, { ropedEdge, lowDetail = false } = {}) {
  const pieces = burgonetPieces(dress, head, r, lowDetail);
  // The etched bands of a harness drawn on the burgonet as one arabesque of gilt scrolls over the whole.
  const decor = iron.userData?.decor;
  const etching = decor ? { ...decor, kind: decor.kind === 'etched' ? 'arabesque' : decor.kind } : null;
  const steel = iron.clone();
  steel.side = THREE.DoubleSide;
  if (etching) armourDecorMaterial(steel, etching, { space: 'local' });
  const plain = iron.clone();
  plain.side = THREE.DoubleSide;
  const add = (geometry, material, name) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    group.add(mesh);
    return mesh;
  };
  add(pieces.skull, steel, 'helm-dress-skull');
  add(pieces.brim, steel, 'helm-dress-brim');
  add(pieces.buff, steel, 'helm-dress-buff');
  if (!lowDetail && ropedEdge) group.add(ropedEdge(pieces.edge, r, plain, true));
  // The dark of the lining seen through the sight.
  const [low, high] = KNIGHT_DRESSED_SHAPES[head.comb ?? 'crescent'].buff.sight;
  const dark = new THREE.Mesh(new THREE.CylinderGeometry(0.98 * r, 0.98 * r, (high - low + 0.08) * r, lowDetail ? 10 : 20, 1, true), Object.assign(plain.clone(), { color: new THREE.Color(0x0b0a09), roughness: 1, metalness: 0 }));
  dark.scale.set(1.12, 1, 0.86);
  dark.position.y = ((low + high) / 2) * r;
  dark.name = 'helm-dress-lining';
  dark.userData.noOutline = true;
  group.add(dark);
  if (pieces.wings) {
    const wingMetal = (hex) => {
      const material = iron.clone();
      material.color = new THREE.Color(hex);
      material.roughness = Math.max(0.18, (iron.roughness ?? 0.3) * 0.8);
      material.userData = { ...material.userData, decor: null };
      return material;
    };
    const faces = wingMetal(head.wingColor ?? iron.color.getHex());
    add(pieces.wings.faces, faces, 'helm-dress-wings');
    add(pieces.wings.rims, head.wingTrim ? wingMetal(head.wingTrim) : faces, 'helm-dress-wing-rims');
  }
}
