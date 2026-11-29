// The battle tutorial's guides drawn on the field (battletutorial.js BATTLE_MISTAKES, main.js): when the player mistimes
// a step the fight stops and one of these shows how. 'range': a gold ring on the ground round his gunners at the matchlock's
// effective range, so he sees where the spearmen must come before he fires. 'flank': a gold road of chevrons from his horse
// round the end of his own line, out past the spearmen's flank and in behind them, ending in a big arrow into their backs.
// Both are ribbons laid on the floor as drawn (`floor(x, z)`: the land, a level's works), drawn over the men (a guide is to
// be seen, not hidden behind a rank), edged dark so the gold reads on grass and sand alike; the chevrons crawl along the
// road the way to go. Light: two ribbons and an arrow, their geometry made again only when a guide is shown.

/* global THREE */

export const BATTLE_GUIDE = {
  colour: [255, 190, 40],
  // The ring's and the road's width (m), and how high over the floor they lie (m).
  ringWidth: 0.45,
  roadWidth: 1.1,
  lift: 0.08,
  // A ribbon's vertices every this many m along it; a chevron every `chevron` m; how fast they crawl (m/s).
  step: 0.5,
  chevron: 1.4,
  crawl: 1.6,
  // The arrow at the road's end: its length and width (m).
  arrow: [3, 2.6],
  pulseHz: 0.9,
};

const guideCanvas = (width, height, draw) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
};

/** The ring's band: gold between two dark edges, the same all along. */
function bandTexture() {
  const [r, g, b] = BATTLE_GUIDE.colour;
  return guideCanvas(8, 64, (context) => {
    context.fillStyle = 'rgba(25, 14, 2, 0.7)';
    context.fillRect(0, 0, 8, 64);
    context.fillStyle = `rgb(${r}, ${g}, ${b})`;
    context.fillRect(0, 14, 8, 36);
  });
}

/** The road's chevron, pointing along the ribbon (+u), outlined dark. */
function chevronTexture() {
  const [r, g, b] = BATTLE_GUIDE.colour;
  return guideCanvas(64, 64, (context) => {
    context.beginPath();
    context.moveTo(8, 6);
    context.lineTo(34, 6);
    context.lineTo(58, 32);
    context.lineTo(34, 58);
    context.lineTo(8, 58);
    context.lineTo(32, 32);
    context.closePath();
    context.lineJoin = 'round';
    context.lineWidth = 6;
    context.strokeStyle = 'rgba(25, 14, 2, 0.85)';
    context.stroke();
    context.fillStyle = `rgb(${r}, ${g}, ${b})`;
    context.fill();
  });
}

/** Points every `step` m along a polyline ([x, z] each), with the distance along it to each. */
function resample(points, step, closed) {
  const path = closed ? [...points, points[0]] : points;
  const out = [];
  let along = 0;
  for (let index = 0; index < path.length - 1; index += 1) {
    const [a, b] = [path[index], path[index + 1]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const count = Math.max(1, Math.ceil(length / step));
    for (let k = 0; k < count; k += 1) {
      const share = k / count;
      out.push({ at: [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share], along: along + length * share });
    }
    along += length;
  }
  out.push({ at: [...path[path.length - 1]], along });
  return out;
}

/** A ribbon `width` m wide along a polyline, on the floor: its u the distance along (m) over `repeat`, its v across 0..1. */
function ribbonGeometry(points, { width, floor, closed = false, repeat = 1 }) {
  const samples = resample(points, BATTLE_GUIDE.step, closed);
  const positions = [];
  const uvs = [];
  const indices = [];
  samples.forEach((sample, index) => {
    const before = samples[Math.max(0, index - 1)].at;
    const after = samples[Math.min(samples.length - 1, index + 1)].at;
    const dir = [after[0] - before[0], after[1] - before[1]];
    const length = Math.hypot(dir[0], dir[1]) || 1;
    const left = [-dir[1] / length, dir[0] / length];
    for (const side of [-0.5, 0.5]) {
      const x = sample.at[0] + left[0] * width * side;
      const z = sample.at[1] + left[1] * width * side;
      positions.push(x, floor(x, z) + BATTLE_GUIDE.lift, z);
      uvs.push(sample.along / repeat, side + 0.5);
    }
    if (index) {
      const base = (index - 1) * 2;
      indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

const guideMaterial = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });

/**
 * The guides, in the view's scene: `showRange(centre, radius, floor)`, `showFlank(points, floor)` (the road, from his horse
 * to their backs), `hide()`, `update(time)` each frame (time in s: the pulse and the crawl). `shown` says which is up.
 */
export function createBattleGuide(view) {
  const band = bandTexture();
  const chevrons = chevronTexture();
  const ring = new THREE.Mesh(new THREE.BufferGeometry(), guideMaterial(band));
  const road = new THREE.Mesh(new THREE.BufferGeometry(), guideMaterial(chevrons));
  const arrowShape = new THREE.Shape();
  const [length, width] = BATTLE_GUIDE.arrow;
  arrowShape.moveTo(length, 0);
  arrowShape.lineTo(0, width / 2);
  arrowShape.lineTo(0.25 * length, 0);
  arrowShape.lineTo(0, -width / 2);
  arrowShape.closePath();
  const [r, g, b] = BATTLE_GUIDE.colour;
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape), new THREE.MeshBasicMaterial({ color: new THREE.Color(r / 255, g / 255, b / 255), transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }));
  arrow.rotation.order = 'YXZ';
  for (const [index, mesh] of [ring, road, arrow].entries()) {
    mesh.visible = false;
    mesh.renderOrder = 996 + index;
    mesh.frustumCulled = false;
    view.scene.add(mesh);
  }
  let shown = null;
  const swap = (mesh, geometry) => {
    mesh.geometry.dispose();
    mesh.geometry = geometry;
  };
  return {
    get shown() { return shown; },
    ring, road, arrow,
    showRange(centre, radius, floor) {
      const points = Array.from({ length: 96 }, (_, index) => {
        const angle = (index / 96) * Math.PI * 2;
        return [centre[0] + Math.cos(angle) * radius, centre[1] + Math.sin(angle) * radius];
      });
      swap(ring, ribbonGeometry(points, { width: BATTLE_GUIDE.ringWidth, floor, closed: true }));
      ring.visible = true;
      road.visible = arrow.visible = false;
      shown = 'range';
    },
    showFlank(points, floor) {
      swap(road, ribbonGeometry(points, { width: BATTLE_GUIDE.roadWidth, floor, repeat: BATTLE_GUIDE.chevron }));
      // The arrow at the end, flat on the floor, pointing the road's last way.
      const [a, b] = [points[points.length - 2], points[points.length - 1]];
      arrow.position.set(b[0], floor(b[0], b[1]) + BATTLE_GUIDE.lift * 1.5, b[1]);
      arrow.rotation.set(-Math.PI / 2, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), 0);
      road.visible = arrow.visible = true;
      ring.visible = false;
      shown = 'flank';
    },
    hide() {
      ring.visible = road.visible = arrow.visible = false;
      shown = null;
    },
    update(time) {
      if (!shown) return;
      const pulse = 0.7 + 0.3 * Math.cos(time * Math.PI * 2 * BATTLE_GUIDE.pulseHz);
      ring.material.opacity = 0.65 + 0.35 * pulse;
      arrow.material.opacity = 0.7 + 0.3 * pulse;
      // (The chevrons crawl the way to go: the texture slid back along the road.)
      chevrons.offset.x = -((time * BATTLE_GUIDE.crawl) / BATTLE_GUIDE.chevron) % 1;
      road.material.opacity = 0.9;
    },
  };
}

/**
 * The road round the flank, [x, z] points: from his horse (`from`) out to the end of the spearmen's line on his side of it
 * (their middle `centre`, the way their line faces `facing`, toward his men, and its half-width `half` m, plus `clear`), on
 * past their flank to `behind` m beyond their rear, in to their backs (the last point `into` m behind their middle).
 */
export function flankRoad(from, centre, facing, half, { clear = 5, behind = 7, into = 2.5 } = {}) {
  const back = [-facing[0], -facing[1]];
  const left = [-facing[1], facing[0]];
  const rel = [from[0] - centre[0], from[1] - centre[1]];
  const across = rel[0] * left[0] + rel[1] * left[1];
  const depth = rel[0] * back[0] + rel[1] * back[1];
  // His side of their line (the nearer end), and how far out the road keeps clear of their spears.
  const side = across >= 0 ? 1 : -1;
  const out = side * (half + clear);
  const at = (d, a) => [centre[0] + back[0] * d + left[0] * a, centre[1] + back[1] * d + left[1] * a];
  return [at(depth, across), at(depth, out), at(0, out), at(behind, out), at(behind, out * 0.35), at(into, 0)];
}
